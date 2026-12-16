'use server';

import { revalidatePath } from 'next/cache';
import { query, getConnection } from '../../lib/db';
import { getSession } from '../../lib/session';

const SUPERVISOR_ROLES = new Set(['admin', 'manager', 'receptionist']);
const HOUSEKEEPING_ALLOWED_ROLES = new Set(['admin', 'manager', 'receptionist', 'housekeeping', 'housekeeper']);

function normalizeRole(session) {
  return String(session?.role || session?.role_name || '').trim().toLowerCase();
}

function isHousekeeperRole(role) {
  return role === 'housekeeping' || role === 'housekeeper';
}

async function pickBestHousekeeperTx(conn) {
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

export async function assignFreeHousekeeperTx(conn, roomId, notes = 'Post-checkout cleaning') {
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
      already_open: true
    };
  }

  const chosen = await pickBestHousekeeperTx(conn);
  const assignedTo = chosen ? chosen.staff_id : null;
  const [ins] = await conn.query(
    `INSERT INTO housekeeping_tasks (room_id, assigned_to, status, notes)
     VALUES (?, ?, 'pending', ?)`,
    [roomId, assignedTo, notes]
  );

  return {
    task_id: ins.insertId,
    assigned_to: assignedTo,
    already_open: false
  };
}

async function drainWaitingQueueTx(conn) {
  const [waiting] = await conn.query(
    `SELECT task_id, room_id
     FROM housekeeping_tasks
     WHERE assigned_to IS NULL AND status = 'pending'
     ORDER BY created_at ASC, task_id ASC
     FOR UPDATE`
  );
  if (waiting.length === 0) return;

  for (const task of waiting) {
    const chosen = await pickBestHousekeeperTx(conn);
    if (!chosen) break;
    await conn.query(
      'UPDATE housekeeping_tasks SET assigned_to = ? WHERE task_id = ? AND assigned_to IS NULL',
      [chosen.staff_id, task.task_id]
    );
  }
}

export async function getHousekeepingBoardData() {
  const session = await getSession();
  if (!session?.staff_id) {
    return { success: false, error: 'Unauthorized: Please sign in.' };
  }
  const role = normalizeRole(session);
  if (!HOUSEKEEPING_ALLOWED_ROLES.has(role)) {
    return { success: false, error: 'Unauthorized: Insufficient permissions' };
  }

  const housekeeperOnly = isHousekeeperRole(role);

  try {
    // Auto-heal any orphaned 'cleaning' rooms (e.g. Room 302) before loading board
    const orphaned = await query(`
      SELECT rm.room_id, rm.notes
      FROM rooms rm
      WHERE rm.status = 'cleaning'
        AND (rm.floor IS NULL OR rm.floor <> 5)
        AND NOT EXISTS (
          SELECT 1 FROM housekeeping_tasks ht
          WHERE ht.room_id = rm.room_id AND ht.status <> 'done'
        )
    `);
    if (orphaned.length > 0) {
      const conn = await getConnection();
      try {
        await conn.beginTransaction();
        for (const r of orphaned) {
          await assignFreeHousekeeperTx(conn, r.room_id, r.notes || 'Cleaning required');
        }
        await conn.commit();
      } catch {
        await conn.rollback();
      } finally {
        conn.release();
      }
    }

    const taskSql = `
      SELECT t.task_id, rm.room_id, rm.room_number, rm.floor, rm.status AS room_status,
             t.status, t.created_at, t.completed_at, t.notes,
             t.assigned_to, t.completed_by,
             CONCAT(st.first_name, ' ', st.last_name) AS assigned_to_name,
             CONCAT(cb.first_name, ' ', cb.last_name) AS completed_by_name,
             TIMESTAMPDIFF(MINUTE, t.created_at, UTC_TIMESTAMP()) AS minutes_waiting
      FROM housekeeping_tasks t
      JOIN rooms rm ON rm.room_id = t.room_id
      LEFT JOIN staff st ON st.staff_id = t.assigned_to
      LEFT JOIN staff cb ON cb.staff_id = t.completed_by
      WHERE (rm.floor IS NULL OR rm.floor <> 5)
      ${housekeeperOnly ? `AND (t.assigned_to = ? OR (t.status = 'pending' AND t.assigned_to IS NULL) OR t.completed_by = ?)` : ''}
      ORDER BY FIELD(t.status, 'pending', 'in_progress', 'pending_inspection', 'done'), t.created_at DESC
    `;

    const [tasks, rooms, housekeepers] = await Promise.all([
      query(taskSql, housekeeperOnly ? [session.staff_id, session.staff_id] : []),
      housekeeperOnly
        ? Promise.resolve([])
        : query(`
            SELECT rm.room_id, rm.room_number, rm.floor, rm.status, rt.name AS room_type
            FROM rooms rm
            JOIN room_types rt ON rt.room_type_id = rm.room_type_id
            WHERE (rm.floor IS NULL OR rm.floor <> 5)
            ORDER BY rm.floor, rm.room_number
          `),
      housekeeperOnly
        ? Promise.resolve([])
        : query(`
            SELECT s.staff_id, CONCAT(s.first_name, ' ', s.last_name) AS full_name, r.role_name
            FROM staff s
            JOIN roles r ON r.role_id = s.role_id
            WHERE LOWER(r.role_name) IN ('housekeeping', 'housekeeper') AND s.is_active = TRUE
            ORDER BY s.first_name, s.last_name
          `),
    ]);

    return {
      success: true,
      data: { tasks, rooms, housekeepers },
    };
  } catch (err) {
    console.error('getHousekeepingBoardData error:', err);
    return { success: false, error: 'Failed to load housekeeping board.' };
  }
}

