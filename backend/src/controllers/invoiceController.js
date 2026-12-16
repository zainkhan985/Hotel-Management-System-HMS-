import { query, getConnection } from '../config/db.js';
import { ensureLateCheckoutPenalties } from '../services/overdueCheckoutService.js';
import { calculateInvoiceAmounts, ceilCurrency } from '../utils/billing.js';

const DEFAULT_TAX_RATE = parseFloat(process.env.TAX_RATE || '0.10');

async function recalculateInvoiceTotals(conn, invoiceId, reservationId, taxRate = DEFAULT_TAX_RATE) {
  const [invRows] = await conn.query(
    'SELECT discount_amount FROM invoices WHERE invoice_id = ? FOR UPDATE',
    [invoiceId]
  );
  if (!invRows || invRows.length === 0) return null;

  const [subRows] = await conn.query(
    'SELECT COALESCE(SUM(quantity * unit_price), 0) AS subtotal FROM invoice_items WHERE invoice_id = ?',
    [invoiceId]
  );
  const {
    subtotal,
    taxAmount,
    discountAmount,
    totalAmount,
  } = calculateInvoiceAmounts({
    subtotal: subRows[0]?.subtotal || 0,
    taxRate,
    discountAmount: invRows[0].discount_amount || 0,
  });

  const [payRows] = await conn.query(
    'SELECT COALESCE(SUM(amount), 0) AS net_paid FROM payments WHERE reservation_id = ?',
    [reservationId]
  );
  const netPaid = Number(payRows[0]?.net_paid || 0);
  const invStatus = (netPaid >= totalAmount && totalAmount > 0) ? 'paid' : 'issued';

  await conn.query(
    `UPDATE invoices
     SET subtotal = ?, tax_amount = ?, discount_amount = ?, total_amount = ?, status = ?
     WHERE invoice_id = ?`,
    [subtotal, taxAmount, discountAmount, totalAmount, invStatus, invoiceId]
  );

  return { subtotal, taxAmount, discountAmount, totalAmount, netPaid, invStatus };
}

