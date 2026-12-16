import crypto from 'crypto';
import { query, getConnection } from '../config/db.js';
import { getLocalDateString, isValidCalendarDate, validateStayDates } from '../utils/dateTime.js';
import { calculateInvoiceAmounts } from '../utils/billing.js';
import { sendReservationConfirmationEmail } from '../services/emailService.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LOOKUP_WINDOW_MS = 15 * 60 * 1000;
const LOOKUP_MAX_ATTEMPTS = 10;
const lookupAttemptsByIp = new Map();

function generatePublicCode() {
  const bytes = crypto.randomBytes(8);
  let raw = '';
  for (let i = 0; i < 8; i += 1) {
    raw += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `HMS-${raw}`;
}

function checkLookupRateLimit(ip) {
  const now = Date.now();
  const key = ip || 'unknown';
  const entry = lookupAttemptsByIp.get(key);
  if (!entry || now - entry.windowStart > LOOKUP_WINDOW_MS) {
    lookupAttemptsByIp.set(key, { count: 1, windowStart: now });
    return true;
  }
  if (entry.count >= LOOKUP_MAX_ATTEMPTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

async function dispatchReservationEmail(reservationId) {
  const rows = await query(
    `SELECT res.reservation_id,
            COALESCE(res.public_code, CONCAT('RES-', LPAD(res.reservation_id, 4, '0'))) AS public_code,
            DATE_FORMAT(res.check_in_date, '%Y-%m-%d') AS check_in_date,
            DATE_FORMAT(res.check_out_date, '%Y-%m-%d') AS check_out_date,
            DATEDIFF(res.check_out_date, res.check_in_date) AS nights,
            CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
            g.email AS guest_email,
            GROUP_CONCAT(DISTINCT rt.name ORDER BY rt.name SEPARATOR ', ') AS room_types,
            COALESCE(SUM(rr.rate_per_night * DATEDIFF(res.check_out_date, res.check_in_date)), 0) AS subtotal
     FROM reservations res
     JOIN guests g ON g.guest_id = res.guest_id
     LEFT JOIN reservation_rooms rr ON rr.reservation_id = res.reservation_id
     LEFT JOIN rooms rm ON rm.room_id = rr.room_id
     LEFT JOIN room_types rt ON rt.room_type_id = rm.room_type_id
     WHERE res.reservation_id = ?
     GROUP BY res.reservation_id`,
    [reservationId]
  );
  if (!rows.length) return { status: 'not_sent', error: 'Reservation not found' };

  const row = rows[0];
  if (!row.guest_email) {
    await query(
      `UPDATE reservations
       SET confirmation_email_status = 'not_sent', confirmation_email_error = 'No guest email on file'
       WHERE reservation_id = ?`,
      [reservationId]
    );
    return { status: 'not_sent', error: 'No guest email on file' };
  }

  const taxRate = Number.parseFloat(process.env.TAX_RATE || '0.10');
  const { totalAmount } = calculateInvoiceAmounts({
    subtotal: row.subtotal || 0,
    taxRate,
    discountAmount: 0,
  });

  try {
    const mailRes = await sendReservationConfirmationEmail({
      to: row.guest_email,
      guestName: row.guest_name,
      publicCode: row.public_code,
      checkInDate: row.check_in_date,
      checkOutDate: row.check_out_date,
      roomTypes: row.room_types || 'Standard Room',
      totalAmount,
    });
    const status = mailRes?.sent ? 'sent' : 'not_sent';
    const errMsg = mailRes?.fallbackLogged ? 'SMTP not configured (logged to server)' : null;
    await query(
      `UPDATE reservations
       SET confirmation_email_status = ?,
           confirmation_email_sent_at = ${mailRes?.sent ? 'UTC_TIMESTAMP()' : 'NULL'},
           confirmation_email_error = ?
       WHERE reservation_id = ?`,
      [status, errMsg, reservationId]
    );
    return { status, error: errMsg, fallbackLogged: Boolean(mailRes?.fallbackLogged) };
  } catch (err) {
    const msg = String(err?.message || 'Email delivery failed').slice(0, 250);
    await query(
      `UPDATE reservations
       SET confirmation_email_status = 'failed', confirmation_email_error = ?
       WHERE reservation_id = ?`,
      [msg, reservationId]
    );
    return { status: 'failed', error: msg };
  }
}

export async function checkAvailability(req, res, next) {
  try {
    const { checkIn, checkOut, roomTypeId } = req.query;

    const dateError = validateStayDates(checkIn, checkOut);
    if (dateError) {
      return res.status(400).json({ success: false, error: dateError });
    }

    // Query 4.1 & 4.2: Free rooms by type for a date range
    let sql = `
      SELECT r.room_id, r.room_number, r.floor, rt.room_type_id, rt.name AS room_type, rt.base_price,
             rt.max_adults, rt.max_children, rt.bed_type
      FROM rooms r
      JOIN room_types rt ON rt.room_type_id = r.room_type_id
      WHERE r.status <> 'maintenance'
        AND (r.floor IS NULL OR r.floor <> 5)
        AND NOT EXISTS (
          SELECT 1 FROM reservation_rooms rr
          JOIN reservations x ON x.reservation_id = rr.reservation_id
          WHERE rr.room_id = r.room_id
            AND x.status IN ('pending', 'confirmed', 'checked_in')
            AND x.check_in_date < ? AND x.check_out_date > ?
        )
    `;

    const params = [checkOut, checkIn];
    if (roomTypeId) {
      sql += ' AND r.room_type_id = ?';
      params.push(roomTypeId);
    }

    sql += ' ORDER BY r.floor, r.room_number';

    const freeRooms = await query(sql, params);

    // Group by room type for summary
    const typeSummary = {};
    freeRooms.forEach(r => {
      if (!typeSummary[r.room_type_id]) {
        typeSummary[r.room_type_id] = {
          room_type_id: r.room_type_id,
          name: r.room_type,
          base_price: r.base_price,
          max_adults: r.max_adults,
          max_children: r.max_children,
          available_count: 0,
          rooms: []
        };
      }
      typeSummary[r.room_type_id].available_count++;
      typeSummary[r.room_type_id].rooms.push({
        room_id: r.room_id,
        room_number: r.room_number,
        floor: r.floor
      });
    });

    res.json({
      success: true,
      data: {
        today: getLocalDateString(0),
        total_available: freeRooms.length,
        types: Object.values(typeSummary),
        rooms: freeRooms
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function getAllReservations(req, res, next) {
  try {
    const { status, guest_id, search, from_date, to_date } = req.query;

    let sql = `
      SELECT res.reservation_id,
             COALESCE(res.public_code, CONCAT('RES-', LPAD(res.reservation_id, 4, '0'))) AS code,
             res.public_code,
             res.confirmation_email_status, res.confirmation_email_sent_at, res.confirmation_email_error,
             res.guest_id, CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
             g.phone AS guest_phone, g.email AS guest_email,
             (g.id_type IS NOT NULL AND g.id_number IS NOT NULL) AS id_complete,
             res.source, res.check_in_date, res.check_out_date,
             DATEDIFF(res.check_out_date, res.check_in_date) AS nights,
             res.adults, res.children, res.status, res.special_requests,
             res.cancel_reason, res.created_at,
             COUNT(rr.room_id) AS total_rooms,
             GROUP_CONCAT(rm.room_number ORDER BY rm.room_number SEPARATOR ', ') AS room_numbers,
             SUM(CASE WHEN rm.status = 'maintenance' THEN 1 ELSE 0 END) AS maintenance_rooms_count,
             SUM(CASE WHEN rm.status = 'available' THEN 1 ELSE 0 END) AS ready_rooms_count,
             COALESCE(SUM(rr.rate_per_night * DATEDIFF(res.check_out_date, res.check_in_date)), 0) AS estimated_room_total,
             COALESCE((SELECT SUM(amount) FROM payments p WHERE p.reservation_id = res.reservation_id), 0) AS total_paid,
             inv.invoice_id, inv.total_amount AS invoice_total, inv.status AS invoice_status
      FROM reservations res
      JOIN guests g ON g.guest_id = res.guest_id
      LEFT JOIN reservation_rooms rr ON rr.reservation_id = res.reservation_id
      LEFT JOIN rooms rm ON rm.room_id = rr.room_id
      LEFT JOIN invoices inv ON inv.reservation_id = res.reservation_id
    `;

    const whereClauses = [];
    const params = [];

    if (status) {
      whereClauses.push('res.status = ?');
      params.push(status);
    }
    if (guest_id) {
      whereClauses.push('res.guest_id = ?');
      params.push(guest_id);
    }
    if (from_date && to_date) {
      whereClauses.push('res.check_in_date <= ? AND res.check_out_date >= ?');
      params.push(to_date, from_date);
    }
    if (search) {
      whereClauses.push(`(
        CONCAT(g.first_name, ' ', g.last_name) LIKE ? OR
        g.phone LIKE ? OR
        res.public_code LIKE ? OR
        CONCAT('RES-', LPAD(res.reservation_id, 4, '0')) LIKE ?
      )`);
      const term = `%${search}%`;
      params.push(term, term, term, term);
    }

    if (whereClauses.length > 0) {
      sql += ` WHERE ${whereClauses.join(' AND ')}`;
    }

    sql += ` GROUP BY res.reservation_id ORDER BY res.reservation_id DESC`;

    const reservations = await query(sql, params);
    res.json({ success: true, data: reservations });
  } catch (err) {
    next(err);
  }
}

export async function getReservationById(req, res, next) {
  try {
    const reservationId = req.params.id;

    // Header (Query 4.8)
    const headerSql = `
      SELECT res.reservation_id,
             COALESCE(res.public_code, CONCAT('RES-', LPAD(res.reservation_id, 4, '0'))) AS code,
             res.public_code,
             res.confirmation_email_status, res.confirmation_email_sent_at, res.confirmation_email_error,
             res.status, res.source, res.created_at,
             res.check_in_date, res.check_out_date,
             DATEDIFF(res.check_out_date, res.check_in_date) AS nights,
             res.adults, res.children, res.special_requests, res.cancel_reason,
             g.guest_id, CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
             g.first_name, g.last_name, g.phone, g.email, g.id_type, g.id_number,
             (g.id_type IS NOT NULL AND g.id_number IS NOT NULL) AS id_complete,
             CONCAT(st.first_name, ' ', st.last_name) AS created_by_name
      FROM reservations res
      JOIN guests g ON g.guest_id = res.guest_id
      LEFT JOIN staff st ON st.staff_id = res.created_by
      WHERE res.reservation_id = ?
    `;
    const headers = await query(headerSql, [reservationId]);
    if (!headers || headers.length === 0) {
      return res.status(404).json({ success: false, error: 'Reservation not found' });
    }

    const header = headers[0];

    // Rooms (Query 4.8)
    const roomsSql = `
      SELECT rr.reservation_room_id, rm.room_id, rm.room_number, rm.floor, rm.status AS room_status,
             rt.name AS room_type, rr.rate_per_night,
             rr.rate_per_night * DATEDIFF(?, ?) AS expected_cost,
             s.stay_id, s.actual_check_in, s.actual_check_out
      FROM reservation_rooms rr
      JOIN rooms rm ON rm.room_id = rr.room_id
      JOIN room_types rt ON rt.room_type_id = rm.room_type_id
      LEFT JOIN stays s ON s.reservation_room_id = rr.reservation_room_id
      WHERE rr.reservation_id = ?
    `;
    const rooms = await query(roomsSql, [header.check_out_date, header.check_in_date, reservationId]);

    // Payments (Query 9.6)
    const paymentsSql = `
      SELECT p.payment_id, p.amount, p.method, p.transaction_ref, p.paid_at,
             CASE WHEN p.amount < 0 THEN 'refund' ELSE 'payment' END AS kind,
             CONCAT(st.first_name, ' ', st.last_name) AS processed_by
      FROM payments p
      JOIN staff st ON st.staff_id = p.processed_by
      WHERE p.reservation_id = ?
      ORDER BY p.paid_at ASC
    `;
    const payments = await query(paymentsSql, [reservationId]);

    // Invoice (Query 8.3 & 8.4)
    const invSql = `
      SELECT invoice_id, CONCAT('INV-', LPAD(invoice_id, 4, '0')) AS invoice_no,
             issue_date, subtotal, tax_amount, discount_amount, total_amount, status
      FROM invoices WHERE reservation_id = ?
    `;
    const invoices = await query(invSql, [reservationId]);
    let invoice = null;
    if (invoices.length > 0) {
      invoice = invoices[0];
      const itemsSql = `
        SELECT item_id, item_type, description, quantity, unit_price, (quantity * unit_price) AS line_total
        FROM invoice_items WHERE invoice_id = ? ORDER BY item_type DESC, item_id
      `;
      invoice.items = await query(itemsSql, [invoice.invoice_id]);
    }

    // Penalties
    const penaltiesSql = `
      SELECT p.penalty_id, p.stay_id, p.penalty_type, p.amount, p.reason,
             p.is_waived, p.waived_at, p.waive_reason, p.created_at
      FROM penalties p
      WHERE p.reservation_id = ?
      ORDER BY p.created_at DESC
    `;
    const penalties = await query(penaltiesSql, [reservationId]);

    // Total net paid
    const netPaid = payments.reduce((sum, p) => sum + Number(p.amount), 0);

    res.json({
      success: true,
      data: {
        ...header,
        rooms,
        payments,
        penalties,
        invoice,
        net_paid: netPaid,
        balance_due: invoice ? Math.max(0, invoice.total_amount - netPaid) : null
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function createReservation(req, res, next) {
  const conn = await getConnection();
  let inTransaction = false;

  try {
    const {
      guest_id,
      room_ids, // array of room IDs
      check_in_date,
      check_out_date,
      adults,
      children = 0,
      source = 'walk_in',
      special_requests,
      deposit_amount,
      payment_method = 'cash',
      transaction_ref
    } = req.body;

    const staffId = req.user?.staff_id || null;

    if (!guest_id || !room_ids || !Array.isArray(room_ids) || room_ids.length === 0 || !check_in_date || !check_out_date || !adults) {
      return res.status(400).json({ success: false, error: 'Missing required reservation fields' });
    }

    const dateError = validateStayDates(check_in_date, check_out_date);
    if (dateError) {
      return res.status(400).json({ success: false, error: dateError });
    }

    const uniqueRoomIds = [...new Set(room_ids)];

    await conn.beginTransaction();
    inTransaction = true;

    // Verify guest exists and has mandatory ID recorded (ID card required; passport optional)
    const [guestRows] = await conn.query(
      'SELECT guest_id, id_type, id_number FROM guests WHERE guest_id = ?',
      [guest_id]
    );
    if (!guestRows || guestRows.length === 0) {
      await conn.rollback();
      inTransaction = false;
      return res.status(404).json({ success: false, error: 'Guest not found' });
    }
    if (!guestRows[0].id_type || !guestRows[0].id_number) {
      await conn.rollback();
      inTransaction = false;
      return res.status(400).json({
        success: false,
        error: 'Guest ID card (or Passport/License) number is required before creating a reservation'
      });
    }

    // Query 4.4 / 4.5: Lock rooms, verify active status, and check conflicts inside transaction
    for (const roomId of uniqueRoomIds) {
      const [roomRows] = await conn.query(
        'SELECT room_id, room_number, floor, status FROM rooms WHERE room_id = ? FOR UPDATE',
        [roomId]
      );

      if (!roomRows || roomRows.length === 0) {
        await conn.rollback();
        return res.status(404).json({
          success: false,
          error: `Room ${roomId} does not exist.`
        });
      }

      if (Number(roomRows[0].floor) === 5) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          error: `Room ${roomRows[0].room_number} is on Floor 5, which is excluded from bookings.`
        });
      }

      if (roomRows[0].status === 'maintenance') {
        await conn.rollback();
        return res.status(409).json({
          success: false,
          error: `Room ${roomRows[0].room_number} is currently under maintenance.`
        });
      }

      const [conflict] = await conn.query(`
        SELECT COUNT(*) AS conflicts
        FROM reservation_rooms rr
        JOIN reservations x ON x.reservation_id = rr.reservation_id
        WHERE rr.room_id = ?
          AND x.status IN ('pending', 'confirmed', 'checked_in')
          AND x.check_in_date < ? AND x.check_out_date > ?
      `, [roomId, check_out_date, check_in_date]);

      if (conflict[0]?.conflicts > 0) {
        await conn.rollback();
        return res.status(409).json({
          success: false,
          error: `Room ${roomRows[0].room_number} has a scheduling conflict for the requested dates.`
        });
      }
    }

    // Capacity verification (Query 4.3)
    const placeholders = uniqueRoomIds.map(() => '?').join(',');
    const [capRows] = await conn.query(`
      SELECT SUM(rt.max_adults) AS cap_adults, SUM(rt.max_children) AS cap_children
      FROM rooms r
      JOIN room_types rt ON rt.room_type_id = r.room_type_id
      WHERE r.room_id IN (${placeholders})
    `, uniqueRoomIds);

    if (Number(capRows[0]?.cap_adults || 0) < Number(adults)) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        error: `Selected rooms maximum capacity (${capRows[0]?.cap_adults || 0} adults) is less than required party (${adults} adults)`
      });
    }

    // Validate deposit against estimated stay total + tax (prevent absurd deposits like 5,000,000)
    if (deposit_amount !== undefined && deposit_amount !== null && String(deposit_amount).trim() !== '') {
      const depVal = Number(deposit_amount);
      if (Number.isNaN(depVal) || depVal < 0) {
        await conn.rollback();
        inTransaction = false;
        return res.status(400).json({ success: false, error: 'Deposit amount must be a non-negative number' });
      }
      if (depVal > 0) {
        const [rateRows] = await conn.query(
          `SELECT COALESCE(SUM(rt.base_price), 0) AS nightly_sum
           FROM rooms r
           JOIN room_types rt ON rt.room_type_id = r.room_type_id
           WHERE r.room_id IN (${placeholders})`,
          uniqueRoomIds
        );
        const [iy, im, id] = check_in_date.split('-').map(Number);
        const [oy, om, od] = check_out_date.split('-').map(Number);
        const nights = Math.max(1, Math.round((Date.UTC(oy, om - 1, od) - Date.UTC(iy, im - 1, id)) / 86400000));
        const taxRate = Number.parseFloat(process.env.TAX_RATE || '0.10');
        const { totalAmount: maxAllowedDeposit } = calculateInvoiceAmounts({
          subtotal: Number(rateRows[0]?.nightly_sum || 0) * nights,
          taxRate,
          discountAmount: 0,
        });

        if (depVal > maxAllowedDeposit) {
          await conn.rollback();
          inTransaction = false;
          return res.status(400).json({
            success: false,
            error: `Deposit amount (PKR ${depVal.toLocaleString()}) cannot exceed the estimated stay total with tax (PKR ${maxAllowedDeposit.toLocaleString()})`
          });
        }
      }
    }

    // Insert Reservation (pending, or confirmed if deposit provided)
    const initialStatus = (deposit_amount && deposit_amount > 0) ? 'confirmed' : (source === 'walk_in' ? 'confirmed' : 'pending');
    const publicCode = generatePublicCode();

    const [resResult] = await conn.query(`
      INSERT INTO reservations (public_code, guest_id, created_by, source, check_in_date, check_out_date, adults, children, status, special_requests)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [publicCode, guest_id, staffId, source, check_in_date, check_out_date, adults, children, initialStatus, special_requests || null]);

    const resId = resResult.insertId;

    // Price snapshot into reservation_rooms (rate_per_night)
    for (const roomId of uniqueRoomIds) {
      await conn.query(`
        INSERT INTO reservation_rooms (reservation_id, room_id, rate_per_night)
        SELECT ?, r.room_id, rt.base_price
        FROM rooms r
        JOIN room_types rt ON rt.room_type_id = r.room_type_id
        WHERE r.room_id = ?
      `, [resId, roomId]);
    }

    // Handle deposit if provided (Query 9.1)
    if (deposit_amount && Number(deposit_amount) > 0) {
      await conn.query(`
        INSERT INTO payments (reservation_id, amount, method, transaction_ref, processed_by)
        VALUES (?, ?, ?, ?, ?)
      `, [resId, deposit_amount, payment_method, transaction_ref || null, staffId || 1]);
    }

    await conn.commit();
    inTransaction = false;

    // Non-blocking confirmation email: booking is already saved even if mail fails
    const emailResult = await dispatchReservationEmail(resId);

    res.status(201).json({
      success: true,
      data: {
        reservation_id: resId,
        code: publicCode,
        public_code: publicCode,
        status: initialStatus,
        email_status: emailResult.status,
        email_error: emailResult.error || null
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

export async function confirmReservation(req, res, next) {
  try {
    const resId = req.params.id;
    // Query 4.7: Confirm reservation
    await query("UPDATE reservations SET status = 'confirmed' WHERE reservation_id = ? AND status = 'pending'", [resId]);
    res.json({ success: true, message: 'Reservation confirmed' });
  } catch (err) {
    next(err);
  }
}

export async function cancelReservation(req, res, next) {
  try {
    const resId = req.params.id;
    const { cancel_reason } = req.body;

    // Query 4.12: Cancel (never DELETE)
    const result = await query(
      "UPDATE reservations SET status = 'cancelled', cancel_reason = ? WHERE reservation_id = ? AND status IN ('pending', 'confirmed')",
      [cancel_reason || 'Guest requested cancellation', resId]
    );

    if (result.affectedRows === 0) {
      return res.status(400).json({ success: false, error: 'Cannot cancel reservation in current status' });
    }

    res.json({ success: true, message: 'Reservation cancelled successfully' });
  } catch (err) {
    next(err);
  }
}

export async function resendReservationEmail(req, res, next) {
  try {
    const resId = req.params.id;
    const result = await dispatchReservationEmail(resId);
    res.json({
      success: true,
      data: result,
      message:
        result.status === 'sent'
          ? 'Confirmation email sent successfully.'
          : result.fallbackLogged
          ? 'SMTP not configured; confirmation email logged on server.'
          : `Could not send email: ${result.error || 'Unknown error'}`
    });
  } catch (err) {
    next(err);
  }
}

export async function publicLookupReservation(req, res, next) {
  try {
    const clientIp = req.ip || req.headers['x-forwarded-for'] || 'unknown';
    if (!checkLookupRateLimit(String(clientIp))) {
      return res.status(429).json({
        success: false,
        error: 'Too many lookup attempts. Please wait 15 minutes and try again.'
      });
    }

    const rawCode = String(req.body?.code || '').trim().toUpperCase();
    const rawVerification = String(req.body?.verification || '').trim();
    if (!rawCode || !rawVerification) {
      return res.status(400).json({
        success: false,
        error: 'Both Reservation ID and verification detail (email, phone, or last name) are required.'
      });
    }

    const rows = await query(
      `SELECT res.reservation_id,
              res.public_code,
              res.status,
              DATE_FORMAT(res.check_in_date, '%Y-%m-%d') AS check_in_date,
              DATE_FORMAT(res.check_out_date, '%Y-%m-%d') AS check_out_date,
              DATEDIFF(res.check_out_date, res.check_in_date) AS nights,
              res.adults,
              res.children,
              g.email AS guest_email,
              g.phone AS guest_phone,
              g.last_name AS guest_last_name,
              GROUP_CONCAT(DISTINCT rt.name ORDER BY rt.name SEPARATOR ', ') AS room_types,
              COALESCE(SUM(rr.rate_per_night * DATEDIFF(res.check_out_date, res.check_in_date)), 0) AS subtotal
       FROM reservations res
       JOIN guests g ON g.guest_id = res.guest_id
       LEFT JOIN reservation_rooms rr ON rr.reservation_id = res.reservation_id
       LEFT JOIN rooms rm ON rm.room_id = rr.room_id
       LEFT JOIN room_types rt ON rt.room_type_id = rm.room_type_id
       WHERE UPPER(res.public_code) = ?
       GROUP BY res.reservation_id
       LIMIT 1`,
      [rawCode]
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        error: 'No matching reservation found. Please check your Reservation ID and verification detail.'
      });
    }

    const row = rows[0];
    const verLower = rawVerification.toLowerCase();
    const verDigits = rawVerification.replace(/\D/g, '');
    const phoneDigits = String(row.guest_phone || '').replace(/\D/g, '');

    const matchesEmail = Boolean(row.guest_email) && String(row.guest_email).trim().toLowerCase() === verLower;
    const matchesLastName = Boolean(row.guest_last_name) && String(row.guest_last_name).trim().toLowerCase() === verLower;
    const matchesPhone = Boolean(verDigits) && Boolean(phoneDigits) && phoneDigits === verDigits;

    if (!matchesEmail && !matchesLastName && !matchesPhone) {
      return res.status(404).json({
        success: false,
        error: 'No matching reservation found. Please check your Reservation ID and verification detail.'
      });
    }

    const taxRate = Number.parseFloat(process.env.TAX_RATE || '0.10');
    const { totalAmount } = calculateInvoiceAmounts({
      subtotal: row.subtotal || 0,
      taxRate,
      discountAmount: 0,
    });

    // Return ONLY safe, limited information (no ID number, phone, email, or payment details)
    res.json({
      success: true,
      data: {
        public_code: row.public_code,
        status: row.status,
        check_in_date: row.check_in_date,
        check_out_date: row.check_out_date,
        nights: row.nights,
        room_types: row.room_types || 'Standard Room',
        adults: row.adults,
        children: row.children,
        estimated_total: totalAmount
      }
    });
  } catch (err) {
    next(err);
  }
}