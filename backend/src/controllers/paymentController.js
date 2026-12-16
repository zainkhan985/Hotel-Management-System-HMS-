import { query, getConnection } from '../config/db.js';

export async function processPayment(req, res, next) {
  const conn = await getConnection();
  try {
    const {
      reservation_id,
      amount,
      method = 'cash',
      transaction_ref
    } = req.body;
    const staffId = req.user?.staff_id || 1;

    if (!reservation_id || !amount || Number(amount) <= 0) {
      return res.status(400).json({ success: false, error: 'reservation_id and positive amount are required' });
    }

    const payAmount = Number(amount);

    if (!['cash', 'card', 'bank_transfer', 'online', 'cheque'].includes(method)) {
      return res.status(400).json({ success: false, error: 'Invalid payment method' });
    }

    if (['card', 'bank_transfer', 'online'].includes(method) && !transaction_ref) {
      return res.status(400).json({ success: false, error: 'Transaction reference is required for electronic payments' });
    }

    await conn.beginTransaction();

    // Query 9.2 & 9.3: If invoice exists, ensure payment does not exceed balance
    const [invRows] = await conn.query('SELECT invoice_id, total_amount, status FROM invoices WHERE reservation_id = ?', [reservation_id]);
    if (invRows.length > 0) {
      const inv = invRows[0];
      const [payRows] = await conn.query('SELECT COALESCE(SUM(amount), 0) AS net_paid FROM payments WHERE reservation_id = ?', [reservation_id]);
      const netPaid = Math.round(Number(payRows[0]?.net_paid || 0) * 100) / 100;
      const balanceDue = Math.max(0, Math.round((Number(inv.total_amount) - netPaid) * 100) / 100);

      if (payAmount > balanceDue) {
        await conn.rollback();
        conn.release();
        return res.status(400).json({
          success: false,
          error: `Payment amount (${payAmount}) exceeds remaining balance due (${balanceDue.toFixed(2)})`
        });
      }
    }

    // Insert payment
    const [insertResult] = await conn.query(`
      INSERT INTO payments (reservation_id, amount, method, transaction_ref, processed_by)
      VALUES (?, ?, ?, ?, ?)
    `, [reservation_id, payAmount, method, transaction_ref || null, staffId]);

    // Query 9.4: Recompute invoice status if invoice exists
    await conn.query(`
      UPDATE invoices i
      SET i.status = IF((SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.reservation_id = i.reservation_id) >= i.total_amount, 'paid', 'issued')
      WHERE i.reservation_id = ?
    `, [reservation_id]);

    await conn.commit();
    conn.release();

    res.status(201).json({
      success: true,
      data: {
        payment_id: insertResult.insertId,
        amount: payAmount,
        method,
        transaction_ref
      }
    });
  } catch (err) {
    await conn.rollback();
    conn.release();
    next(err);
  }
}

export async function processRefund(req, res, next) {
  const conn = await getConnection();
  try {
    const { reservation_id, refund_amount, method = 'cash', transaction_ref, notes } = req.body;
    const staffId = req.user?.staff_id || 1;

    if (!reservation_id || !refund_amount || Number(refund_amount) <= 0) {
      return res.status(400).json({ success: false, error: 'reservation_id and positive refund_amount are required' });
    }

    const refund = Number(refund_amount);

    await conn.beginTransaction();

    // Query 9.5: Net payments may never drop below zero
    const [currentPay] = await conn.query('SELECT COALESCE(SUM(amount), 0) AS net_paid FROM payments WHERE reservation_id = ?', [reservation_id]);
    const netPaid = Number(currentPay[0]?.net_paid || 0);

    if (netPaid - refund < 0) {
      await conn.rollback();
      conn.release();
      return res.status(400).json({
        success: false,
        error: `Refund amount (${refund}) exceeds total net payments made (${netPaid.toFixed(2)})`
      });
    }

    // Insert negative payment
    const [insertResult] = await conn.query(`
      INSERT INTO payments (reservation_id, amount, method, transaction_ref, processed_by)
      VALUES (?, ?, ?, ?, ?)
    `, [reservation_id, -refund, method, transaction_ref || (notes ? `Refund: ${notes}` : 'Refund'), staffId]);

    // Query 9.4: Recompute invoice status
    await conn.query(`
      UPDATE invoices i
      SET i.status = IF((SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.reservation_id = i.reservation_id) >= i.total_amount, 'paid', 'issued')
      WHERE i.reservation_id = ?
    `, [reservation_id]);

    await conn.commit();
    conn.release();

    res.status(201).json({
      success: true,
      data: {
        payment_id: insertResult.insertId,
        refunded_amount: refund,
        remaining_net_paid: netPaid - refund
      }
    });
  } catch (err) {
    await conn.rollback();
    conn.release();
    next(err);
  }
}

export async function getPaymentsByReservation(req, res, next) {
  try {
    const resId = req.params.reservationId;
    const sql = `
      SELECT p.payment_id, p.amount, p.method, p.transaction_ref, p.paid_at,
             CASE WHEN p.amount < 0 THEN 'refund' ELSE 'payment' END AS kind,
             CONCAT(st.first_name, ' ', st.last_name) AS processed_by
      FROM payments p
      JOIN staff st ON st.staff_id = p.processed_by
      WHERE p.reservation_id = ?
      ORDER BY p.paid_at ASC
    `;
    const payments = await query(sql, [resId]);
    res.json({ success: true, data: payments });
  } catch (err) {
    next(err);
  }
}
