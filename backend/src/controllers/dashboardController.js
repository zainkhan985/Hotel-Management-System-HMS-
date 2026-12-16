import { query } from '../config/db.js';
import { getLocalDateString } from '../utils/dateTime.js';

export async function getDashboardSummary(req, res, next) {
  try {
    const todayStr = getLocalDateString(0);

    // Query 12.5: Front-desk snapshot (using authoritative hotel date, excluding floor 5)
    const snapshotSql = `
      SELECT (SELECT COUNT(*) FROM rooms WHERE status = 'available' AND (floor IS NULL OR floor <> 5)) AS rooms_available,
             (SELECT COUNT(*) FROM rooms WHERE status = 'occupied' AND (floor IS NULL OR floor <> 5)) AS rooms_occupied,
             (SELECT COUNT(*) FROM rooms WHERE status = 'cleaning' AND (floor IS NULL OR floor <> 5)) AS rooms_cleaning,
             (SELECT COUNT(*) FROM rooms WHERE status = 'maintenance' AND (floor IS NULL OR floor <> 5)) AS rooms_maintenance,
             (SELECT COUNT(*) FROM rooms WHERE (floor IS NULL OR floor <> 5)) AS total_rooms,
             (SELECT COUNT(*) FROM reservations WHERE check_in_date = ? AND status IN ('pending', 'confirmed')) AS arrivals_today,
             (SELECT COUNT(*) FROM reservations WHERE check_out_date = ? AND status = 'checked_in') AS departures_today,
             (SELECT COUNT(*) FROM stays WHERE actual_check_out IS NULL) AS in_house_rooms,
             (SELECT COUNT(*) FROM housekeeping_tasks WHERE status <> 'done') AS open_cleaning_tasks,
             (SELECT COUNT(*) FROM invoices WHERE status = 'issued') AS unpaid_invoices,
             (SELECT COUNT(*) FROM reservations WHERE status IN ('cancelled', 'no_show')) AS cancelled_no_show_count
    `;
    const snapshots = await query(snapshotSql, [todayStr, todayStr]);
    const summary = snapshots[0] || {};

    // Query 12.1: Today's arrivals
    const arrivalsSql = `
      SELECT res.reservation_id,
             res.guest_id,
             CONCAT('RES-', LPAD(res.reservation_id, 4, '0')) AS code,
             CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
             g.phone AS guest_phone,
             (g.id_type IS NOT NULL AND g.id_number IS NOT NULL) AS id_complete,
             res.status, res.source,
             COUNT(rr.room_id) AS rooms_count,
             GROUP_CONCAT(rm.room_number ORDER BY rm.room_number SEPARATOR ', ') AS rooms,
             SUM(CASE WHEN rm.status = 'maintenance' THEN 1 ELSE 0 END) AS maintenance_rooms_count
      FROM reservations res
      JOIN guests g ON g.guest_id = res.guest_id
      JOIN reservation_rooms rr ON rr.reservation_id = res.reservation_id
      JOIN rooms rm ON rm.room_id = rr.room_id
      WHERE res.check_in_date = ? AND res.status IN ('pending', 'confirmed')
        AND (rm.floor IS NULL OR rm.floor <> 5)
      GROUP BY res.reservation_id, g.first_name, g.last_name, g.phone, g.id_type, g.id_number, res.status, res.source
      ORDER BY res.reservation_id
    `;
    const arrivalsToday = await query(arrivalsSql, [todayStr]);

    // Query 12.2: Today's departures
    const departuresSql = `
      SELECT res.reservation_id,
             res.guest_id,
             CONCAT('RES-', LPAD(res.reservation_id, 4, '0')) AS code,
             CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
             g.phone AS guest_phone,
             rm.room_number, s.stay_id, s.actual_check_in, res.check_out_date
      FROM reservations res
      JOIN guests g ON g.guest_id = res.guest_id
      JOIN reservation_rooms rr ON rr.reservation_id = res.reservation_id
      JOIN stays s ON s.reservation_room_id = rr.reservation_room_id AND s.actual_check_out IS NULL
      JOIN rooms rm ON rm.room_id = rr.room_id
      WHERE res.check_out_date = ?
      ORDER BY rm.room_number
    `;
    const departuresToday = await query(departuresSql, [todayStr]);

    // Query 12.4: Overdue departures (in-house past scheduled check-out date)
    const overdueSql = `
      SELECT rm.room_number,
             CONCAT('RES-', LPAD(res.reservation_id, 4, '0')) AS code,
             CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
             g.phone AS guest_phone,
             res.check_out_date,
             DATEDIFF(?, res.check_out_date) AS days_overdue,
             res.reservation_id, s.stay_id
      FROM stays s
      JOIN reservation_rooms rr ON rr.reservation_room_id = s.reservation_room_id
      JOIN reservations res ON res.reservation_id = rr.reservation_id
      JOIN guests g ON g.guest_id = res.guest_id
      JOIN rooms rm ON rm.room_id = rr.room_id
      WHERE s.actual_check_out IS NULL AND res.check_out_date < ?
      ORDER BY res.check_out_date ASC
    `;
    const overdueDepartures = await query(overdueSql, [todayStr, todayStr]);

    // Operational Alert 2: Unpaid / Issued invoices
    const unpaidInvoicesSql = `
      SELECT i.invoice_id,
             CONCAT('INV-', LPAD(i.invoice_id, 4, '0')) AS invoice_no,
             i.reservation_id,
             CONCAT('RES-', LPAD(res.reservation_id, 4, '0')) AS res_code,
             CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
             g.phone AS guest_phone,
             i.issue_date,
             i.total_amount,
             COALESCE(SUM(p.amount), 0) AS net_paid,
             GREATEST(i.total_amount - COALESCE(SUM(p.amount), 0), 0) AS balance_due
      FROM invoices i
      JOIN reservations res ON res.reservation_id = i.reservation_id
      JOIN guests g ON g.guest_id = res.guest_id
      LEFT JOIN payments p ON p.reservation_id = i.reservation_id
      WHERE i.status = 'issued'
      GROUP BY i.invoice_id, i.reservation_id, g.first_name, g.last_name, g.phone, i.issue_date, i.total_amount
      ORDER BY i.issue_date ASC
      LIMIT 10
    `;
    const unpaidInvoicesList = await query(unpaidInvoicesSql);

    // Operational Alert 3: Cancelled & No-Show reservations
    const cancelledNoShowSql = `
      SELECT res.reservation_id,
             res.guest_id,
             CONCAT('RES-', LPAD(res.reservation_id, 4, '0')) AS code,
             CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
             g.phone AS guest_phone,
             res.status,
             res.source,
             res.check_in_date,
             res.check_out_date,
             res.cancel_reason,
             GROUP_CONCAT(rm.room_number ORDER BY rm.room_number SEPARATOR ', ') AS rooms
      FROM reservations res
      JOIN guests g ON g.guest_id = res.guest_id
      LEFT JOIN reservation_rooms rr ON rr.reservation_id = res.reservation_id
      LEFT JOIN rooms rm ON rm.room_id = rr.room_id
      WHERE res.status IN ('cancelled', 'no_show')
      GROUP BY res.reservation_id, res.guest_id, g.first_name, g.last_name, g.phone, res.status, res.source, res.check_in_date, res.check_out_date, res.cancel_reason
      ORDER BY res.reservation_id DESC
      LIMIT 10
    `;
    const cancelledOrNoShow = await query(cancelledNoShowSql);

    res.json({
      success: true,
      data: {
        summary: {
          ...summary,
          occupancy_rate: summary.total_rooms > 0
            ? Math.round((summary.rooms_occupied / summary.total_rooms) * 100)
            : 0
        },
        arrivalsToday,
        departuresToday,
        overdueDepartures,
        unpaidInvoicesList,
        cancelledOrNoShow
      }
    });
  } catch (err) {
    next(err);
  }
}
