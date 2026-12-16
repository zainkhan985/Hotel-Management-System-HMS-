import { getConnection } from '../config/db.js';
import { getStayOverdueInfo, CHECKOUT_HOUR } from '../utils/dateTime.js';
import { assignFreeHousekeeper } from './housekeepingAssignmentService.js';
import { calculateInvoiceAmounts } from '../utils/billing.js';

let isSweepRunning = false;

/**
 * Ensures late-checkout penalty rows exist in `penalties` for each overdue day of a stay.
 * Returns the list of newly created penalty amounts/records.
 */
export async function ensureLateCheckoutPenalties(conn, stayRow, now = new Date()) {
  const overdueInfo = getStayOverdueInfo(stayRow.check_out_date, now);
  if (!overdueInfo.isOverdue) {
    return { overdueInfo, createdPenalties: [] };
  }

  const dailyFine = Number(stayRow.rate_per_night || 0);
  if (dailyFine <= 0) {
    return { overdueInfo, createdPenalties: [] };
  }

  const createdPenalties = [];
  const checkoutHourLabel = `${String(CHECKOUT_HOUR).padStart(2, '0')}:00`;

  for (const dayStr of overdueInfo.overdueDaysList) {
    const penaltyKey = `late_checkout:${stayRow.stay_id}:${dayStr}`;
    const reason = `Late check-out fine - Room ${stayRow.room_number} (past ${checkoutHourLabel} deadline on ${dayStr})`;

    const [ins] = await conn.query(
      `INSERT IGNORE INTO penalties
         (reservation_id, stay_id, penalty_type, amount, reason, penalty_key, created_by)
       VALUES (?, ?, 'late_checkout', ?, ?, ?, NULL)`,
      [stayRow.reservation_id, stayRow.stay_id, dailyFine, reason, penaltyKey]
    );

    if (ins.affectedRows > 0) {
      createdPenalties.push({
        penalty_id: ins.insertId,
        amount: dailyFine,
        reason,
        day: dayStr
      });
    }
  }

  // If an invoice already exists for this reservation, sync any unbilled unwaived penalties onto it
  if (createdPenalties.length > 0) {
    const [invRows] = await conn.query(
      'SELECT invoice_id, tax_amount, discount_amount FROM invoices WHERE reservation_id = ? FOR UPDATE',
      [stayRow.reservation_id]
    );
    if (invRows.length > 0) {
      const invoiceId = invRows[0].invoice_id;
      const [unbilledPenalties] = await conn.query(
        `SELECT p.penalty_id, p.amount, p.reason
         FROM penalties p
         WHERE p.reservation_id = ?
           AND p.is_waived = 0
           AND NOT EXISTS (SELECT 1 FROM invoice_items ii WHERE ii.penalty_id = p.penalty_id)`,
        [stayRow.reservation_id]
      );

      for (const p of unbilledPenalties) {
        await conn.query(
          `INSERT INTO invoice_items (invoice_id, item_type, stay_id, order_id, penalty_id, description, quantity, unit_price)
           VALUES (?, 'penalty', NULL, NULL, ?, ?, 1, ?)`,
          [invoiceId, p.penalty_id, p.reason, p.amount]
        );
      }

      if (unbilledPenalties.length > 0) {
        const [subRows] = await conn.query(
          'SELECT COALESCE(SUM(quantity * unit_price), 0) AS subtotal FROM invoice_items WHERE invoice_id = ?',
          [invoiceId]
        );
        const taxRate = Number.parseFloat(process.env.TAX_RATE || '0.10');
        const {
          subtotal,
          taxAmount,
          totalAmount,
        } = calculateInvoiceAmounts({
          subtotal: subRows[0]?.subtotal || 0,
          taxRate,
          discountAmount: invRows[0].discount_amount || 0,
        });
        await conn.query(
          `UPDATE invoices
           SET subtotal = ?, tax_amount = ?, total_amount = ?, status = 'issued'
           WHERE invoice_id = ?`,
          [subtotal, taxAmount, totalAmount, invoiceId]
        );
      }
    }
  }

  return { overdueInfo, createdPenalties };
}

