'use server';

import { revalidatePath } from 'next/cache';
import { query, getConnection } from '../../lib/db';
import { getSession } from '../../lib/session';
import { assignFreeHousekeeperTx } from './housekeeping';

const EXCLUDED_FLOOR = 5;
const ALLOWED_ROOM_TRANSITIONS = {
  available: new Set(['cleaning', 'maintenance']),
  cleaning: new Set(['available', 'maintenance']),
  maintenance: new Set(['available', 'cleaning']),
  occupied: new Set([])
};

const SUPERVISOR_ROLES = new Set(['admin', 'manager', 'receptionist']);
const ADMIN_MANAGER_ROLES = new Set(['admin', 'manager']);

function normalizeRole(session) {
  return String(session?.role || session?.role_name || '').trim().toLowerCase();
}

function isHousekeeperRole(role) {
  return role === 'housekeeping' || role === 'housekeeper';
}

export async function getRoomsBoardData({ status = '', floor = '' } = {}) {
  const session = await getSession();
  if (!session?.staff_id) {
    return { success: false, error: 'Unauthorized: Please sign in.' };
  }

  const role = normalizeRole(session);
  const housekeeper = isHousekeeperRole(role);

  if (!housekeeper && !SUPERVISOR_ROLES.has(role)) {
    return { success: false, error: 'Unauthorized: Insufficient permissions' };
  }

  try {
    if (housekeeper) {
      const whereClauses = ["r.status IN ('cleaning', 'maintenance')", `(r.floor IS NULL OR r.floor <> ${EXCLUDED_FLOOR})`];
      const params = [];

      if (status === 'cleaning' || status === 'maintenance') {
        whereClauses.push('r.status = ?');
        params.push(status);
      }
      if (floor) {
        whereClauses.push('r.floor = ?');
        params.push(Number(floor));
      }

      // Strictly omit pricing (base_price), capacity, and guest details for Housekeepers
      const roomsSql = `
        SELECT r.room_id,
               r.room_number,
               r.floor,
               rt.name AS room_type,
               rt.bed_type,
               r.status,
               r.notes
        FROM rooms r
        JOIN room_types rt ON rt.room_type_id = r.room_type_id
        WHERE ${whereClauses.join(' AND ')}
        ORDER BY r.floor, r.room_number
      `;

      const countsSql = `
        SELECT status, COUNT(*) AS count
        FROM rooms
        WHERE status IN ('cleaning', 'maintenance')
          AND (floor IS NULL OR floor <> ${EXCLUDED_FLOOR})
        GROUP BY status
      `;

      const [rooms, countRows] = await Promise.all([
        query(roomsSql, params),
        query(countsSql),
      ]);

      const counts = { cleaning: 0, maintenance: 0, actionable: 0 };
      countRows.forEach((c) => {
        const n = Number(c.count || 0);
        if (c.status === 'cleaning' || c.status === 'maintenance') {
          counts[c.status] = n;
          counts.actionable += n;
        }
      });

      return {
        success: true,
        data: { rooms, counts, roomTypes: [] },
      };
    }

    // Supervisor / Front Desk view (exclude Floor 5)
    const whereClauses = [`(r.floor IS NULL OR r.floor <> ${EXCLUDED_FLOOR})`];
    const params = [];

    if (status) {
      whereClauses.push('r.status = ?');
      params.push(status);
    }
    if (floor) {
      whereClauses.push('r.floor = ?');
      params.push(Number(floor));
    }

    let roomsSql = `
      SELECT r.room_id, r.room_number, r.floor, rt.name AS room_type, rt.room_type_id,
             rt.base_price, rt.max_adults, rt.max_children, rt.bed_type,
             r.status, r.notes,
             MAX(s.stay_id) AS stay_id,
             MAX(CONCAT(g.first_name, ' ', g.last_name)) AS current_guest,
             MAX(g.phone) AS guest_phone,
             MAX(s.actual_check_in) AS actual_check_in,
             MAX(res.check_out_date) AS expected_check_out
      FROM rooms r
      JOIN room_types rt ON rt.room_type_id = r.room_type_id
      LEFT JOIN reservation_rooms rr ON rr.room_id = r.room_id
      LEFT JOIN stays s ON s.reservation_room_id = rr.reservation_room_id AND s.actual_check_out IS NULL
      LEFT JOIN reservations res ON res.reservation_id = rr.reservation_id
      LEFT JOIN guests g ON g.guest_id = res.guest_id
    `;

    if (whereClauses.length > 0) {
      roomsSql += ` WHERE ${whereClauses.join(' AND ')}`;
    }

    roomsSql += `
      GROUP BY r.room_id, r.room_number, r.floor, rt.name, rt.room_type_id,
               rt.base_price, rt.max_adults, rt.max_children, rt.bed_type,
               r.status, r.notes
      ORDER BY r.floor, r.room_number
    `;

    const [rooms, countRows, roomTypes] = await Promise.all([
      query(roomsSql, params),
      query(`SELECT status, COUNT(*) AS count FROM rooms WHERE (floor IS NULL OR floor <> ${EXCLUDED_FLOOR}) GROUP BY status`),
      ADMIN_MANAGER_ROLES.has(role)
        ? query('SELECT room_type_id, name, base_price FROM room_types ORDER BY base_price')
        : Promise.resolve([]),
    ]);

    const counts = { available: 0, occupied: 0, cleaning: 0, maintenance: 0, total: 0 };
    countRows.forEach((c) => {
      const n = Number(c.count || 0);
      counts[c.status] = n;
      counts.total += n;
    });

    return {
      success: true,
      data: { rooms, counts, roomTypes },
    };
  } catch (err) {
    console.error('getRoomsBoardData error:', err);
    return { success: false, error: 'Failed to load rooms.' };
  }
}

