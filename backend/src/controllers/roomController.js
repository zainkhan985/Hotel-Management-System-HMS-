import { query, getConnection } from '../config/db.js';
import { assignFreeHousekeeper } from '../services/housekeepingAssignmentService.js';

const EXCLUDED_FLOOR = 5;

function isHousekeeperRole(role) {
  const r = String(role || '').trim().toLowerCase();
  return r === 'housekeeping' || r === 'housekeeper';
}

export async function getAllRooms(req, res, next) {
  try {
    const { status, floor, room_type_id } = req.query;
    const housekeeper = isHousekeeperRole(req.user?.role_name);

    if (housekeeper) {
      const whereClauses = ["r.status IN ('cleaning', 'maintenance')", `(r.floor IS NULL OR r.floor <> ${EXCLUDED_FLOOR})`];
      const params = [];

      if (status === 'cleaning' || status === 'maintenance') {
        whereClauses.push('r.status = ?');
        params.push(status);
      }
      if (floor) {
        whereClauses.push('r.floor = ?');
        params.push(floor);
      }

      const sql = `
        SELECT r.room_id, r.room_number, r.floor, rt.name AS room_type, rt.bed_type, r.status, r.notes
        FROM rooms r
        JOIN room_types rt ON rt.room_type_id = r.room_type_id
        WHERE ${whereClauses.join(' AND ')}
        ORDER BY r.floor, r.room_number
      `;
      const rooms = await query(sql, params);
      const counts = await query(
        `SELECT status, COUNT(*) AS count FROM rooms WHERE status IN ('cleaning', 'maintenance') AND (floor IS NULL OR floor <> ${EXCLUDED_FLOOR}) GROUP BY status`
      );
      const countMap = { cleaning: 0, maintenance: 0, actionable: 0 };
      counts.forEach((c) => {
        const n = Number(c.count || 0);
        if (c.status === 'cleaning' || c.status === 'maintenance') {
          countMap[c.status] = n;
          countMap.actionable += n;
        }
      });

      return res.json({ success: true, counts: countMap, data: rooms });
    }

    let sql = `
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

    const whereClauses = [`(r.floor IS NULL OR r.floor <> ${EXCLUDED_FLOOR})`];
    const params = [];

    if (status) {
      whereClauses.push('r.status = ?');
      params.push(status);
    }
    if (floor) {
      whereClauses.push('r.floor = ?');
      params.push(floor);
    }
    if (room_type_id) {
      whereClauses.push('r.room_type_id = ?');
      params.push(room_type_id);
    }

    if (whereClauses.length > 0) {
      sql += ` WHERE ${whereClauses.join(' AND ')}`;
    }

    sql += `
      GROUP BY r.room_id, r.room_number, r.floor, rt.name, rt.room_type_id,
               rt.base_price, rt.max_adults, rt.max_children, rt.bed_type,
               r.status, r.notes
      ORDER BY r.floor, r.room_number
    `;

    const rooms = await query(sql, params);

    const countsSql = `SELECT status, COUNT(*) AS count FROM rooms WHERE (floor IS NULL OR floor <> ${EXCLUDED_FLOOR}) GROUP BY status`;
    const counts = await query(countsSql);
    const countMap = { available: 0, occupied: 0, cleaning: 0, maintenance: 0, total: 0 };
    counts.forEach(c => {
      const n = Number(c.count || 0);
      countMap[c.status] = n;
      countMap.total += n;
    });

    res.json({
      success: true,
      counts: countMap,
      data: rooms
    });
  } catch (err) {
    next(err);
  }
}

export async function getRoomTypes(req, res, next) {
  try {
    const sql = `
      SELECT rt.room_type_id, rt.name, rt.description, rt.base_price,
             rt.max_adults, rt.max_children, rt.bed_type,
             GROUP_CONCAT(a.name ORDER BY a.name SEPARATOR ', ') AS amenities
      FROM room_types rt
      LEFT JOIN room_type_amenities rta ON rta.room_type_id = rt.room_type_id
      LEFT JOIN amenities a ON a.amenity_id = rta.amenity_id
      GROUP BY rt.room_type_id, rt.name, rt.description, rt.base_price, rt.max_adults, rt.max_children, rt.bed_type
      ORDER BY rt.base_price
    `;
    const types = await query(sql);
    res.json({ success: true, data: types });
  } catch (err) {
    next(err);
  }
}

export async function getAmenities(req, res, next) {
  try {
    const amenities = await query('SELECT amenity_id, name FROM amenities ORDER BY name');
    res.json({ success: true, data: amenities });
  } catch (err) {
    next(err);
  }
}

export async function updateRoomStatus(req, res, next) {
  try {
    const roomId = req.params.id;
    const { status, notes, maintenance_expense = 0 } = req.body;

    if (!['available', 'occupied', 'cleaning', 'maintenance'].includes(status)) {
      return res.status(400).json({ success: false, error: 'Invalid room status' });
    }

    if (isHousekeeperRole(req.user?.role_name) && status !== 'maintenance') {
      return res.status(403).json({
        success: false,
        error: 'Unauthorized: Housekeepers can only report rooms for Maintenance.'
      });
    }

    const roomRows = await query('SELECT room_id, status FROM rooms WHERE room_id = ?', [roomId]);
    if (!roomRows || roomRows.length === 0) {
      return res.status(404).json({ success: false, error: 'Room not found' });
    }

    const currentStatus = roomRows[0].status;
    if (currentStatus === status) {
      return res.status(400).json({
        success: false,
        error: `Room is already in '${status}' status`
      });
    }

    const openStay = await query(`
      SELECT 1 FROM stays s
      JOIN reservation_rooms rr ON rr.reservation_room_id = s.reservation_room_id
      WHERE rr.room_id = ? AND s.actual_check_out IS NULL
      LIMIT 1
    `, [roomId]);

    if (currentStatus === 'occupied' || openStay.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Cannot change room status while a guest is checked in. Complete Check-Out first.'
      });
    }

    const expenseAmount = Number(maintenance_expense || 0);
    if (status === 'maintenance' && (Number.isNaN(expenseAmount) || expenseAmount < 0)) {
      return res.status(400).json({ success: false, error: 'Maintenance expense must be a non-negative number' });
    }

    const nextNotes = status === 'available' ? null : (String(notes || '').trim() || null);
    const conn = await getConnection();
    let inTx = false;
    let hkAssignment = null;
    try {
      await conn.beginTransaction();
      inTx = true;
      await conn.query('UPDATE rooms SET status = ?, notes = ? WHERE room_id = ?', [status, nextNotes, roomId]);
      if (status === 'maintenance' && expenseAmount > 0) {
        await conn.query(
          `INSERT INTO maintenance_expenses (room_id, amount, description, recorded_by)
           VALUES (?, ?, ?, ?)`,
          [roomId, expenseAmount, nextNotes || 'Room maintenance expense', req.user?.staff_id || null]
        );
      } else if (status === 'available') {
        await conn.query(
          `UPDATE housekeeping_tasks
           SET status = 'done',
               completed_at = COALESCE(completed_at, UTC_TIMESTAMP()),
               completed_by = COALESCE(completed_by, ?)
           WHERE room_id = ? AND status <> 'done'`,
          [req.user?.staff_id || null, roomId]
        );
      } else if (status === 'cleaning') {
        hkAssignment = await assignFreeHousekeeper(conn, Number(roomId), nextNotes || 'Room marked for cleaning');
      }
      await conn.commit();
      inTx = false;
    } catch (txErr) {
      if (inTx) await conn.rollback();
      throw txErr;
    } finally {
      conn.release();
    }
    res.json({
      success: true,
      message: `Room status updated to ${status}`,
      housekeeping_assignment: hkAssignment
    });
  } catch (err) {
    next(err);
  }
}

export async function createRoom(req, res, next) {
  try {
    const { room_number, floor, room_type_id, notes } = req.body;
    const cleanNumber = String(room_number || '').trim();
    if (!cleanNumber || !room_type_id) {
      return res.status(400).json({ success: false, error: 'Room number and room type are required' });
    }
    if (!/^\d{1,5}$/.test(cleanNumber)) {
      return res.status(400).json({
        success: false,
        error: 'Room number must contain only digits (1–5 digits, e.g. 301)'
      });
    }
    if (floor !== undefined && floor !== null && Number(floor) === EXCLUDED_FLOOR) {
      return res.status(400).json({ success: false, error: 'Floor 5 is excluded from hotel inventory' });
    }

    const result = await query(
      'INSERT INTO rooms (room_number, floor, room_type_id, status, notes) VALUES (?, ?, ?, "available", ?)',
      [cleanNumber, floor || null, room_type_id, notes || null]
    );

    res.status(201).json({
      success: true,
      data: { room_id: result.insertId, room_number: cleanNumber }
    });
  } catch (err) {
    next(err);
  }
}