/**
 * Sweeps all active stays (`actual_check_out IS NULL`):
 * 1) Records late-checkout penalties once checkout deadline (e.g. 12:00) has passed.
 * 2) Auto-checks out stays and frees rooms to cleaning (+ assigns housekeeper) once auto-checkout grace passes.
 */
export async function processOverdueStays({ now = new Date() } = {}) {
  if (isSweepRunning) {
    return { skipped: true, finedCount: 0, autoCheckedOutCount: 0 };
  }
  isSweepRunning = true;

  const conn = await getConnection();
  let finedCount = 0;
  let autoCheckedOutCount = 0;
  const details = [];

  try {
    const [activeStays] = await conn.query(`
      SELECT s.stay_id, s.reservation_room_id, rr.reservation_id, rr.room_id,
             rr.rate_per_night, rm.room_number, res.check_out_date
      FROM stays s
      JOIN reservation_rooms rr ON rr.reservation_room_id = s.reservation_room_id
      JOIN reservations res ON res.reservation_id = rr.reservation_id
      JOIN rooms rm ON rm.room_id = rr.room_id
      WHERE s.actual_check_out IS NULL
    `);

    for (const st of activeStays) {
      const overdueInfo = getStayOverdueInfo(st.check_out_date, now);
      if (!overdueInfo.isOverdue) continue;

      let inTx = false;
      try {
        await conn.beginTransaction();
        inTx = true;

        const [lockedRows] = await conn.query(
          `SELECT s.stay_id, rr.reservation_id, rr.room_id, rr.rate_per_night,
                  rm.room_number, res.check_out_date
           FROM stays s
           JOIN reservation_rooms rr ON rr.reservation_room_id = s.reservation_room_id
           JOIN reservations res ON res.reservation_id = rr.reservation_id
           JOIN rooms rm ON rm.room_id = rr.room_id
           WHERE s.stay_id = ? AND s.actual_check_out IS NULL
           FOR UPDATE`,
          [st.stay_id]
        );

        if (lockedRows.length === 0) {
          await conn.rollback();
          inTx = false;
          continue;
        }

        const lockedStay = lockedRows[0];
        const { createdPenalties } = await ensureLateCheckoutPenalties(conn, lockedStay, now);
        if (createdPenalties.length > 0) {
          finedCount += createdPenalties.length;
        }

        let hkAssignment = null;
        if (overdueInfo.shouldAutoCheckout) {
          await conn.query(
            `UPDATE stays
             SET actual_check_out = UTC_TIMESTAMP(), checked_out_by = NULL, auto_checked_out = 1
             WHERE stay_id = ? AND actual_check_out IS NULL`,
            [lockedStay.stay_id]
          );

          await conn.query("UPDATE rooms SET status = 'cleaning' WHERE room_id = ?", [lockedStay.room_id]);
          hkAssignment = await assignFreeHousekeeper(
            conn,
            lockedStay.room_id,
            'Post-checkout cleaning (auto-checkout)'
          );

          const [openStays] = await conn.query(
            `SELECT COUNT(*) AS count
             FROM stays s
             JOIN reservation_rooms rr ON rr.reservation_room_id = s.reservation_room_id
             WHERE rr.reservation_id = ? AND s.actual_check_out IS NULL`,
            [lockedStay.reservation_id]
          );
          if (openStays[0]?.count === 0) {
            await conn.query(
              "UPDATE reservations SET status = 'checked_out' WHERE reservation_id = ?",
              [lockedStay.reservation_id]
            );
          }

          autoCheckedOutCount++;
        }

        await conn.commit();
        inTx = false;

        if (createdPenalties.length > 0 || overdueInfo.shouldAutoCheckout) {
          details.push({
            stay_id: lockedStay.stay_id,
            reservation_id: lockedStay.reservation_id,
            room_number: lockedStay.room_number,
            penalties_added: createdPenalties.length,
            auto_checked_out: overdueInfo.shouldAutoCheckout,
            housekeeping: hkAssignment
          });
        }
      } catch (innerErr) {
        if (inTx) await conn.rollback();
        console.error(`Overdue sweep error for stay ${st.stay_id}:`, innerErr.message);
      }
    }

    return { skipped: false, finedCount, autoCheckedOutCount, details };
  } finally {
    conn.release();
    isSweepRunning = false;
  }
}
