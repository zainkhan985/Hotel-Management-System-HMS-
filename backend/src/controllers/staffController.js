import bcrypt from 'bcryptjs';
import { query } from '../config/db.js';
import { validateEmail, validatePhone, validateAlphaOnly } from '../utils/validators.js';
import { getLocalDateString } from '../utils/dateTime.js';

async function countStaffReferences(staffId) {
  const refSql = `
    SELECT (
      (SELECT COUNT(*) FROM reservations WHERE created_by = ?) +
      (SELECT COUNT(*) FROM stays WHERE checked_in_by = ? OR checked_out_by = ?) +
      (SELECT COUNT(*) FROM service_orders WHERE ordered_by = ?) +
      (SELECT COUNT(*) FROM invoices WHERE generated_by = ?) +
      (SELECT COUNT(*) FROM payments WHERE processed_by = ?) +
      (SELECT COUNT(*) FROM housekeeping_tasks WHERE assigned_to = ?) +
      (SELECT COUNT(*) FROM staff_invites WHERE created_by = ? OR used_by = ?)
    ) AS ref_count
  `;
  const rows = await query(refSql, [
    staffId,
    staffId,
    staffId,
    staffId,
    staffId,
    staffId,
    staffId,
    staffId,
    staffId,
  ]);
  return Number(rows[0]?.ref_count || 0);
}

export async function getAllStaff(req, res, next) {
  try {
    const sql = `
      SELECT s.staff_id,
             CONCAT(s.first_name, ' ', s.last_name) AS full_name,
             s.first_name, s.last_name, s.username,
             r.role_name, r.role_id, s.phone, s.email, s.hire_date, s.is_active,
             (
               (SELECT COUNT(*) FROM reservations res WHERE res.created_by = s.staff_id) +
               (SELECT COUNT(*) FROM stays st WHERE st.checked_in_by = s.staff_id OR st.checked_out_by = s.staff_id) +
               (SELECT COUNT(*) FROM service_orders so WHERE so.ordered_by = s.staff_id) +
               (SELECT COUNT(*) FROM invoices inv WHERE inv.generated_by = s.staff_id) +
               (SELECT COUNT(*) FROM payments pay WHERE pay.processed_by = s.staff_id) +
               (SELECT COUNT(*) FROM housekeeping_tasks hk WHERE hk.assigned_to = s.staff_id) +
               (SELECT COUNT(*) FROM staff_invites si WHERE si.created_by = s.staff_id OR si.used_by = s.staff_id)
             ) AS reference_count
      FROM staff s
      JOIN roles r ON r.role_id = s.role_id
      ORDER BY r.role_name, s.last_name
    `;
    const staff = await query(sql);
    const enriched = staff.map((s) => ({
      ...s,
      reference_count: Number(s.reference_count || 0),
      can_delete: Number(s.reference_count || 0) === 0,
    }));
    res.json({ success: true, data: enriched });
  } catch (err) {
    next(err);
  }
}

export async function getHeadcountByRole(req, res, next) {
  try {
    const sql = `
      SELECT r.role_name, r.role_id, COUNT(s.staff_id) AS active_staff
      FROM roles r
      LEFT JOIN staff s ON s.role_id = r.role_id AND s.is_active = TRUE
      GROUP BY r.role_id, r.role_name
      ORDER BY r.role_id
    `;
    const headcount = await query(sql);
    res.json({ success: true, data: headcount });
  } catch (err) {
    next(err);
  }
}

