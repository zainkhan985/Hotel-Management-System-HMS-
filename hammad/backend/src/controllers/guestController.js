import { query } from '../config/db.js';
import {
  validateEmail,
  validateAlphaOnly,
  validatePhone,
  validateCountryPhone,
  validateCnic,
} from '../utils/validators.js';

function validateGuestFields(payload, { isUpdate = false } = {}) {
  const {
    first_name,
    last_name,
    phone_country_code,
    phone,
    email,
    city,
    nationality,
    id_type,
    id_number,
  } = payload;

  if (!isUpdate || first_name !== undefined) {
    const err = validateAlphaOnly(first_name, { required: true, minLength: 2, maxLength: 50 });
    if (err) return err;
  }

  if (!isUpdate || last_name !== undefined) {
    const err = validateAlphaOnly(last_name, { required: true, minLength: 2, maxLength: 50 });
    if (err) return err;
  }

  if (city !== undefined && city !== null && String(city) !== '') {
    const err = validateAlphaOnly(city, { required: false, minLength: 2, maxLength: 50 });
    if (err) return err;
  }

  if (nationality !== undefined && nationality !== null && String(nationality) !== '') {
    const err = validateAlphaOnly(nationality, { required: false, minLength: 2, maxLength: 50 });
    if (err) return err;
  }

  if (!isUpdate || phone !== undefined || phone_country_code !== undefined) {
    if (phone_country_code !== undefined && phone_country_code !== null && String(phone_country_code).trim() !== '') {
      const err = validateCountryPhone(phone_country_code, phone, { required: !isUpdate });
      if (err) return err;
    } else if (!isUpdate || phone !== undefined) {
      const err = validatePhone(phone, { required: !isUpdate });
      if (err) return err;
    }
  }

  if (email !== undefined && email !== null && String(email).trim() !== '') {
    const emailError = validateEmail(email);
    if (emailError) {
      return emailError;
    }
  }

  if (!isUpdate || id_type !== undefined || id_number !== undefined) {
    const normalizedType = String(id_type || 'CNIC').trim();
    const upperType = normalizedType.toUpperCase();
    const rawId = id_number === undefined || id_number === null ? '' : String(id_number);

    if (!isUpdate && !rawId) {
      return 'ID card number is required (CNIC 13 digits, or Passport/License if applicable).';
    }

    if (rawId) {
      if (upperType === 'CNIC') {
        const err = validateCnic(rawId, { required: !isUpdate });
        if (err) return err;
      } else if (upperType === 'PASSPORT') {
        if (!/^[A-Za-z0-9]{6,12}$/.test(rawId)) {
          return 'Passport number must be 6 to 12 alphanumeric characters.';
        }
      } else if (!/^[A-Za-z0-9-]{6,20}$/.test(rawId)) {
        return 'ID number must be 6 to 20 valid characters.';
      }
    }
  }

  return null;
}