export async function createInvoiceForReservation(
  conn,
  reservationId,
  { staffId = 1, discount = 0, penalty_items = [], waive_late_fee = false, taxRate = DEFAULT_TAX_RATE } = {}
) {
  const [existingInv] = await conn.query(
    'SELECT invoice_id FROM invoices WHERE reservation_id = ? FOR UPDATE',
    [reservationId]
  );
  if (existingInv.length > 0) {
    return {
      alreadyExisted: true,
      invoice_id: existingInv[0].invoice_id,
      invoice_no: `INV-${String(existingInv[0].invoice_id).padStart(4, '0')}`
    };
  }

  const [invResult] = await conn.query(
    `INSERT INTO invoices (reservation_id, subtotal, tax_amount, discount_amount, total_amount, status, generated_by)
     VALUES (?, 0, 0, 0, 0, 'issued', ?)`,
    [reservationId, staffId]
  );
  const invoiceId = invResult.insertId;

  // Room item lines
  await conn.query(
    `INSERT INTO invoice_items (invoice_id, item_type, stay_id, order_id, description, quantity, unit_price)
     SELECT ?, 'room', s.stay_id, NULL,
            CONCAT('Room ', rm.room_number, ' (', rt.name, ') - ', DATEDIFF(res.check_out_date, res.check_in_date), ' night(s)'),
            DATEDIFF(res.check_out_date, res.check_in_date), rr.rate_per_night
     FROM stays s
     JOIN reservation_rooms rr ON rr.reservation_room_id = s.reservation_room_id
     JOIN reservations res ON res.reservation_id = rr.reservation_id
     JOIN rooms rm ON rm.room_id = rr.room_id
     JOIN room_types rt ON rt.room_type_id = rm.room_type_id
     WHERE rr.reservation_id = ?`,
    [invoiceId, reservationId]
  );

  // Service item lines (cancelled excluded)
  await conn.query(
    `INSERT INTO invoice_items (invoice_id, item_type, stay_id, order_id, description, quantity, unit_price)
     SELECT ?, 'service', NULL, so.order_id,
            CONCAT(sv.name, ' - Room ', rm.room_number),
            so.quantity, so.unit_price
     FROM service_orders so
     JOIN services sv ON sv.service_id = so.service_id
     JOIN stays s ON s.stay_id = so.stay_id
     JOIN reservation_rooms rr ON rr.reservation_room_id = s.reservation_room_id
     JOIN rooms rm ON rm.room_id = rr.room_id
     WHERE rr.reservation_id = ? AND so.status <> 'cancelled'`,
    [invoiceId, reservationId]
  );

  if (waive_late_fee) {
    await conn.query(
      `UPDATE penalties
       SET is_waived = 1, waived_by = ?, waived_at = UTC_TIMESTAMP(), waive_reason = 'Waived at invoice generation'
       WHERE reservation_id = ? AND penalty_type = 'late_checkout' AND is_waived = 0`,
      [staffId, reservationId]
    );
  } else {
    const [stayRows] = await conn.query(
      `SELECT s.stay_id, rr.reservation_id, rr.room_id, s.actual_check_out, res.check_out_date,
              rm.room_number, rr.rate_per_night
       FROM stays s
       JOIN reservation_rooms rr ON rr.reservation_room_id = s.reservation_room_id
       JOIN reservations res ON res.reservation_id = rr.reservation_id
       JOIN rooms rm ON rm.room_id = rr.room_id
       WHERE rr.reservation_id = ? AND s.actual_check_out IS NOT NULL`,
      [reservationId]
    );

    for (const st of stayRows) {
      await ensureLateCheckoutPenalties(conn, st, new Date(st.actual_check_out));
    }
  }

  if (Array.isArray(penalty_items) && penalty_items.length > 0) {
    for (const p of penalty_items) {
      const amt = Number(p.unit_price || 0) * Number(p.quantity || 1);
      if (p.description && amt > 0) {
        const validTypes = ['late_checkout', 'damage', 'smoking', 'lost_key', 'other'];
        const pType = validTypes.includes(p.penalty_type) ? p.penalty_type : 'other';
        await conn.query(
          `INSERT INTO penalties (reservation_id, stay_id, penalty_type, amount, reason, created_by)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [reservationId, p.stay_id || null, pType, amt, String(p.description).trim(), staffId]
        );
      }
    }
  }

  const [unbilledPenalties] = await conn.query(
    `SELECT p.penalty_id, p.amount, p.reason
     FROM penalties p
     WHERE p.reservation_id = ?
       AND p.is_waived = 0
       AND NOT EXISTS (SELECT 1 FROM invoice_items ii WHERE ii.penalty_id = p.penalty_id)`,
    [reservationId]
  );

  for (const pen of unbilledPenalties) {
    await conn.query(
      `INSERT INTO invoice_items (invoice_id, item_type, stay_id, order_id, penalty_id, description, quantity, unit_price)
       VALUES (?, 'penalty', NULL, NULL, ?, ?, 1, ?)`,
      [invoiceId, pen.penalty_id, pen.reason, pen.amount]
    );
  }

  const discountAmount = Number(discount) || 0;
  await conn.query('UPDATE invoices SET discount_amount = ? WHERE invoice_id = ?', [discountAmount, invoiceId]);
  const totals = await recalculateInvoiceTotals(conn, invoiceId, reservationId, taxRate);

  return {
    alreadyExisted: false,
    invoice_id: invoiceId,
    invoice_no: `INV-${String(invoiceId).padStart(4, '0')}`,
    ...totals
  };
}

export async function generateInvoice(req, res, next) {
  const conn = await getConnection();
  let inTransaction = false;

  try {
    const { reservation_id, discount = 0, penalty_items = [], waive_late_fee = false } = req.body;
    const staffId = req.user?.staff_id || 1;
    const role = String(req.user?.role_name || req.user?.role || '').trim().toLowerCase();
    const taxRate = DEFAULT_TAX_RATE;

    if (!reservation_id) {
      return res.status(400).json({ success: false, error: 'reservation_id is required' });
    }

    const requestedDiscount = Number(discount || 0);
    if (Number.isNaN(requestedDiscount) || requestedDiscount < 0) {
      return res.status(400).json({ success: false, error: 'Discount must be a non-negative number' });
    }
    if (requestedDiscount > 0 && !['admin', 'manager'].includes(role)) {
      return res.status(403).json({
        success: false,
        error: 'Unauthorized: Applying a discount during checkout requires Admin or Manager approval'
      });
    }

    await conn.beginTransaction();
    inTransaction = true;

    const [openStays] = await conn.query(
      `SELECT COUNT(*) AS count
       FROM stays s
       JOIN reservation_rooms rr ON rr.reservation_room_id = s.reservation_room_id
       WHERE rr.reservation_id = ? AND s.actual_check_out IS NULL`,
      [reservation_id]
    );

    if (openStays[0]?.count > 0) {
      await conn.rollback();
      inTransaction = false;
      return res.status(400).json({
        success: false,
        error: 'Cannot generate invoice: All stays for this reservation must be checked out first'
      });
    }

    const invData = await createInvoiceForReservation(conn, reservation_id, {
      staffId,
      discount: requestedDiscount,
      penalty_items,
      waive_late_fee,
      taxRate
    });

    if (invData.alreadyExisted) {
      await conn.rollback();
      inTransaction = false;
      return res.status(400).json({
        success: false,
        error: `Invoice already exists for this reservation (ID: ${invData.invoice_id})`
      });
    }

    await conn.commit();
    inTransaction = false;

    res.status(201).json({
      success: true,
      data: {
        invoice_id: invData.invoice_id,
        invoice_no: invData.invoice_no,
        subtotal: invData.subtotal,
        tax_amount: invData.taxAmount,
        discount_amount: invData.discountAmount,
        total_amount: invData.totalAmount,
        net_paid: invData.netPaid,
        balance_due: Math.max(0, invData.totalAmount - invData.netPaid),
        status: invData.invStatus
      }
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

export async function getInvoiceById(req, res, next) {
  try {
    const invoiceId = req.params.id;

    // Query 8.3: Print invoice header
    const headerSql = `
      SELECT i.invoice_id,
             CONCAT('INV-', LPAD(i.invoice_id, 4, '0')) AS invoice_no,
             i.reservation_id,
             CONCAT('RES-', LPAD(i.reservation_id, 4, '0')) AS reservation_no,
             i.issue_date, i.subtotal, i.tax_amount, i.discount_amount, i.total_amount, i.status,
             g.guest_id, CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
             g.email AS guest_email, g.phone AS guest_phone,
             g.address AS guest_address, g.city AS guest_city,
             g.id_type, g.id_number,
             res.check_in_date, res.check_out_date,
             DATEDIFF(res.check_out_date, res.check_in_date) AS nights,
             CONCAT(st.first_name, ' ', st.last_name) AS generated_by_name
      FROM invoices i
      JOIN reservations res ON res.reservation_id = i.reservation_id
      JOIN guests g ON g.guest_id = res.guest_id
      JOIN staff st ON st.staff_id = i.generated_by
      WHERE i.invoice_id = ?
    `;
    const headers = await query(headerSql, [invoiceId]);

    if (!headers || headers.length === 0) {
      return res.status(404).json({ success: false, error: 'Invoice not found' });
    }

    const invoice = headers[0];

    // Query 8.4: Lines
    const itemsSql = `
      SELECT item_id, item_type, penalty_id, description, quantity, unit_price,
             (quantity * unit_price) AS line_total
      FROM invoice_items
      WHERE invoice_id = ?
      ORDER BY FIELD(item_type, 'room', 'service', 'penalty', 'other'), item_id ASC
    `;
    invoice.items = await query(itemsSql, [invoiceId]);

    // Penalties audit log for this reservation
    const penaltiesSql = `
      SELECT p.penalty_id, p.reservation_id, p.stay_id, p.penalty_type, p.amount, p.reason,
             p.is_waived, p.waived_at, p.waive_reason, p.created_at,
             CONCAT(cb.first_name, ' ', cb.last_name) AS created_by_name,
             CONCAT(wb.first_name, ' ', wb.last_name) AS waived_by_name
      FROM penalties p
      LEFT JOIN staff cb ON cb.staff_id = p.created_by
      LEFT JOIN staff wb ON wb.staff_id = p.waived_by
      WHERE p.reservation_id = ?
      ORDER BY p.created_at DESC
    `;
    invoice.penalties = await query(penaltiesSql, [invoice.reservation_id]);

    // Query 9.6: Payments
    const paymentsSql = `
      SELECT payment_id, amount, method, transaction_ref, paid_at,
             CASE WHEN amount < 0 THEN 'refund' ELSE 'payment' END AS kind,
             CONCAT(st.first_name, ' ', st.last_name) AS processed_by
      FROM payments p
      JOIN staff st ON st.staff_id = p.processed_by
      WHERE p.reservation_id = ?
      ORDER BY p.paid_at ASC
    `;
    invoice.payments = await query(paymentsSql, [invoice.reservation_id]);

    const netPaid = invoice.payments.reduce((sum, p) => sum + Number(p.amount), 0);
    invoice.net_paid = netPaid;
    invoice.balance_due = Math.max(0, invoice.total_amount - netPaid);

    res.json({ success: true, data: invoice });
  } catch (err) {
    next(err);
  }
}

export async function getAllInvoices(req, res, next) {
  try {
    const { status, search } = req.query;

    let sql = `
      SELECT i.invoice_id,
             CONCAT('INV-', LPAD(i.invoice_id, 4, '0')) AS invoice_no,
             i.reservation_id,
             CONCAT('RES-', LPAD(i.reservation_id, 4, '0')) AS reservation_no,
             CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
             g.phone AS guest_phone,
             i.issue_date, i.subtotal, i.tax_amount, i.discount_amount, i.total_amount, i.status,
             COALESCE((SELECT SUM(amount) FROM payments p WHERE p.reservation_id = i.reservation_id), 0) AS net_paid
      FROM invoices i
      JOIN reservations res ON res.reservation_id = i.reservation_id
      JOIN guests g ON g.guest_id = res.guest_id
    `;

    const where = [];
    const params = [];

    if (status) {
      where.push('i.status = ?');
      params.push(status);
    }
    if (search) {
      where.push(`(
        CONCAT('INV-', LPAD(i.invoice_id, 4, '0')) LIKE ? OR
        CONCAT(g.first_name, ' ', g.last_name) LIKE ? OR
        g.phone LIKE ?
      )`);
      const term = `%${search}%`;
      params.push(term, term, term);
    }

    if (where.length > 0) {
      sql += ` WHERE ${where.join(' AND ')}`;
    }

    sql += ` ORDER BY i.issue_date DESC`;

    const invoices = await query(sql, params);
    const enriched = invoices.map(inv => ({
      ...inv,
      balance_due: Math.max(0, inv.total_amount - inv.net_paid)
    }));

    res.json({ success: true, data: enriched });
  } catch (err) {
    next(err);
  }
}

export async function applyDiscount(req, res, next) {
  try {
    const invoiceId = req.params.id;
    const { discount_amount } = req.body;

    if (discount_amount === undefined || Number(discount_amount) < 0) {
      return res.status(400).json({ success: false, error: 'Valid discount_amount is required' });
    }

    const discount = Number(discount_amount);

    // Query 8.5: Manager/Admin only discount application
    const invRows = await query('SELECT subtotal, tax_amount, reservation_id, status FROM invoices WHERE invoice_id = ?', [invoiceId]);
    if (!invRows || invRows.length === 0) {
      return res.status(404).json({ success: false, error: 'Invoice not found' });
    }

    const inv = invRows[0];
    if (inv.status === 'paid') {
      return res.status(400).json({ success: false, error: 'Cannot adjust discount on a paid invoice' });
    }

    if (discount > Number(inv.subtotal) + Number(inv.tax_amount)) {
      return res.status(400).json({ success: false, error: 'Discount cannot exceed subtotal + tax' });
    }

    const newTotal = ceilCurrency(Number(inv.subtotal) + Number(inv.tax_amount) - discount);

    await query(
      'UPDATE invoices SET discount_amount = ?, total_amount = ? WHERE invoice_id = ?',
      [discount, newTotal, invoiceId]
    );

    // Query 9.4: Recompute status
    await query(`
      UPDATE invoices i
      SET i.status = IF((SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.reservation_id = i.reservation_id) >= i.total_amount, 'paid', 'issued')
      WHERE i.invoice_id = ?
    `, [invoiceId]);

    res.json({ success: true, message: 'Discount applied', total_amount: newTotal });
  } catch (err) {
    next(err);
  }
}

export async function getPenaltiesByReservation(req, res, next) {
  try {
    const reservationId = req.params.reservationId;
    const rows = await query(
      `SELECT p.penalty_id, p.reservation_id, p.stay_id, p.penalty_type, p.amount, p.reason,
              p.is_waived, p.waived_at, p.waive_reason, p.created_at,
              CONCAT(cb.first_name, ' ', cb.last_name) AS created_by_name,
              CONCAT(wb.first_name, ' ', wb.last_name) AS waived_by_name
       FROM penalties p
       LEFT JOIN staff cb ON cb.staff_id = p.created_by
       LEFT JOIN staff wb ON wb.staff_id = p.waived_by
       WHERE p.reservation_id = ?
       ORDER BY p.created_at DESC`,
      [reservationId]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function createPenalty(req, res, next) {
  const conn = await getConnection();
  let inTransaction = false;
  try {
    const { reservation_id, stay_id = null, penalty_type = 'other', amount, reason } = req.body;
    const staffId = req.user?.staff_id || 1;

    if (!reservation_id || !amount || Number(amount) <= 0 || !reason || !String(reason).trim()) {
      return res.status(400).json({
        success: false,
        error: 'reservation_id, positive amount, and reason are required'
      });
    }

    const validTypes = ['late_checkout', 'damage', 'smoking', 'lost_key', 'other'];
    const normalizedType = validTypes.includes(penalty_type) ? penalty_type : 'other';

    await conn.beginTransaction();
    inTransaction = true;

    const [resRows] = await conn.query(
      'SELECT reservation_id FROM reservations WHERE reservation_id = ? FOR UPDATE',
      [reservation_id]
    );
    if (resRows.length === 0) {
      await conn.rollback();
      inTransaction = false;
      return res.status(404).json({ success: false, error: 'Reservation not found' });
    }

    const [ins] = await conn.query(
      `INSERT INTO penalties (reservation_id, stay_id, penalty_type, amount, reason, created_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [reservation_id, stay_id || null, normalizedType, Number(amount), String(reason).trim(), staffId]
    );
    const penaltyId = ins.insertId;

    // If an invoice already exists for this reservation, attach this penalty and recalculate totals
    const [invRows] = await conn.query(
      'SELECT invoice_id, status FROM invoices WHERE reservation_id = ? FOR UPDATE',
      [reservation_id]
    );
    if (invRows.length > 0) {
      const invoiceId = invRows[0].invoice_id;
      await conn.query(
        `INSERT INTO invoice_items (invoice_id, item_type, stay_id, order_id, penalty_id, description, quantity, unit_price)
         VALUES (?, 'penalty', NULL, NULL, ?, ?, 1, ?)`,
        [invoiceId, penaltyId, String(reason).trim(), Number(amount)]
      );
      await recalculateInvoiceTotals(conn, invoiceId, reservation_id);
    }

    await conn.commit();
    inTransaction = false;

    res.status(201).json({
      success: true,
      data: {
        penalty_id: penaltyId,
        reservation_id: Number(reservation_id),
        penalty_type: normalizedType,
        amount: Number(amount),
        reason: String(reason).trim()
      }
    });
  } catch (err) {
    if (inTransaction) await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

export async function waivePenalty(req, res, next) {
  const conn = await getConnection();
  let inTransaction = false;
  try {
    const penaltyId = req.params.id;
    const { waive_reason } = req.body;
    const staffId = req.user?.staff_id || 1;

    await conn.beginTransaction();
    inTransaction = true;

    const [rows] = await conn.query(
      'SELECT penalty_id, reservation_id, is_waived FROM penalties WHERE penalty_id = ? FOR UPDATE',
      [penaltyId]
    );
    if (rows.length === 0) {
      await conn.rollback();
      inTransaction = false;
      return res.status(404).json({ success: false, error: 'Penalty not found' });
    }
    if (rows[0].is_waived) {
      await conn.rollback();
      inTransaction = false;
      return res.status(400).json({ success: false, error: 'Penalty is already waived' });
    }

    await conn.query(
      `UPDATE penalties
       SET is_waived = 1, waived_by = ?, waived_at = UTC_TIMESTAMP(), waive_reason = ?
       WHERE penalty_id = ?`,
      [staffId, (waive_reason && String(waive_reason).trim()) || 'Waived by manager/admin', penaltyId]
    );

    const reservationId = rows[0].reservation_id;
    const [invRows] = await conn.query(
      'SELECT invoice_id, status FROM invoices WHERE reservation_id = ? FOR UPDATE',
      [reservationId]
    );
    if (invRows.length > 0 && invRows[0].status !== 'paid') {
      await conn.query('DELETE FROM invoice_items WHERE penalty_id = ?', [penaltyId]);
      await recalculateInvoiceTotals(conn, invRows[0].invoice_id, reservationId);
    }

    await conn.commit();
    inTransaction = false;

    res.json({ success: true, message: 'Penalty waived' });
  } catch (err) {
    if (inTransaction) await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}