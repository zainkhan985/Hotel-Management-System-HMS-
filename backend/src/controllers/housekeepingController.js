import { query, getConnection } from '../config/db.js';
import { assignFreeHousekeeper, drainWaitingQueue } from '../services/housekeepingAssignmentService.js';

const SUPERVISOR_ROLES = new Set(['admin', 'manager', 'receptionist']);

function isHousekeeperRole(role) {
  return role === 'housekeeping' || role === 'housekeeper';
}

export async function getTasks(req, res, next) {
  try {
    const { status, assigned_to } = req.query;
    const role = String(req.user?.role_name || req.user?.role || '').trim().toLowerCase();
    const staffId = Number(req.user?.staff_id || 0);
    const isSupervisor = SUPERVISOR_ROLES.has(role);

    if (!isSupervisor && !isHousekeeperRole(role)) {
      return res.status(403).json({ success: false, error: 'Unauthorized: Insufficient permissions' });
    }

    // Auto-heal any room currently in 'cleaning' status that has no open housekeeping task (e.g., Room 302)
    const orphanedCleaningRooms = await query(`
      SELECT rm.room_id, rm.notes
      FROM rooms rm
      WHERE rm.status = 'cleaning'
        AND (rm.floor IS NULL OR rm.floor <> 5)
        AND NOT EXISTS (
          SELECT 1 FROM housekeeping_tasks ht
          WHERE ht.room_id = rm.room_id AND ht.status <> 'done'
        )
    `);
    if (orphanedCleaningRooms.length > 0) {
      const healConn = await getConnection();
      try {
        await healConn.beginTransaction();
        for (const r of orphanedCleaningRooms) {
          await assignFreeHousekeeper(healConn, r.room_id, r.notes || 'Cleaning required');
        }
        await healConn.commit();
      } catch (healErr) {
        await healConn.rollback();
        console.error('Housekeeping auto-heal error:', healErr.message);
      } finally {
        healConn.release();
      }
    }

    let sql = `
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
    `;

    const where = ['(rm.floor IS NULL OR rm.floor <> 5)'];
    const params = [];

    if (!isSupervisor) {
      where.push(`(t.assigned_to = ? OR (t.status = 'pending' AND t.assigned_to IS NULL) OR t.completed_by = ?)`);
      params.push(staffId, staffId);
    }

    if (status) {
      where.push('t.status = ?');
      params.push(status);
    }
    if (assigned_to && isSupervisor) {
      where.push('t.assigned_to = ?');
      params.push(assigned_to);
    }

    if (where.length > 0) {
      sql += ` WHERE ${where.join(' AND ')}`;
    }

    sql += ` ORDER BY FIELD(t.status, 'pending', 'in_progress', 'pending_inspection', 'done'), t.created_at DESC`;

    const tasks = await query(sql, params);
    res.json({ success: true, data: tasks });
  } catch (err) {
    next(err);
  }
}

