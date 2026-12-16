import crypto from 'crypto';
import { query, getConnection } from '../config/db.js';
import { getLocalDateString, validateStayDates } from '../utils/dateTime.js';
import { calculateInvoiceAmounts } from '../utils/billing.js';
import {
  validateAlphaOnly,
  validateEmail,
  validatePhone,
  validateCountryPhone,
} from '../utils/validators.js';
import { sendReservationConfirmationEmail } from '../services/emailService.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const RATE_WINDOW_MS = 15 * 60 * 1000;
const rateBuckets = new Map();

function checkRateLimit(key, limit) {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now - entry.windowStart > RATE_WINDOW_MS) {
    rateBuckets.set(key, { count: 1, windowStart: now });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= limit) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.windowStart + RATE_WINDOW_MS - now) / 1000)),
    };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function generatePublicCode() {
  const bytes = crypto.randomBytes(8);
  let raw = '';
  for (let i = 0; i < 8; i += 1) {
    raw += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `HMS-${raw}`;
}

export async function getPublicRoomTypes(req, res, next) {
  try {
    const rows = await query(`
      SELECT rt.room_type_id, rt.name, rt.description, rt.base_price,
             rt.max_adults, rt.max_children, rt.bed_type,
             GROUP_CONCAT(DISTINCT a.name ORDER BY a.name SEPARATOR '||') AS amenities_list,
             COUNT(DISTINCT CASE WHEN (r.floor IS NULL OR r.floor <> 5) THEN r.room_id END) AS total_count,
             COUNT(DISTINCT CASE WHEN r.status = 'available' AND (r.floor IS NULL OR r.floor <> 5) THEN r.room_id END) AS available_count
      FROM room_types rt
      LEFT JOIN rooms r ON r.room_type_id = rt.room_type_id
      LEFT JOIN room_type_amenities rta ON rta.room_type_id = rt.room_type_id
      LEFT JOIN amenities a ON a.amenity_id = rta.amenity_id
      GROUP BY rt.room_type_id, rt.name, rt.description, rt.base_price, rt.max_adults, rt.max_children, rt.bed_type
      ORDER BY rt.base_price ASC
    `);

    const data = rows.map((rt) => ({
      room_type_id: rt.room_type_id,
      name: rt.name,
      description: rt.description,
      base_price: Number(rt.base_price),
      max_adults: Number(rt.max_adults),
      max_children: Number(rt.max_children),
      bed_type: rt.bed_type,
      totalCount: Number(rt.total_count || 0),
      availableCount: Number(rt.available_count || 0),
      amenities: rt.amenities_list ? String(rt.amenities_list).split('||').filter(Boolean) : [],
    }));

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function checkPublicAvailability(req, res, next) {
  try {
    const { checkIn, checkOut, roomTypeId } = req.query;
    const dateError = validateStayDates(checkIn, checkOut);
    if (dateError) {
      return res.status(400).json({ success: false, available: false, availableCount: 0, error: dateError });
    }

    const params = [checkOut, checkIn];
    let sql = `
      SELECT r.room_id, r.room_number
      FROM rooms r
      WHERE r.status <> 'maintenance'
        AND (r.floor IS NULL OR r.floor <> 5)
        AND NOT EXISTS (
          SELECT 1 FROM reservation_rooms rr
          JOIN reservations res ON res.reservation_id = rr.reservation_id
          WHERE rr.room_id = r.room_id
            AND res.status IN ('pending', 'confirmed', 'checked_in')
            AND res.check_in_date < ? AND res.check_out_date > ?
        )
    `;
    if (roomTypeId) {
      sql += ' AND r.room_type_id = ?';
      params.push(Number(roomTypeId));
    }

    const freeRooms = await query(sql, params);
    res.json({
      success: true,
      available: freeRooms.length > 0,
      availableCount: freeRooms.length,
    });
  } catch (err) {
    next(err);
  }
}

export async function createPublicReservation(req, res, next) {
  const clientIp = String(req.ip || req.headers['x-forwarded-for'] || 'unknown');
  const rl = checkRateLimit(`pub-book:${clientIp}`, 10);
  if (!rl.allowed) {
    return res.status(429).json({
      success: false,
      error: `Too many reservation requests. Please try again in ${rl.retryAfterSec}s.`,
    });
  }

  const conn = await getConnection();
  let inTx = false;
  try {
    const {
      roomTypeId,
      checkInDate,
      checkOutDate,
      adults = 1,
      children = 0,
      firstName,
      lastName,
      email,
      phoneCountryCode,
      phone,
      gender,
      nationality,
      idType = 'CNIC',
      idNumber,
      specialRequests,
      paymentOption = 'online_card',
      cardDetails,
    } = req.body || {};

    const dateError = validateStayDates(checkInDate, checkOutDate);
    if (dateError) {
      return res.status(400).json({ success: false, error: dateError });
    }

    const fnErr = validateAlphaOnly(firstName, { required: true, minLength: 2, maxLength: 50 });
    if (fnErr) return res.status(400).json({ success: false, error: fnErr });

    const lnErr = validateAlphaOnly(lastName, { required: true, minLength: 2, maxLength: 50 });
    if (lnErr) return res.status(400).json({ success: false, error: lnErr });

    if (nationality && String(nationality).trim() !== '') {
      const natErr = validateAlphaOnly(nationality, { required: false, minLength: 2, maxLength: 50 });
      if (natErr) return res.status(400).json({ success: false, error: natErr });
    }

    // Accept either countryCode + digits OR raw digits (strip leading + if passed from E.164)
    const rawPhoneDigits = String(phone || '').replace(/\D/g, '');
    if (phoneCountryCode) {
      const phoneErr = validateCountryPhone(phoneCountryCode, rawPhoneDigits, { required: true });
      if (phoneErr) return res.status(400).json({ success: false, error: phoneErr });
    } else {
      const phoneErr = validatePhone(rawPhoneDigits, { required: true });
      if (phoneErr) return res.status(400).json({ success: false, error: phoneErr });
    }

    if (email && String(email).trim() !== '') {
      const emailErr = validateEmail(email, { required: false });
      if (emailErr) return res.status(400).json({ success: false, error: emailErr });
    }

    const ALLOWED_ID_TYPES = new Set(['CNIC', 'Passport', 'License']);
    const cleanIdType = String(idType || 'CNIC').trim();
    if (!ALLOWED_ID_TYPES.has(cleanIdType)) {
      return res.status(400).json({
        success: false,
        error: 'ID type must be CNIC, Passport, or License.',
      });
    }
    const rawIdNumber = String(idNumber || '').trim();
    const cleanIdNumber = cleanIdType === 'CNIC' ? rawIdNumber.replace(/-/g, '') : rawIdNumber;
    if (!cleanIdNumber) {
      return res.status(400).json({
        success: false,
        error: `A valid ${cleanIdType} number is required to complete your reservation.`,
      });
    }
    if (cleanIdType === 'CNIC' && !/^\d{13}$/.test(cleanIdNumber)) {
      return res.status(400).json({
        success: false,
        error: 'CNIC must be exactly 13 digits.',
      });
    }
    if (cleanIdType === 'Passport' && !/^\d{6,12}$/.test(cleanIdNumber)) {
      return res.status(400).json({
        success: false,
        error: 'Passport number must be 6 to 12 digits (numbers only).',
      });
    }
    if (cleanIdType === 'License' && !/^[A-Za-z0-9-]{6,20}$/.test(cleanIdNumber)) {
      return res.status(400).json({
        success: false,
        error: 'Driving License number must be 6 to 20 valid characters.',
      });
    }

    const parsedTypeId = Number(roomTypeId);
    if (!parsedTypeId || parsedTypeId <= 0) {
      return res.status(400).json({ success: false, error: 'A valid room type selection is required.' });
    }

    const cleanAdults = parseInt(String(adults), 10);
    const cleanChildren = parseInt(String(children), 10);
    if (Number.isNaN(cleanAdults) || cleanAdults < 1 || Number.isNaN(cleanChildren) || cleanChildren < 0) {
      return res.status(400).json({ success: false, error: 'Invalid adult or child guest count.' });
    }

    const [iy, im, id] = checkInDate.split('-').map(Number);
    const [oy, om, od] = checkOutDate.split('-').map(Number);
    const totalNights = Math.max(1, Math.round((Date.UTC(oy, om - 1, od) - Date.UTC(iy, im - 1, id)) / 86400000));

    await conn.beginTransaction();
    inTx = true;

    const [availableRooms] = await conn.query(
      `SELECT r.room_id, r.room_number, rt.base_price, rt.name AS type_name, rt.max_adults, rt.max_children
       FROM rooms r
       JOIN room_types rt ON rt.room_type_id = r.room_type_id
       WHERE r.room_type_id = ?
         AND r.status <> 'maintenance'
         AND (r.floor IS NULL OR r.floor <> 5)
         AND NOT EXISTS (
           SELECT 1 FROM reservation_rooms rr
           JOIN reservations res ON res.reservation_id = rr.reservation_id
           WHERE rr.room_id = r.room_id
             AND res.status IN ('pending', 'confirmed', 'checked_in')
             AND res.check_in_date < ? AND res.check_out_date > ?
         )
       LIMIT 1
       FOR UPDATE`,
      [parsedTypeId, checkOutDate, checkInDate]
    );

    if (!availableRooms.length) {
      await conn.rollback();
      inTx = false;
      return res.status(409).json({
        success: false,
        error: 'No rooms of this type are available for the selected dates.',
      });
    }

    const selectedRoom = availableRooms[0];
    const maxAdults = Number(selectedRoom.max_adults || 1);
    const maxChildren = Number(selectedRoom.max_children || 0);
    if (cleanAdults > maxAdults || cleanChildren > maxChildren) {
      await conn.rollback();
      inTx = false;
      return res.status(400).json({
        success: false,
        error: `${selectedRoom.type_name} allows a maximum of ${maxAdults} adult(s) and ${maxChildren} child(ren).`,
      });
    }
    const ratePerNight = Number(selectedRoom.base_price);
    const taxRate = Number.parseFloat(process.env.TAX_RATE || '0.10');
    const { totalAmount: estimatedTotal } = calculateInvoiceAmounts({
      subtotal: ratePerNight * totalNights,
      taxRate,
      discountAmount: 0,
    });

    // Find or create guest (match exact phone, normalized last-10-digits, email, or ID)
    const cleanEmail = email ? String(email).trim().toLowerCase() : null;
    const tail10 = rawPhoneDigits.length >= 10 ? rawPhoneDigits.slice(-10) : rawPhoneDigits;
    const [existingGuests] = await conn.query(
      `SELECT guest_id, email, nationality, id_type, id_number
       FROM guests
       WHERE phone = ?
          OR (? <> '' AND RIGHT(REPLACE(REPLACE(phone, '-', ''), ' ', ''), 10) = ?)
          OR (? IS NOT NULL AND LOWER(TRIM(email)) = ?)
          OR (id_type = ? AND UPPER(REPLACE(REPLACE(id_number, '-', ''), ' ', '')) = UPPER(?))
       ORDER BY guest_id ASC
       LIMIT 1 FOR UPDATE`,
      [rawPhoneDigits, tail10, tail10, cleanEmail, cleanEmail, cleanIdType, cleanIdNumber]
    );

    let guestId;
    if (existingGuests.length > 0) {
      guestId = existingGuests[0].guest_id;
      const updates = [];
      const uParams = [];
      if (cleanEmail && !existingGuests[0].email) {
        updates.push('email = ?');
        uParams.push(cleanEmail);
      }
      if (nationality && !existingGuests[0].nationality) {
        updates.push('nationality = ?');
        uParams.push(nationality);
      }
      if (!existingGuests[0].id_number) {
        updates.push('id_type = ?', 'id_number = ?');
        uParams.push(cleanIdType, cleanIdNumber);
      }
      if (updates.length > 0) {
        uParams.push(guestId);
        await conn.query(`UPDATE guests SET ${updates.join(', ')} WHERE guest_id = ?`, uParams);
      }
    } else {
      const [gIns] = await conn.query(
        `INSERT INTO guests (first_name, last_name, email, phone_country_code, phone, gender, nationality, id_type, id_number)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(firstName),
          String(lastName),
          cleanEmail,
          phoneCountryCode ? String(phoneCountryCode).trim() : null,
          rawPhoneDigits,
          ['M', 'F', 'Other'].includes(gender) ? gender : null,
          nationality || null,
          cleanIdType,
          cleanIdNumber,
        ]
      );
      guestId = gIns.insertId;
    }

    const publicCode = generatePublicCode();
    const isPaidOnline = paymentOption === 'online_card';
    // All guest portal bookings start as 'pending' for front-desk review & confirmation
    const initialStatus = 'pending';

    const [resIns] = await conn.query(
      `INSERT INTO reservations (public_code, guest_id, created_by, source, check_in_date, check_out_date, adults, children, status, special_requests)
       VALUES (?, ?, NULL, 'online', ?, ?, ?, ?, ?, ?)`,
      [
        publicCode,
        guestId,
        checkInDate,
        checkOutDate,
        cleanAdults,
        cleanChildren,
        initialStatus,
        specialRequests ? String(specialRequests).trim().slice(0, 500) : null,
      ]
    );
    const reservationId = resIns.insertId;

    await conn.query(
      `INSERT INTO reservation_rooms (reservation_id, room_id, rate_per_night)
       VALUES (?, ?, ?)`,
      [reservationId, selectedRoom.room_id, ratePerNight]
    );

    if (isPaidOnline) {
      const last4 = String(cardDetails?.cardNumberLast4 || '4242').slice(-4);
      const [staffRows] = await conn.query('SELECT staff_id FROM staff WHERE is_active = 1 ORDER BY staff_id ASC LIMIT 1');
      const systemStaffId = staffRows[0]?.staff_id || 1;
      await conn.query(
        `INSERT INTO payments (reservation_id, amount, method, transaction_ref, processed_by)
         VALUES (?, ?, 'online', ?, ?)`,
        [reservationId, estimatedTotal, `SIM-ONL-${Date.now()}-${last4}`, systemStaffId]
      );
    }

    await conn.commit();
    inTx = false;

    // Non-blocking confirmation email
    if (cleanEmail) {
      try {
        const mailRes = await sendReservationConfirmationEmail({
          to: cleanEmail,
          guestName: `${firstName} ${lastName}`,
          publicCode,
          checkInDate,
          checkOutDate,
          roomTypes: selectedRoom.type_name,
          totalAmount: estimatedTotal,
        });
        await query(
          `UPDATE reservations
           SET confirmation_email_status = ?,
               confirmation_email_sent_at = ${mailRes?.sent ? 'UTC_TIMESTAMP()' : 'NULL'},
               confirmation_email_error = ?
           WHERE reservation_id = ?`,
          [mailRes?.sent ? 'sent' : 'not_sent', mailRes?.fallbackLogged ? 'SMTP not configured' : null, reservationId]
        );
      } catch (mailErr) {
        await query(
          `UPDATE reservations SET confirmation_email_status = 'failed', confirmation_email_error = ? WHERE reservation_id = ?`,
          [String(mailErr?.message || 'Email error').slice(0, 250), reservationId]
        );
      }
    }

    res.status(201).json({
      success: true,
      data: {
        reservationId,
        referenceCode: publicCode,
        roomNumber: selectedRoom.room_number,
        roomTypeName: selectedRoom.type_name,
        ratePerNight,
        totalNights,
        estimatedTotal,
        paymentOption,
        isPaid: isPaidOnline,
        hotelToday: getLocalDateString(0),
      },
    });
  } catch (err) {
    if (inTx) await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

export async function publicGuestLookup(req, res, next) {
  const clientIp = String(req.ip || req.headers['x-forwarded-for'] || 'unknown');
  const rl = checkRateLimit(`pub-lookup:${clientIp}`, 20);
  if (!rl.allowed) {
    return res.status(429).json({
      success: false,
      error: `Too many lookup attempts. Please try again in ${rl.retryAfterSec}s.`,
    });
  }

  try {
    const rawRef = String(req.body?.reference || '').trim().toUpperCase();
    const rawContact = String(req.body?.contact || '').trim();
    if (!rawRef || !rawContact) {
      return res.status(400).json({
        success: false,
        error: 'Both booking reference and contact email/phone are required.',
      });
    }

    const rows = await query(
      `SELECT res.reservation_id,
              COALESCE(res.public_code, CONCAT('RES-', LPAD(res.reservation_id, 4, '0'))) AS reference_code,
              res.status,
              DATE_FORMAT(res.check_in_date, '%Y-%m-%d') AS check_in_date,
              DATE_FORMAT(res.check_out_date, '%Y-%m-%d') AS check_out_date,
              DATEDIFF(res.check_out_date, res.check_in_date) AS nights,
              res.adults, res.children, res.special_requests, res.created_at,
              g.first_name, g.last_name, g.email, g.phone_country_code, g.phone,
              rm.room_number, rt.name AS type_name, rt.bed_type,
              COALESCE(rr.rate_per_night, 0) AS rate_per_night
       FROM reservations res
       JOIN guests g ON g.guest_id = res.guest_id
       LEFT JOIN reservation_rooms rr ON rr.reservation_id = res.reservation_id
       LEFT JOIN rooms rm ON rm.room_id = rr.room_id
       LEFT JOIN room_types rt ON rt.room_type_id = rm.room_type_id
       WHERE UPPER(res.public_code) = ?
          OR UPPER(CONCAT('RES-', LPAD(res.reservation_id, 4, '0'))) = ?
       LIMIT 1`,
      [rawRef, rawRef]
    );

    if (!rows.length) {
      return res.status(404).json({ success: false, error: 'No reservation found matching this reference.' });
    }

    const r = rows[0];
    const contactLower = rawContact.toLowerCase();
    const contactDigits = rawContact.replace(/\D/g, '');
    const storedDigits = String(r.phone || '').replace(/\D/g, '');
    const storedFullDigits = `${String(r.phone_country_code || '').replace(/\D/g, '')}${storedDigits}`;

    const emailMatches = Boolean(r.email) && String(r.email).toLowerCase().trim() === contactLower;
    const phoneMatches =
      Boolean(contactDigits) &&
      (storedDigits === contactDigits ||
        (storedFullDigits && storedFullDigits === contactDigits) ||
        (contactDigits.startsWith('0') && storedDigits === contactDigits.slice(1)));

    if (!emailMatches && !phoneMatches) {
      return res.status(404).json({
        success: false,
        error: 'The email or phone provided does not match the reservation record.',
      });
    }

    const totalNights = Math.max(1, Number(r.nights || 1));
    const rate = Number(r.rate_per_night || 0);
    const taxRate = Number.parseFloat(process.env.TAX_RATE || '0.10');
    const { totalAmount: totalEstimated } = calculateInvoiceAmounts({
      subtotal: rate * totalNights,
      taxRate,
      discountAmount: 0,
    });

    const hoursElapsed = (Date.now() - new Date(r.created_at).getTime()) / (1000 * 60 * 60);

    res.json({
      success: true,
      data: {
        reservationId: r.reservation_id,
        referenceCode: r.reference_code,
        status: r.status,
        checkInDate: r.check_in_date,
        checkOutDate: r.check_out_date,
        adults: r.adults,
        children: r.children,
        specialRequests: r.special_requests,
        createdAt: new Date(r.created_at).toISOString(),
        isPast24Hours: hoursElapsed >= 24,
        guest: {
          name: `${r.first_name} ${r.last_name}`,
        },
        room: {
          roomNumber: 'Assigned at Check-In',
          typeName: r.type_name || 'Standard Room',
          bedType: r.bed_type || 'Single',
          ratePerNight: rate,
          totalNights,
          totalEstimated,
        },
        payments: [],
      },
    });
  } catch (err) {
    next(err);
  }
}