export async function getAllGuests(req, res, next) {
  try {
    const { search, id_complete } = req.query;

    let sql = `
      SELECT g.guest_id, g.first_name, g.last_name, CONCAT(g.first_name, ' ', g.last_name) AS full_name,
             g.gender, g.date_of_birth, g.email, g.phone_country_code, g.phone, g.nationality, g.address, g.city,
             g.id_type, g.id_number, g.created_at,
             (g.id_type IS NOT NULL AND g.id_number IS NOT NULL) AS id_complete,
             COUNT(DISTINCT res.reservation_id) AS total_reservations,
             COUNT(DISTINCT s.stay_id) AS total_stays,
             COALESCE(SUM(DISTINCT i.total_amount), 0) AS lifetime_spent
      FROM guests g
      LEFT JOIN reservations res ON res.guest_id = g.guest_id
      LEFT JOIN reservation_rooms rr ON rr.reservation_id = res.reservation_id
      LEFT JOIN stays s ON s.reservation_room_id = rr.reservation_room_id
      LEFT JOIN invoices i ON i.reservation_id = res.reservation_id
    `;

    const whereClauses = [];
    const params = [];

    if (search) {
      whereClauses.push(`(
        CONCAT(g.first_name, ' ', g.last_name) LIKE ? OR
        g.phone LIKE ? OR
        g.email LIKE ? OR
        g.id_number LIKE ?
      )`);
      const term = `%${search}%`;
      params.push(term, term, term, term);
    }

    if (id_complete !== undefined) {
      if (id_complete === 'true' || id_complete === '1') {
        whereClauses.push('(g.id_type IS NOT NULL AND g.id_number IS NOT NULL)');
      } else if (id_complete === 'false' || id_complete === '0') {
        whereClauses.push('(g.id_type IS NULL OR g.id_number IS NULL)');
      }
    }

    if (whereClauses.length > 0) {
      sql += ` WHERE ${whereClauses.join(' AND ')}`;
    }

    sql += ` GROUP BY g.guest_id ORDER BY g.guest_id DESC`;

    const guests = await query(sql, params);
    res.json({ success: true, data: guests });
  } catch (err) {
    next(err);
  }
}

