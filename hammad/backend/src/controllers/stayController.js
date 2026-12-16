import { query, getConnection } from '../config/db.js';
import { getStayOverdueInfo, CHECKOUT_HOUR } from '../utils/dateTime.js';
import { assignFreeHousekeeper } from '../services/housekeepingAssignmentService.js';
import { ensureLateCheckoutPenalties, processOverdueStays } from '../services/overdueCheckoutService.js';
import { createInvoiceForReservation } from './invoiceController.js';

export async function getInHouseStays(req, res, next) {
  try {
    const now = new Date();
    const rows = await query(`
      SELECT
        s.stay_id,
        res.reservation_id,
        CONCAT('RES-', LPAD(res.reservation_id, 4, '0')) AS res_code,
        rm.room_id,
        rm.room_number,
        rm.floor,
        rt.name AS room_type,
        rr.rate_per_night,
        g.guest_id,
        CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
        g.phone AS guest_phone,
        s.actual_check_in,
        DATE_FORMAT(res.check_out_date, '%Y-%m-%d') AS check_out_date,
        (
          SELECT COUNT(*)
          FROM service_orders so
          WHERE so.stay_id = s.stay_id AND so.status <> 'cancelled'
        ) AS service_orders_count,
        (
          SELECT COALESCE(SUM(p.amount), 0)
          FROM penalties p
          WHERE p.reservation_id = res.reservation_id AND p.is_waived = 0
        ) AS penalties_total
      FROM stays s
      JOIN reservation_rooms rr ON rr.reservation_room_id = s.reservation_room_id
      JOIN reservations res ON res.reservation_id = rr.reservation_id
      JOIN guests g ON g.guest_id = res.guest_id
      JOIN rooms rm ON rm.room_id = rr.room_id
      JOIN room_types rt ON rt.room_type_id = rm.room_type_id
      WHERE s.actual_check_out IS NULL
      ORDER BY rm.room_number ASC
    `);

    const stays = rows.map((row) => {
      const overdue = getStayOverdueInfo(row.check_out_date, now);
      return {
        ...row,
        days_overdue: overdue.overdueDays,
        is_overdue: overdue.isOverdue,
        checkout_deadline_hour: CHECKOUT_HOUR
      };
    });

    res.json({ success: true, data: stays });
  } catch (err) {
    next(err);
  }
}

export async function checkIn(req, res, next) {
  const conn = await getConnection();
  let inTransaction = false;
  try {
    const { reservation_id, room_ids } = req.body;
    const staffId = req.user?.staff_id || 1;

    if (!reservation_id) {
      return res.status(400).json({ success: false, error: 'reservation_id is required' });
    }

    await conn.beginTransaction();
    inTransaction = true;

    const [resRows] = await conn.query(`
      SELECT res.reservation_id, res.status, res.check_in_date,
             g.id_type, g.id_number
      FROM reservations res
      JOIN guests g ON g.guest_id = res.guest_id
      WHERE res.reservation_id = ?
      FOR UPDATE
    `, [reservation_id]);

    if (!resRows || resRows.length === 0) {
      await conn.rollback();
      inTransaction = false;
      return res.status(404).json({ success: false, error: 'Reservation not found' });
    }

    const reservation = resRows[0];
    if (reservation.status !== 'confirmed') {
      await conn.rollback();
      inTransaction = false;
      return res.status(400).json({
        success: false,
        error: `Reservation must be confirmed before check-in (current status: ${reservation.status})`
      });
    }

    if (!reservation.id_type || !reservation.id_number) {
      await conn.rollback();
      inTransaction = false;
      return res.status(400).json({
        success: false,
        error: 'Guest ID type and ID number must be recorded before check-in'
      });
    }

    let roomFilter = '';
    const roomParams = [reservation_id];
    if (Array.isArray(room_ids) && room_ids.length > 0) {
      roomFilter = ` AND rr.room_id IN (${room_ids.map(() => '?').join(',')})`;
      roomParams.push(...room_ids);
    }

    const [targetRooms] = await conn.query(`
      SELECT rr.reservation_room_id, rr.room_id, rm.room_number, rm.status AS room_status
      FROM reservation_rooms rr
      JOIN rooms rm ON rm.room_id = rr.room_id
      WHERE rr.reservation_id = ?
        AND NOT EXISTS (SELECT 1 FROM stays s WHERE s.reservation_room_id = rr.reservation_room_id)
        ${roomFilter}
      FOR UPDATE
    `, roomParams);

    if (!targetRooms || targetRooms.length === 0) {
      await conn.rollback();
      inTransaction = false;
      return res.status(400).json({
        success: false,
        error: 'No pending rooms found to check in for this reservation'
      });
    }

    const notReady = targetRooms.filter((r) => r.room_status !== 'available');
    if (notReady.length > 0) {
      await conn.rollback();
      inTransaction = false;
      return res.status(400).json({
        success: false,
        error: `Room(s) not ready for check-in: ${notReady.map((r) => `${r.room_number} (${r.room_status})`).join(', ')}`
      });
    }

    for (const r of targetRooms) {
      await conn.query(
        'INSERT INTO stays (reservation_room_id, actual_check_in, checked_in_by) VALUES (?, UTC_TIMESTAMP(), ?)',
        [r.reservation_room_id, staffId]
      );
      await conn.query("UPDATE rooms SET status = 'occupied', notes = NULL WHERE room_id = ?", [r.room_id]);
    }

    await conn.query(
      "UPDATE reservations SET status = 'checked_in' WHERE reservation_id = ? AND status = 'confirmed'",
      [reservation_id]
    );

    await conn.commit();
    inTransaction = false;

    res.json({
      success: true,
      message: 'Check-in completed successfully',
      reservation_id,
      checked_in_rooms: targetRooms.map((r) => r.room_number)
    });
  } catch (err) {
    if (inTransaction) {
      await conn.rollback();
    }
    next(err);
  } finally {
    conn.release();
  }
}

