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
      ${housekeeperOnly ? `WHERE (t.assigned_to = ? OR (t.status = 'pending' AND t.assigned_to IS NULL) OR t.completed_by = ?)` : ''}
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

  try {
    await query(
      `INSERT INTO housekeeping_tasks (room_id, assigned_to, status, notes)
       VALUES (?, ?, 'pending', ?)`,
      [parsedRoomId, assigneeId, String(notes || '').trim() || 'Scheduled cleaning']
    );
    revalidatePath('/housekeeping');
    revalidatePath('/');
    return { success: true };
  } catch (err) {
    console.error('scheduleCleaning error:', err);
    return { success: false, error: 'Failed to schedule cleaning task.' };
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
    const rows = await query(
      'SELECT task_id, status, assigned_to FROM housekeeping_tasks WHERE task_id = ? LIMIT 1',
      [parsedTaskId]
    );
    if (!rows.length) {
      return { success: false, error: 'Cleaning task not found.' };
    }
    const task = rows[0];
    if (task.status !== 'in_progress') {
      return { success: false, error: 'Only in-progress tasks can be marked as cleaning done.' };
    }

    if (isHousekeeperRole(role) && Number(task.assigned_to) !== Number(session.staff_id)) {
      return { success: false, error: 'Unauthorized: You can only complete tasks assigned to you.' };
    }

    // Housekeeper completion moves task to pending_inspection and keeps room in 'cleaning' (never releases to 'available')
    await query(
      `UPDATE housekeeping_tasks
       SET status = 'pending_inspection',
           completed_at = UTC_TIMESTAMP(),
           completed_by = ?
       WHERE task_id = ?`,
      [session.staff_id, parsedTaskId]
    );

    revalidatePath('/housekeeping');
    revalidatePath('/rooms');
    revalidatePath('/');
    return { success: true };
  } catch (err) {
    console.error('completeCleaning error:', err);
    return { success: false, error: 'Failed to submit cleaning for inspection.' };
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
