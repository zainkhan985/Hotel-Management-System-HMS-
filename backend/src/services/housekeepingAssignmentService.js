/**
 * Selects the best active housekeeper inside an open transaction:
 * 1. Free active housekeepers first (0 active pending/in_progress tasks).
 * 2. Fallback to the active housekeeper with the lightest active queue.
 * 3. Ties are broken by least-recently-assigned task (fair rotation), then staff_id.
 * Locks active housekeeper rows FOR UPDATE to serialize simultaneous checkouts.
 */
async function pickBestHousekeeper(conn) {
  const [housekeepers] = await conn.query(`
    SELECT s.staff_id, s.first_name, s.last_name
    FROM staff s
    JOIN roles r ON r.role_id = s.role_id
    WHERE s.is_active = 1
      AND LOWER(r.role_name) IN ('housekeeping', 'housekeeper')
    ORDER BY s.staff_id ASC
    FOR UPDATE
  `);

  if (housekeepers.length === 0) return null;

  const ids = housekeepers.map((h) => h.staff_id);
  const placeholders = ids.map(() => '?').join(',');

  const [loadRows] = await conn.query(
    `SELECT assigned_to,
            SUM(CASE WHEN status IN ('pending', 'in_progress') THEN 1 ELSE 0 END) AS active_count,
            COALESCE(MAX(task_id), 0) AS last_task_id
     FROM housekeeping_tasks
     WHERE assigned_to IN (${placeholders})
     GROUP BY assigned_to
     FOR UPDATE`,
    ids
  );

  const loadMap = new Map(
    loadRows.map((r) => [
      Number(r.assigned_to),
      {
        activeCount: Number(r.active_count || 0),
        lastTaskId: Number(r.last_task_id || 0),
      },
    ])
  );

  const ranked = [...housekeepers].sort((a, b) => {
    const la = loadMap.get(Number(a.staff_id)) || { activeCount: 0, lastTaskId: 0 };
    const lb = loadMap.get(Number(b.staff_id)) || { activeCount: 0, lastTaskId: 0 };
    if (la.activeCount !== lb.activeCount) return la.activeCount - lb.activeCount;
    if (la.lastTaskId !== lb.lastTaskId) return la.lastTaskId - lb.lastTaskId;
    return Number(a.staff_id) - Number(b.staff_id);
  });

  return ranked[0];
}

/**
 * Atomically assigns a room cleaning task to a free active housekeeper, or falls back
 * to the active housekeeper with the lightest queue.
 */
export async function assignFreeHousekeeper(conn, roomId, notes = 'Post-checkout cleaning') {
  // Avoid creating duplicate active cleaning tasks for the same room
  const [existingOpen] = await conn.query(
    `SELECT task_id, assigned_to, status
     FROM housekeeping_tasks
     WHERE room_id = ? AND status IN ('pending', 'in_progress')
     LIMIT 1
     FOR UPDATE`,
    [roomId]
  );

  if (existingOpen.length > 0) {
    return {
      task_id: existingOpen[0].task_id,
      assigned_to: existingOpen[0].assigned_to,
      assigned_to_name: null,
      queued: existingOpen[0].assigned_to === null,
      already_open: true,
    };
  }

  const chosen = await pickBestHousekeeper(conn);
  const assignedTo = chosen ? chosen.staff_id : null;
  const assignedToName = chosen ? `${chosen.first_name} ${chosen.last_name}` : null;

  const [insertRes] = await conn.query(
    `INSERT INTO housekeeping_tasks (room_id, assigned_to, status, notes)
     VALUES (?, ?, 'pending', ?)`,
    [roomId, assignedTo, notes]
  );

  return {
    task_id: insertRes.insertId,
    assigned_to: assignedTo,
    assigned_to_name: assignedToName,
    queued: !chosen,
    already_open: false,
  };
}

/**
 * Assigns any unassigned pending cleaning tasks to active housekeepers using the
 * free-first, lightest-queue fallback rule in FIFO order.
 */
export async function drainWaitingQueue(conn) {
  const [waitingTasks] = await conn.query(`
    SELECT task_id, room_id
    FROM housekeeping_tasks
    WHERE assigned_to IS NULL AND status = 'pending'
    ORDER BY created_at ASC, task_id ASC
    FOR UPDATE
  `);

  if (waitingTasks.length === 0) return [];

  const assignments = [];
  for (const task of waitingTasks) {
    const chosen = await pickBestHousekeeper(conn);
    if (!chosen) break;

    await conn.query(
      `UPDATE housekeeping_tasks SET assigned_to = ? WHERE task_id = ? AND assigned_to IS NULL`,
      [chosen.staff_id, task.task_id]
    );
    assignments.push({
      task_id: task.task_id,
      room_id: task.room_id,
      assigned_to: chosen.staff_id,
      assigned_to_name: `${chosen.first_name} ${chosen.last_name}`,
    });
  }

  return assignments;
}