export async function updateRoomStatus({ roomId, status, notes = '', maintenanceExpense = 0 }) {
  const session = await getSession();
  if (!session?.staff_id) {
    return { success: false, error: 'Unauthorized: Please sign in.' };
  }

  const role = normalizeRole(session);
  const housekeeper = isHousekeeperRole(role);

  if (!housekeeper && !SUPERVISOR_ROLES.has(role)) {
    return { success: false, error: 'Unauthorized: Insufficient permissions' };
  }

  const parsedRoomId = Number(roomId);
  if (!parsedRoomId) {
    return { success: false, error: 'Invalid room ID.' };
  }

  // Housekeepers may ONLY transition a room into 'maintenance'
  if (housekeeper && status !== 'maintenance') {
    return {
      success: false,
      error: 'Unauthorized: Housekeepers can only report rooms for Maintenance.',
    };
  }

  if (!['available', 'cleaning', 'maintenance'].includes(status)) {
    return { success: false, error: 'Invalid room status transition.' };
  }

  try {
    const roomRows = await query(
      'SELECT room_id, status FROM rooms WHERE room_id = ? LIMIT 1',
      [parsedRoomId]
    );
    if (!roomRows.length) {
      return { success: false, error: 'Room not found.' };
    }

    const openStay = await query(
      `SELECT 1 FROM stays s
       JOIN reservation_rooms rr ON rr.reservation_room_id = s.reservation_room_id
       WHERE rr.room_id = ? AND s.actual_check_out IS NULL
       LIMIT 1`,
      [parsedRoomId]
    );

    if (roomRows[0].status === 'occupied' || openStay.length > 0) {
      if (status === 'available' || status === 'maintenance') {
        return {
          success: false,
          error: 'Cannot change status while a guest is checked in. Complete Check-Out first.',
        };
      }
    }

    if (housekeeper && roomRows[0].status !== 'cleaning') {
      return {
        success: false,
        error: 'Only rooms in Cleaning status can be flagged for Maintenance by Housekeeping.',
      };
    }

    const currentStatus = roomRows[0].status;
    if (currentStatus === status) {
      return { success: false, error: `Room is already in '${status}' status.` };
    }

    const allowedNext = ALLOWED_ROOM_TRANSITIONS[currentStatus] || new Set();
    if (!allowedNext.has(status)) {
      return {
        success: false,
        error: currentStatus === 'occupied'
          ? 'Cannot change status while a guest is checked in. Complete Check-Out first.'
          : `Invalid status transition from '${currentStatus}' to '${status}'.`
      };
    }

    const cleanNote = status === 'available' ? null : (String(notes || '').trim() || null);
    if (housekeeper && !cleanNote) {
      return { success: false, error: 'Please describe the maintenance issue before submitting.' };
    }

    const expenseAmount = Number(maintenanceExpense || 0);
    if (status === 'maintenance' && (Number.isNaN(expenseAmount) || expenseAmount < 0)) {
      return { success: false, error: 'Maintenance expense must be a non-negative amount.' };
    }

    const conn = await getConnection();
    try {
      await conn.beginTransaction();
      await conn.query('UPDATE rooms SET status = ?, notes = ? WHERE room_id = ?', [
        status,
        cleanNote,
        parsedRoomId,
      ]);
      if (status === 'maintenance' && expenseAmount > 0) {
        await conn.query(
          `INSERT INTO maintenance_expenses (room_id, amount, description, recorded_by)
           VALUES (?, ?, ?, ?)`,
          [parsedRoomId, expenseAmount, cleanNote || 'Room maintenance expense', session.staff_id]
        );
      } else if (status === 'available') {
        await conn.query(
          `UPDATE housekeeping_tasks
           SET status = 'done',
               completed_at = COALESCE(completed_at, UTC_TIMESTAMP()),
               completed_by = COALESCE(completed_by, ?)
           WHERE room_id = ? AND status <> 'done'`,
          [session.staff_id, parsedRoomId]
        );
      } else if (status === 'cleaning') {
        await assignFreeHousekeeperTx(conn, parsedRoomId, cleanNote || 'Room marked for cleaning');
      }
      await conn.commit();
    } catch (txErr) {
      await conn.rollback();
      throw txErr;
    } finally {
      conn.release();
    }

    revalidatePath('/rooms');
    revalidatePath('/housekeeping');
    revalidatePath('/');
    return { success: true };
  } catch (err) {
    console.error('updateRoomStatus error:', err);
    return { success: false, error: 'Failed to update room status.' };
  }
}