export async function scheduleCleaning({ roomId, assignedTo = null, notes = '' }) {
  const session = await getSession();
  const role = normalizeRole(session);
  if (!session?.staff_id || !SUPERVISOR_ROLES.has(role)) {
    return { success: false, error: 'Unauthorized: Insufficient permissions' };
  }

  const parsedRoomId = Number(roomId);
  if (!parsedRoomId) {
    return { success: false, error: 'Please select a valid room.' };
  }

  const assigneeId = assignedTo ? Number(assignedTo) : null;
  if (assigneeId) {
    const validStaff = await query(
      'SELECT staff_id FROM staff WHERE staff_id = ? AND is_active = TRUE LIMIT 1',
      [assigneeId]
    );
    if (!validStaff.length) {
      return { success: false, error: 'Selected housekeeper is invalid or inactive.' };
    }
  }

  const conn = await getConnection();
  try {
    await conn.beginTransaction();

    // Prevent duplicate active cleaning tasks for the same room
    const [existingOpen] = await conn.query(
      `SELECT task_id FROM housekeeping_tasks
       WHERE room_id = ? AND status IN ('pending', 'in_progress')
       LIMIT 1
       FOR UPDATE`,
      [parsedRoomId]
    );
    if (existingOpen.length > 0) {
      await conn.rollback();
      return { success: false, error: 'This room already has an active cleaning task in progress or pending.' };
    }

    const cleanNotes = String(notes || '').trim() || 'Scheduled cleaning';
    if (assigneeId) {
      await conn.query(
        `INSERT INTO housekeeping_tasks (room_id, assigned_to, status, notes)
         VALUES (?, ?, 'pending', ?)`,
        [parsedRoomId, assigneeId, cleanNotes]
      );
    } else {
      await assignFreeHousekeeperTx(conn, parsedRoomId, cleanNotes);
    }

    await conn.commit();
    revalidatePath('/housekeeping');
    revalidatePath('/');
    return { success: true };
  } catch (err) {
    await conn.rollback();
    console.error('scheduleCleaning error:', err);
    return { success: false, error: 'Failed to schedule cleaning task.' };
  } finally {
    conn.release();
  }
}