export async function createStaff(req, res, next) {
  try {
    const { role_id, first_name, last_name, username, password, email, phone } = req.body;
    if (!role_id || !first_name || !last_name || !username || !password) {
      return res.status(400).json({ success: false, error: 'Required fields missing' });
    }

    const firstNameErr = validateAlphaOnly(first_name, { required: true, minLength: 2, maxLength: 50 });
    if (firstNameErr) return res.status(400).json({ success: false, error: firstNameErr });

    const lastNameErr = validateAlphaOnly(last_name, { required: true, minLength: 2, maxLength: 50 });
    if (lastNameErr) return res.status(400).json({ success: false, error: lastNameErr });

    const emailVal = email ? String(email).trim().toLowerCase() : '';
    const emailError = validateEmail(emailVal, { required: true });
    if (emailError) {
      return res.status(400).json({ success: false, error: emailError });
    }

    const phoneVal = phone ? String(phone).trim() : '';
    const phoneError = validatePhone(phoneVal, { required: true });
    if (phoneError) {
      return res.status(400).json({ success: false, error: phoneError });
    }

    const checkTaken = await query('SELECT COUNT(*) AS taken FROM staff WHERE username = ?', [username]);
    if (checkTaken[0]?.taken > 0) {
      return res.status(400).json({ success: false, error: 'Username is already taken' });
    }

    const checkEmail = await query('SELECT COUNT(*) AS taken FROM staff WHERE LOWER(email) = ?', [emailVal]);
    if (checkEmail[0]?.taken > 0) {
      return res.status(400).json({ success: false, error: 'Email is already registered' });
    }

    const hireDate = getLocalDateString(0);
    const password_hash = await bcrypt.hash(password, 12);
    const sql = `
      INSERT INTO staff (role_id, first_name, last_name, username, password_hash, email, email_verified, phone, hire_date, is_active)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, 1)
    `;
    const result = await query(sql, [role_id, first_name, last_name, username, password_hash, emailVal, phoneVal, hireDate]);

    res.status(201).json({
      success: true,
      data: {
        staff_id: result.insertId,
        message: 'Staff member created successfully'
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function updateStaff(req, res, next) {
  try {
    const staffId = req.params.id;
    const { first_name, last_name, role_id, phone, email, password } = req.body;

    const updates = [];
    const params = [];

    if (first_name !== undefined) {
      const err = validateAlphaOnly(first_name, { required: true, minLength: 2, maxLength: 50 });
      if (err) return res.status(400).json({ success: false, error: err });
      updates.push('first_name = ?');
      params.push(String(first_name));
    }
    if (last_name !== undefined) {
      const err = validateAlphaOnly(last_name, { required: true, minLength: 2, maxLength: 50 });
      if (err) return res.status(400).json({ success: false, error: err });
      updates.push('last_name = ?');
      params.push(String(last_name));
    }
    if (role_id) { updates.push('role_id = ?'); params.push(role_id); }
    if (phone !== undefined) {
      const phoneError = validatePhone(phone, { required: true });
      if (phoneError) {
        return res.status(400).json({ success: false, error: phoneError });
      }
      updates.push('phone = ?');
      params.push(String(phone).trim());
    }
    if (email !== undefined) {
      const emailError = validateEmail(email, { required: true });
      if (emailError) {
        return res.status(400).json({ success: false, error: emailError });
      }
      updates.push('email = ?');
      params.push(String(email).trim().toLowerCase());
    }
    if (password) {
      const hash = await bcrypt.hash(password, 12);
      updates.push('password_hash = ?');
      params.push(hash);
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, error: 'No fields provided for update' });
    }

    params.push(staffId);
    const sql = `UPDATE staff SET ${updates.join(', ')} WHERE staff_id = ?`;
    await query(sql, params);

    res.json({ success: true, message: 'Staff profile updated successfully' });
  } catch (err) {
    next(err);
  }
}

export async function toggleStaffStatus(req, res, next) {
  try {
    const staffId = req.params.id;
    const { is_active } = req.body;

    if (typeof is_active !== 'boolean' && is_active !== 0 && is_active !== 1) {
      return res.status(400).json({ success: false, error: 'is_active (boolean) is required' });
    }

    if (Number(staffId) === Number(req.user?.staff_id) && !is_active) {
      return res.status(400).json({ success: false, error: 'You cannot deactivate your own active Admin account.' });
    }

    await query('UPDATE staff SET is_active = ? WHERE staff_id = ?', [is_active ? 1 : 0, staffId]);
    res.json({ success: true, message: `Staff status updated to ${is_active ? 'active' : 'inactive'}` });
  } catch (err) {
    next(err);
  }
}

export async function deleteStaff(req, res, next) {
  try {
    const staffId = Number(req.params.id);
    if (!staffId) {
      return res.status(400).json({ success: false, error: 'Invalid staff ID' });
    }

    if (staffId === Number(req.user?.staff_id)) {
      return res.status(400).json({ success: false, error: 'You cannot delete your own active account.' });
    }

    const existing = await query('SELECT staff_id, first_name, last_name FROM staff WHERE staff_id = ? LIMIT 1', [staffId]);
    if (!existing || existing.length === 0) {
      return res.status(404).json({ success: false, error: 'Staff member not found' });
    }

    const refCount = await countStaffReferences(staffId);
    if (refCount > 0) {
      return res.status(409).json({
        success: false,
        error: `Cannot permanently delete staff member with ${refCount} historical operational record(s). Deactivate the account instead.`
      });
    }

    await query('DELETE FROM staff WHERE staff_id = ?', [staffId]);
    res.json({ success: true, message: 'Unreferenced staff member permanently deleted.' });
  } catch (err) {
    next(err);
  }
}