export async function createNewRoom({ roomNumber, floor, roomTypeId, notes = '' }) {
  const session = await getSession();
  const role = normalizeRole(session);
  if (!session?.staff_id || !ADMIN_MANAGER_ROLES.has(role)) {
    return { success: false, error: 'Unauthorized: Insufficient permissions' };
  }

  const num = String(roomNumber || '').trim();
  const typeId = Number(roomTypeId);
  if (!num || !typeId) {
    return { success: false, error: 'Room number and room type are required.' };
  }
  if (!/^\d{1,5}$/.test(num)) {
    return { success: false, error: 'Room number must contain only digits (1–5 digits, e.g. 301).' };
  }
  if (floor !== undefined && floor !== null && Number(floor) === EXCLUDED_FLOOR) {
    return { success: false, error: 'Floor 5 is excluded from hotel inventory.' };
  }

  try {
    await query(
      `INSERT INTO rooms (room_number, floor, room_type_id, status, notes)
       VALUES (?, ?, ?, 'available', ?)`,
      [num, floor ? Number(floor) : null, typeId, String(notes || '').trim() || null]
    );
    revalidatePath('/rooms');
    revalidatePath('/');
    return { success: true };
  } catch (err) {
    console.error('createNewRoom error:', err);
    return { success: false, error: err?.message || 'Failed to create room.' };
  }
}