export async function checkOut(req, res, next) {
  const conn = await getConnection();
  let inTransaction = false;
  try {
    const { reservation_id, stay_ids, waive_late_fee = false } = req.body;
    const staffId = req.user?.staff_id || 1;

    if (!reservation_id) {
      return res.status(400).json({ success: false, error: 'reservation_id is required' });
    }

    await conn.beginTransaction();
    inTransaction = true;

    let stayFilter = '';
    const selectParams = [reservation_id];
    if (stay_ids && Array.isArray(stay_ids) && stay_ids.length > 0) {
      stayFilter = ` AND s.stay_id IN (${stay_ids.map(() => '?').join(',')})`;
      selectParams.push(...stay_ids);
    }

    const [targetStays] = await conn.query(`
      SELECT s.stay_id, rr.reservation_id, rr.reservation_room_id, rr.room_id, rm.room_number,
             rr.rate_per_night, res.check_out_date
      FROM stays s
      JOIN reservation_rooms rr ON rr.reservation_room_id = s.reservation_room_id
      JOIN reservations res ON res.reservation_id = rr.reservation_id
      JOIN rooms rm ON rm.room_id = rr.room_id
      WHERE rr.reservation_id = ? AND s.actual_check_out IS NULL ${stayFilter}
      FOR UPDATE
    `, selectParams);

    if (!targetStays || targetStays.length === 0) {
      await conn.rollback();
      inTransaction = false;
      return res.status(400).json({
        success: false,
        error: 'No active in-house stays found to check out for this reservation'
      });
    }

    const now = new Date();
    let totalLateFee = 0;

    if (waive_late_fee) {
      const targetStayIdsForWaive = targetStays.map((s) => s.stay_id);
      const waivePlaceholders = targetStayIdsForWaive.map(() => '?').join(',');
      await conn.query(
        `UPDATE penalties
         SET is_waived = 1, waived_by = ?, waived_at = UTC_TIMESTAMP(), waive_reason = 'Waived at check-out'
         WHERE stay_id IN (${waivePlaceholders}) AND penalty_type = 'late_checkout' AND is_waived = 0`,
        [staffId, ...targetStayIdsForWaive]
      );
    } else {
      for (const st of targetStays) {
        await ensureLateCheckoutPenalties(conn, st, now);
      }
      const targetStayIdsForSum = targetStays.map((s) => s.stay_id);
      const sumPlaceholders = targetStayIdsForSum.map(() => '?').join(',');
      const [feeRows] = await conn.query(
        `SELECT COALESCE(SUM(amount), 0) AS total_late
         FROM penalties
         WHERE stay_id IN (${sumPlaceholders}) AND penalty_type = 'late_checkout' AND is_waived = 0`,
        targetStayIdsForSum
      );
      totalLateFee = Number(feeRows[0]?.total_late || 0);
    }

    const targetStayIds = targetStays.map((s) => s.stay_id);
    const stayPlaceholders = targetStayIds.map(() => '?').join(',');
    await conn.query(`
      UPDATE stays
      SET actual_check_out = UTC_TIMESTAMP(), checked_out_by = ?, auto_checked_out = 0
      WHERE stay_id IN (${stayPlaceholders}) AND actual_check_out IS NULL
    `, [staffId, ...targetStayIds]);

    const uniqueCheckedOutRooms = Array.from(
      new Map(targetStays.map((s) => [s.room_id, s])).values()
    );

    const housekeepingAssignments = [];
    for (const r of uniqueCheckedOutRooms) {
      await conn.query("UPDATE rooms SET status = 'cleaning', notes = NULL WHERE room_id = ?", [r.room_id]);
      const assignment = await assignFreeHousekeeper(conn, r.room_id, 'Post-checkout cleaning');
      housekeepingAssignments.push({
        room_id: r.room_id,
        room_number: r.room_number,
        ...assignment
      });
    }

    const [openStays] = await conn.query(`
      SELECT COUNT(*) AS count
      FROM stays s
      JOIN reservation_rooms rr ON rr.reservation_room_id = s.reservation_room_id
      WHERE rr.reservation_id = ? AND s.actual_check_out IS NULL
    `, [reservation_id]);

    let generatedInvoice = null;
    if (openStays[0]?.count === 0) {
      await conn.query("UPDATE reservations SET status = 'checked_out' WHERE reservation_id = ?", [reservation_id]);
      generatedInvoice = await createInvoiceForReservation(conn, reservation_id, {
        staffId,
        waive_late_fee: Boolean(waive_late_fee)
      });
    }

    await conn.commit();
    inTransaction = false;

    res.json({
      success: true,
      message: totalLateFee > 0
        ? `Check-out completed with PKR ${totalLateFee.toLocaleString()} late check-out fine recorded`
        : 'Check-out completed and invoice generated',
      reservation_id,
      late_fee_charged: totalLateFee,
      housekeeping_assignments: housekeepingAssignments,
      invoice_id: generatedInvoice?.invoice_id || null,
      invoice_no: generatedInvoice?.invoice_no || null
    });
  } catch (err) {
    if (inTransaction) {
      await conn.rollback();
    }
    next(err);
  } finally {
    conn.release();
  }
}

export async function runOverdueSweep(req, res, next) {
  try {
    const result = await processOverdueStays();
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}