export async function assignHousekeeper({ taskId, assignedTo = null }) {
  const session = await getSession();
  const role = normalizeRole(session);
  if (!session?.staff_id || !SUPERVISOR_ROLES.has(role)) {
    return { success: false, error: 'Unauthorized: Insufficient permissions' };
  }

  const parsedTaskId = Number(taskId);
  if (!parsedTaskId) {
    return { success: false, error: 'Invalid task ID.' };
  }

  const assigneeId = assignedTo ? Number(assignedTo) : null;
  if (!assigneeId) {
    return { success: false, error: 'A cleaning task must always be assigned to a housekeeper.' };
  }
  try {
    await query(
      `UPDATE housekeeping_tasks SET assigned_to = ? WHERE task_id = ? AND status IN ('pending', 'in_progress')`,
      [assigneeId, parsedTaskId]
    );
    revalidatePath('/housekeeping');
    revalidatePath('/');
    return { success: true };
  } catch (err) {
    console.error('assignHousekeeper error:', err);
    return { success: false, error: 'Failed to assign housekeeper.' };
  }
}

export async function claimTask({ taskId }) {
  const session = await getSession();
  const role = normalizeRole(session);
  if (!session?.staff_id || !HOUSEKEEPING_ALLOWED_ROLES.has(role)) {
    return { success: false, error: 'Unauthorized: Insufficient permissions' };
  }

  const parsedTaskId = Number(taskId);
  if (!parsedTaskId) {
    return { success: false, error: 'Invalid task ID.' };
  }

  try {
    const res = await query(
      `UPDATE housekeeping_tasks
       SET assigned_to = ?
       WHERE task_id = ? AND status = 'pending' AND assigned_to IS NULL`,
      [session.staff_id, parsedTaskId]
    );
    if (res.affectedRows === 0) {
      return { success: false, error: 'Task is already assigned or no longer pending.' };
    }
    revalidatePath('/housekeeping');
    revalidatePath('/');
    return { success: true };
  } catch (err) {
    console.error('claimTask error:', err);
    return { success: false, error: 'Could not claim task.' };
  }
}

export async function startCleaning({ taskId }) {
  const session = await getSession();
  const role = normalizeRole(session);
  if (!session?.staff_id || !HOUSEKEEPING_ALLOWED_ROLES.has(role)) {
    return { success: false, error: 'Unauthorized: Insufficient permissions' };
  }

  const parsedTaskId = Number(taskId);
  if (!parsedTaskId) {
    return { success: false, error: 'Invalid task ID.' };
  }

  try {
    const rows = await query(
      'SELECT task_id, status, assigned_to FROM housekeeping_tasks WHERE task_id = ? LIMIT 1',
      [parsedTaskId]
    );
    if (!rows.length) {
      return { success: false, error: 'Cleaning task not found.' };
    }
    const task = rows[0];
    if (task.status !== 'pending') {
      return { success: false, error: 'Only pending tasks can be started.' };
    }

    if (isHousekeeperRole(role)) {
      if (task.assigned_to !== null && Number(task.assigned_to) !== Number(session.staff_id)) {
        return { success: false, error: 'Unauthorized: Task is assigned to another housekeeper.' };
      }
      // Self-claim if unassigned when housekeeper starts it
      await query(
        `UPDATE housekeeping_tasks
         SET status = 'in_progress', assigned_to = COALESCE(assigned_to, ?)
         WHERE task_id = ? AND status = 'pending'`,
        [session.staff_id, parsedTaskId]
      );
    } else {
      await query(
        `UPDATE housekeeping_tasks SET status = 'in_progress' WHERE task_id = ? AND status = 'pending'`,
        [parsedTaskId]
      );
    }

    revalidatePath('/housekeeping');
    revalidatePath('/rooms');
    revalidatePath('/');
    return { success: true };
  } catch (err) {
    console.error('startCleaning error:', err);
    return { success: false, error: 'Failed to start cleaning task.' };
  }
}