export async function createTask(req, res, next) {
  const conn = await getConnection();
  let inTransaction = false;
  try {
    const role = String(req.user?.role_name || '').trim().toLowerCase();
    if (!SUPERVISOR_ROLES.has(role)) {
      return res.status(403).json({ success: false, error: 'Unauthorized: Insufficient permissions' });
    }

    const { room_id, assigned_to, notes } = req.body;
    if (!room_id) {
      return res.status(400).json({ success: false, error: 'room_id is required' });
    }

    await conn.beginTransaction();
    inTransaction = true;

    const [existingOpen] = await conn.query(
      `SELECT task_id FROM housekeeping_tasks
       WHERE room_id = ? AND status IN ('pending', 'in_progress')
       LIMIT 1
       FOR UPDATE`,
      [room_id]
    );
    if (existingOpen.length > 0) {
      await conn.rollback();
      inTransaction = false;
      return res.status(409).json({
        success: false,
        error: 'This room already has an active cleaning task pending or in progress'
      });
    }

    let resultData;
    if (assigned_to) {
      const [ins] = await conn.query(
        `INSERT INTO housekeeping_tasks (room_id, assigned_to, status, notes)
         VALUES (?, ?, 'pending', ?)`,
        [room_id, assigned_to, notes || 'Scheduled cleaning']
      );
      resultData = { task_id: ins.insertId, assigned_to: Number(assigned_to), queued: false };
    } else {
      resultData = await assignFreeHousekeeper(conn, room_id, notes || 'Scheduled cleaning');
    }

    await conn.commit();
    inTransaction = false;

    res.status(201).json({
      success: true,
      data: resultData
    });
  } catch (err) {
    if (inTransaction) await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

export async function updateTask(req, res, next) {
  const conn = await getConnection();
  try {
    const taskId = req.params.id;
    const { status, assigned_to, notes } = req.body;
    const role = String(req.user?.role_name || req.user?.role || '').trim().toLowerCase();
    const staffId = Number(req.user?.staff_id || 0);
    const isSupervisor = SUPERVISOR_ROLES.has(role);

    if (!isSupervisor && !isHousekeeperRole(role)) {
      conn.release();
      return res.status(403).json({ success: false, error: 'Unauthorized: Insufficient permissions' });
    }

    const [existingRows] = await conn.query(
      'SELECT task_id, room_id, status, assigned_to FROM housekeeping_tasks WHERE task_id = ? LIMIT 1',
      [taskId]
    );
    if (!existingRows || existingRows.length === 0) {
      conn.release();
      return res.status(404).json({ success: false, error: 'Task not found' });
    }
    const existingTask = existingRows[0];

    if (!isSupervisor) {
      // Housekeepers cannot assign arbitrary staff IDs
      if (assigned_to !== undefined && Number(assigned_to) !== staffId) {
        conn.release();
        return res.status(403).json({ success: false, error: 'Unauthorized: Housekeepers cannot assign other staff' });
      }
      if (
        existingTask.assigned_to !== null &&
        Number(existingTask.assigned_to) !== staffId
      ) {
        conn.release();
        return res.status(403).json({ success: false, error: 'Unauthorized: Task is assigned to another housekeeper' });
      }
    }

    const updates = [];
    const params = [];

    if (assigned_to !== undefined) {
      updates.push('assigned_to = ?');
      params.push(assigned_to || null);
    }
    if (notes !== undefined) {
      updates.push('notes = ?');
      params.push(notes);
    }
    if (status) {
      if (!['pending', 'in_progress', 'pending_inspection', 'done'].includes(status)) {
        conn.release();
        return res.status(400).json({ success: false, error: 'Invalid task status' });
      }
      updates.push('status = ?');
      params.push(status);
      if (status === 'in_progress' && !existingTask.assigned_to && !isSupervisor) {
        updates.push('assigned_to = ?');
        params.push(staffId);
      }
      if (status === 'pending_inspection' || status === 'done') {
        updates.push('completed_at = COALESCE(completed_at, UTC_TIMESTAMP())');
        updates.push('completed_by = COALESCE(completed_by, ?)');
        params.push(staffId || null);
      }
    }

    if (updates.length === 0) {
      conn.release();
      return res.status(400).json({ success: false, error: 'No fields to update' });
    }

    await conn.beginTransaction();

    params.push(taskId);
    await conn.query(`UPDATE housekeeping_tasks SET ${updates.join(', ')} WHERE task_id = ?`, params);

    // When a task is marked 'done', release the room back to 'available' if no other open tasks exist
    if (status === 'done') {
      const roomId = existingTask.room_id;
      const [openTasks] = await conn.query(
        'SELECT COUNT(*) AS count FROM housekeeping_tasks WHERE room_id = ? AND status <> "done"',
        [roomId]
      );
      if (openTasks[0]?.count === 0) {
        await conn.query(
          `UPDATE rooms SET status = 'available', notes = NULL WHERE room_id = ? AND status = 'cleaning'`,
          [roomId]
        );
      }
    }

    // Whenever a housekeeper finishes a task (pending_inspection or done), auto-assign any waiting room
    let autoAssigned = [];
    if (status === 'pending_inspection' || status === 'done') {
      autoAssigned = await drainWaitingQueue(conn);
    }

    await conn.commit();
    conn.release();

    res.json({
      success: true,
      message: 'Housekeeping task updated',
      auto_assigned_from_queue: autoAssigned
    });
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
      // ignore
    }
    conn.release();
    next(err);
  }
}