export async function getGuestById(req, res, next) {
  try {
    const guestId = req.params.id;

    const profileSql = `
      SELECT g.guest_id, g.first_name, g.last_name, CONCAT(g.first_name, ' ', g.last_name) AS full_name,
             g.gender, g.date_of_birth, g.email, g.phone_country_code, g.phone, g.nationality, g.address, g.city,
             g.id_type, g.id_number, g.created_at,
             (g.id_type IS NOT NULL AND g.id_number IS NOT NULL) AS id_complete,
             COUNT(DISTINCT res.reservation_id) AS reservations_count,
             COUNT(DISTINCT s.stay_id) AS stays_count,
             COALESCE(SUM(DISTINCT i.total_amount), 0) AS lifetime_billed
      FROM guests g
      LEFT JOIN reservations res ON res.guest_id = g.guest_id
      LEFT JOIN reservation_rooms rr ON rr.reservation_id = res.reservation_id
      LEFT JOIN stays s ON s.reservation_room_id = rr.reservation_room_id
      LEFT JOIN invoices i ON i.reservation_id = res.reservation_id
      WHERE g.guest_id = ?
      GROUP BY g.guest_id
    `;
    const rows = await query(profileSql, [guestId]);

    if (!rows || rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Guest not found' });
    }

    const historySql = `
      SELECT res.reservation_id, CONCAT('RES-', LPAD(res.reservation_id, 4, '0')) AS code,
             res.check_in_date, res.check_out_date, res.status, res.source,
             i.invoice_id, i.total_amount, i.status AS invoice_status
      FROM reservations res
      LEFT JOIN invoices i ON i.reservation_id = res.reservation_id
      WHERE res.guest_id = ?
      ORDER BY res.check_in_date DESC
    `;
    const history = await query(historySql, [guestId]);

    res.json({
      success: true,
      data: {
        ...rows[0],
        reservations: history
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function createGuest(req, res, next) {
  try {
    const {
      first_name,
      last_name,
      gender,
      date_of_birth,
      email,
      phone_country_code,
      phone,
      nationality,
      address,
      city,
      id_type = 'CNIC',
      id_number,
      reuse_existing = false
    } = req.body;

    if (!first_name || !last_name || !phone) {
      return res.status(400).json({ success: false, error: 'First name, last name, and phone are required' });
    }

    const validationError = validateGuestFields({ ...req.body, id_type }, { isUpdate: false });
    if (validationError) {
      return res.status(400).json({ success: false, error: validationError });
    }

    const cleanPhoneDigits = String(phone).replace(/[\s-]/g, '');
    const cleanIdNorm = String(id_number).replace(/[-\s]/g, '').toUpperCase();

    const existing = await query(
      `SELECT guest_id, first_name, last_name, phone, email, id_type, id_number
       FROM guests
       WHERE REPLACE(REPLACE(phone, '-', ''), ' ', '') = ?
          OR (id_number IS NOT NULL AND UPPER(REPLACE(REPLACE(id_number, '-', ''), ' ', '')) = ?)
       LIMIT 1`,
      [cleanPhoneDigits, cleanIdNorm]
    );

    if (existing.length > 0) {
      const match = existing[0];
      if (reuse_existing) {
        return res.status(200).json({
          success: true,
          reused: true,
          data: {
            guest_id: match.guest_id,
            first_name: match.first_name,
            last_name: match.last_name,
            reused: true,
            duplicateWarning: `Matched existing guest profile: ${match.first_name} ${match.last_name} (ID #${match.guest_id})`
          }
        });
      }
      return res.status(409).json({
        success: false,
        error: `Guest already exists in directory: ${match.first_name} ${match.last_name} (Phone: ${match.phone}, ID: ${match.id_number || 'N/A'}). Please select the existing guest instead of creating a duplicate.`,
        existing_guest: match
      });
    }

    const sql = `
      INSERT INTO guests (first_name, last_name, gender, date_of_birth, email, phone_country_code, phone, nationality, address, city, id_type, id_number)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const result = await query(sql, [
      String(first_name),
      String(last_name),
      gender || null,
      date_of_birth || null,
      email ? String(email).trim() : null,
      phone_country_code ? String(phone_country_code).trim() : null,
      String(phone),
      nationality || null,
      address || null,
      city || null,
      id_type || 'CNIC',
      id_number ? String(id_number) : null
    ]);

    res.status(201).json({
      success: true,
      data: {
        guest_id: result.insertId,
        first_name: String(first_name).trim(),
        last_name: String(last_name).trim(),
        duplicateWarning: null
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function updateGuest(req, res, next) {
  try {
    const guestId = req.params.id;
    const {
      first_name,
      last_name,
      gender,
      date_of_birth,
      email,
      phone_country_code,
      phone,
      nationality,
      address,
      city,
      id_type,
      id_number
    } = req.body;

    const validationError = validateGuestFields(req.body, { isUpdate: true });
    if (validationError) {
      return res.status(400).json({ success: false, error: validationError });
    }

    const updates = [];
    const params = [];

    if (first_name !== undefined) { updates.push('first_name = ?'); params.push(String(first_name).trim()); }
    if (last_name !== undefined) { updates.push('last_name = ?'); params.push(String(last_name).trim()); }
    if (gender !== undefined) { updates.push('gender = ?'); params.push(gender); }
    if (date_of_birth !== undefined) { updates.push('date_of_birth = ?'); params.push(date_of_birth); }
    if (email !== undefined) { updates.push('email = ?'); params.push(email ? String(email).trim() : null); }
    if (phone_country_code !== undefined) { updates.push('phone_country_code = ?'); params.push(phone_country_code ? String(phone_country_code).trim() : null); }
    if (phone !== undefined) { updates.push('phone = ?'); params.push(String(phone)); }
    if (nationality !== undefined) { updates.push('nationality = ?'); params.push(nationality); }
    if (address !== undefined) { updates.push('address = ?'); params.push(address); }
    if (city !== undefined) { updates.push('city = ?'); params.push(city); }
    if (id_type !== undefined) { updates.push('id_type = ?'); params.push(id_type); }
    if (id_number !== undefined) { updates.push('id_number = ?'); params.push(id_number ? String(id_number).trim() : null); }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, error: 'No fields provided for update' });
    }

    params.push(guestId);
    const sql = `UPDATE guests SET ${updates.join(', ')} WHERE guest_id = ?`;
    await query(sql, params);

    const checkId = await query('SELECT (id_type IS NOT NULL AND id_number IS NOT NULL) AS id_complete FROM guests WHERE guest_id = ?', [guestId]);

    res.json({
      success: true,
      message: 'Guest profile updated',
      id_complete: Boolean(checkId[0]?.id_complete)
    });
  } catch (err) {
    next(err);
  }
}