export async function completeCleaning({ taskId }) {
  const session = await getSession();
  const role = normalizeRole(session);
  if (!session?.staff_id || !HOUSEKEEPING_ALLOWED_ROLES.has(role)) {
    return { success: false, error: 'Unauthorized: Insufficient permissions' };
  }

  const parsedTaskId = Number(taskId);
  if (!parsedTaskId) {
    return { success: false, error: 'Invalid task ID.' };
  }

  try {
    const conn = await getConnection();
    try {
      await conn.beginTransaction();

      const [rows] = await conn.query(
        'SELECT task_id, room_id, status, assigned_to FROM housekeeping_tasks WHERE task_id = ? LIMIT 1 FOR UPDATE',
        [parsedTaskId]
      );
      if (!rows.length) {
        await conn.rollback();
        return { success: false, error: 'Cleaning task not found.' };
      }
      const task = rows[0];
      if (task.status !== 'in_progress') {
        await conn.rollback();
        return { success: false, error: 'Only in-progress tasks can be marked as cleaning done.' };
      }

      if (isHousekeeperRole(role) && Number(task.assigned_to) !== Number(session.staff_id)) {
        await conn.rollback();
        return { success: false, error: 'Unauthorized: You can only complete tasks assigned to you.' };
      }

      await conn.query(
        `UPDATE housekeeping_tasks
         SET status = 'done',
             completed_at = UTC_TIMESTAMP(),
             completed_by = ?
         WHERE task_id = ?`,
        [session.staff_id, parsedTaskId]
      );

      const [openTasks] = await conn.query(
        `SELECT COUNT(*) AS count FROM housekeeping_tasks WHERE room_id = ? AND status <> 'done'`,
        [task.room_id]
      );
      if (Number(openTasks[0]?.count || 0) === 0) {
        await conn.query(
          `UPDATE rooms
           SET status = 'available', notes = NULL
           WHERE room_id = ? AND status = 'cleaning'`,
          [task.room_id]
        );
      }

      await drainWaitingQueueTx(conn);
      await conn.commit();
    } catch (txErr) {
      await conn.rollback();
      throw txErr;
    } finally {
      conn.release();
    }

    revalidatePath('/housekeeping');
    revalidatePath('/rooms');
    revalidatePath('/');
    return { success: true };
  } catch (err) {
    console.error('completeCleaning error:', err);
    return { success: false, error: 'Failed to complete cleaning task.' };
  }
}

export async function releaseRoom({ taskId }) {
  const session = await getSession();
  const role = normalizeRole(session);
  if (!session?.staff_id || !SUPERVISOR_ROLES.has(role)) {
    return { success: false, error: 'Unauthorized: Insufficient permissions' };
  }

  const parsedTaskId = Number(taskId);
  if (!parsedTaskId) {
    return { success: false, error: 'Invalid task ID.' };
  }

  let conn = null;
  try {
    conn = await getConnection();
    await conn.beginTransaction();

    const [taskRows] = await conn.execute(
      'SELECT task_id, room_id, status FROM housekeeping_tasks WHERE task_id = ? LIMIT 1 FOR UPDATE',
      [parsedTaskId]
    );
    if (!taskRows.length) {
      await conn.rollback();
      return { success: false, error: 'Cleaning task not found.' };
    }

    const task = taskRows[0];
    if (!['in_progress', 'pending_inspection', 'done'].includes(task.status)) {
      await conn.rollback();
      return { success: false, error: 'Task must be in progress or pending inspection before releasing room.' };
    }

    await conn.execute(
      `UPDATE housekeeping_tasks
       SET status = 'done',
           completed_at = COALESCE(completed_at, UTC_TIMESTAMP()),
           completed_by = COALESCE(completed_by, ?)
       WHERE task_id = ?`,
      [session.staff_id, parsedTaskId]
    );

    const [openTasks] = await conn.execute(
      `SELECT COUNT(*) AS count FROM housekeeping_tasks WHERE room_id = ? AND status <> 'done'`,
      [task.room_id]
    );

    if (Number(openTasks[0]?.count || 0) === 0) {
      await conn.execute(
        `UPDATE rooms
         SET status = 'available', notes = NULL
         WHERE room_id = ? AND status = 'cleaning'`,
        [task.room_id]
      );
    }

    await drainWaitingQueueTx(conn);
    await conn.commit();
    revalidatePath('/housekeeping');
    revalidatePath('/rooms');
    revalidatePath('/');
    return { success: true };
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback();
      } catch {
        // Ignore rollback failure
      }
    }
    console.error('releaseRoom error:', err);
    return { success: false, error: 'Failed to approve and release room.' };
  } finally {
    if (conn) conn.release();
  }
}
