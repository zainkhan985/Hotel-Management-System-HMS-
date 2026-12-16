'use server';

import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { revalidatePath } from 'next/cache';
import { query } from '../../lib/db';
import { getSession } from '../../lib/session';
import { sendEmail, getAppUrl } from '../../lib/email';
import { validateEmail, validatePhone, validateAlphaOnly } from '../../lib/validators';

const INVITABLE_ROLES = ['Receptionist', 'Housekeeping', 'Accountant', 'Manager'];
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function generateReadableCode() {
  const bytes = crypto.randomBytes(8);
  let raw = '';
  for (let i = 0; i < 8; i += 1) {
    raw += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `GH-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

function splitFullName(fullName) {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  const firstName = (parts[0] || '').slice(0, 50);
  const lastName = (parts.slice(1).join(' ') || 'Staff').slice(0, 50);
  return { firstName, lastName };
}

async function requireAdmin() {
  const session = await getSession();
  if (!session || String(session.role || '').toLowerCase() !== 'admin') {
    return null;
  }
  return session;
}

export async function listInviteCodes() {
  const admin = await requireAdmin();
  if (!admin) {
    return { success: false, error: 'Admin access required.', data: [] };
  }

  try {
    const rows = await query(
      `SELECT i.invite_id, i.code, i.role_id, r.role_name,
              i.first_name, i.last_name, i.email, i.phone,
              i.email_sent, i.email_error,
              i.created_at, i.expires_at, i.used_at, i.is_revoked,
              CONCAT(c.first_name, ' ', c.last_name) AS created_by_name,
              CONCAT(u.first_name, ' ', u.last_name) AS used_by_name,
              u.email AS used_by_email,
              (i.expires_at <= UTC_TIMESTAMP()) AS is_expired
       FROM staff_invites i
       LEFT JOIN roles r ON r.role_id = i.role_id
       LEFT JOIN staff c ON c.staff_id = i.created_by
       LEFT JOIN staff u ON u.staff_id = i.used_by
       ORDER BY i.invite_id DESC
       LIMIT 30`
    );
    return { success: true, data: rows };
  } catch (err) {
    console.error('listInviteCodes error:', err);
    return { success: false, error: 'Failed to load staff invitations.', data: [] };
  }
}

export async function createInviteCode({
  fullName = '',
  email = '',
  phone = '',
  roleName = '',
  expiresHours = 48,
} = {}) {
  const admin = await requireAdmin();
  if (!admin) {
    return { success: false, error: 'Admin access required.' };
  }

  const cleanName = String(fullName || '');
  const nameErr = validateAlphaOnly(cleanName, { required: true, minLength: 2, maxLength: 100 });
  if (nameErr) {
    return { success: false, error: nameErr };
  }

  const cleanEmail = String(email || '').trim().toLowerCase();
  const emailErr = validateEmail(cleanEmail, { required: true });
  if (emailErr) {
    return { success: false, error: emailErr };
  }

  const cleanPhone = String(phone || '');
  const phoneErr = validatePhone(cleanPhone, { required: true });
  if (phoneErr) {
    return { success: false, error: phoneErr };
  }

  const trimmedRole = String(roleName || '').trim();
  if (!trimmedRole) {
    return { success: false, error: 'Please select a specific staff role for this invitation.' };
  }
  if (trimmedRole.toLowerCase() === 'admin') {
    return { success: false, error: 'Invitations cannot be issued for Admin accounts.' };
  }

  const validRole = INVITABLE_ROLES.find((r) => r.toLowerCase() === trimmedRole.toLowerCase());
  if (!validRole) {
    return { success: false, error: 'Invalid target role.' };
  }

  const roleRows = await query(
    'SELECT role_id, role_name FROM roles WHERE LOWER(role_name) = ? LIMIT 1',
    [validRole.toLowerCase()]
  );
  if (!roleRows.length) {
    return { success: false, error: 'Selected role not found in database.' };
  }
  const roleId = roleRows[0].role_id;
  const resolvedRoleName = roleRows[0].role_name;

  const existingStaff = await query(
    'SELECT staff_id FROM staff WHERE LOWER(email) = ? LIMIT 1',
    [cleanEmail]
  );
  if (existingStaff.length > 0) {
    return { success: false, error: 'A staff account with this email address already exists.' };
  }

  const { firstName, lastName } = splitFullName(cleanName);
  const hours = Math.min(Math.max(Number(expiresHours) || 48, 1), 720);
  const code = generateReadableCode();
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256Hex(rawToken);
  const inviteUrl = `${getAppUrl()}/signup?token=${rawToken}`;

  try {
    const insertRes = await query(
      `INSERT INTO staff_invites (
         code, token_hash, role_id, first_name, last_name, email, phone, created_by, expires_at
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? HOUR))`,
      [code, tokenHash, roleId, firstName, lastName, cleanEmail, cleanPhone, admin.staff_id, hours]
    );
    const inviteId = insertRes.insertId;

    let emailSent = false;
    let fallbackLogged = false;
    let emailError = null;

    try {
      const mailRes = await sendEmail({
        to: cleanEmail,
        subject: `AURELMONT HOUSE PMS — Complete your ${resolvedRoleName} account setup`,
        text:
          `Hello ${firstName},\n\n` +
          `You have been invited to join AURELMONT HOUSE as ${resolvedRoleName}.\n` +
          `Use this single-use link to set your password and activate your account (expires in ${hours} hours):\n` +
          `${inviteUrl}\n\n` +
          `Your assigned role (${resolvedRoleName}) and email (${cleanEmail}) are pre-configured and cannot be changed.`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#202322;">
            <h2 style="color:#14213D;">AURELMONT HOUSE — Staff Onboarding</h2>
            <p>Hello ${firstName},</p>
            <p>You have been invited to join as <strong>${resolvedRoleName}</strong>.</p>
            <p>Click the single-use link below within <strong>${hours} hours</strong> to set your password and activate your account:</p>
            <p style="margin:20px 0;">
              <a href="${inviteUrl}" style="background:#14213D;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold;">
                Set Password &amp; Activate Account
              </a>
            </p>
            <p style="font-size:12px;color:#5C574F;">Or copy this URL: ${inviteUrl}</p>
            <p style="font-size:12px;color:#5C574F;">Assigned Role: <strong>${resolvedRoleName}</strong> &bull; Phone: ${cleanPhone}</p>
          </div>
        `,
      });
      emailSent = Boolean(mailRes?.sent);
      fallbackLogged = Boolean(mailRes?.fallbackLogged);
    } catch (mailErr) {
      emailError = String(mailErr?.message || 'Email delivery failed').slice(0, 250);
    }

    await query(
      'UPDATE staff_invites SET email_sent = ?, email_error = ? WHERE invite_id = ?',
      [emailSent ? 1 : 0, emailError, inviteId]
    );

    revalidatePath('/staff');
    return {
      success: true,
      code,
      inviteUrl,
      emailSent,
      fallbackLogged,
      emailError,
    };
  } catch (err) {
    console.error('createInviteCode error:', err);
    return { success: false, error: 'Could not create staff invitation.' };
  }
}

export async function getInviteByToken(rawToken) {
  const token = String(rawToken || '').trim();
  if (!token) {
    return { valid: false, error: 'An invitation link from your administrator is required.' };
  }

  try {
    const tokenHash = sha256Hex(token);
    const rows = await query(
      `SELECT i.invite_id, i.first_name, i.last_name, i.email, i.phone,
              r.role_name, i.expires_at, i.used_at, i.is_revoked,
              (i.expires_at <= UTC_TIMESTAMP()) AS is_expired
       FROM staff_invites i
       JOIN roles r ON r.role_id = i.role_id
       WHERE i.token_hash = ?
       LIMIT 1`,
      [tokenHash]
    );

    if (!rows.length) {
      return { valid: false, error: 'This invitation link is invalid.' };
    }
    const inv = rows[0];
    if (inv.is_revoked) {
      return { valid: false, error: 'This invitation has been revoked by an administrator.' };
    }
    if (inv.used_at) {
      return { valid: false, error: 'This invitation link has already been used.' };
    }
    if (inv.is_expired) {
      return { valid: false, error: 'This invitation link has expired. Ask an administrator to send a new one.' };
    }
    if (String(inv.role_name || '').toLowerCase() === 'admin') {
      return { valid: false, error: 'Admin accounts cannot be created via invitation links.' };
    }

    return {
      valid: true,
      data: {
        first_name: inv.first_name,
        last_name: inv.last_name,
        email: inv.email,
        phone: inv.phone,
        role_name: inv.role_name,
        expires_at: inv.expires_at,
      },
    };
  } catch (err) {
    console.error('getInviteByToken error:', err);
    return { valid: false, error: 'Could not verify invitation link.' };
  }
}

export async function revokeInviteCode(inviteId) {
  const admin = await requireAdmin();
  if (!admin) {
    return { success: false, error: 'Admin access required.' };
  }

  try {
    await query(
      `UPDATE staff_invites
       SET is_revoked = TRUE
       WHERE invite_id = ? AND used_by IS NULL`,
      [Number(inviteId)]
    );
    revalidatePath('/staff');
    return { success: true };
  } catch (err) {
    console.error('revokeInviteCode error:', err);
    return { success: false, error: 'Could not revoke invitation.' };
  }
}

export async function adminResetStaffPassword({ staffId, newPassword }) {
  const admin = await requireAdmin();
  if (!admin) {
    return { success: false, error: 'Admin access required.' };
  }

  const targetId = Number(staffId);
  if (!targetId) {
    return { success: false, error: 'Invalid staff ID.' };
  }
  if (targetId === Number(admin.staff_id)) {
    return { success: false, error: 'Use the standard password reset flow for your own Admin account.' };
  }

  const password = String(newPassword || '');
  if (password.length < 6) {
    return { success: false, error: 'New password must be at least 6 characters long.' };
  }

  try {
    const rows = await query(
      `SELECT s.staff_id, r.role_name
       FROM staff s
       JOIN roles r ON r.role_id = s.role_id
       WHERE s.staff_id = ?
       LIMIT 1`,
      [targetId]
    );
    if (!rows.length) {
      return { success: false, error: 'Staff member not found.' };
    }
    if (String(rows[0].role_name || '').toLowerCase() === 'admin') {
      return { success: false, error: 'Admins cannot reset passwords of other Admin accounts.' };
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await query(
      `UPDATE staff
       SET password_hash = ?, reset_token_hash = NULL, reset_token_expires = NULL
       WHERE staff_id = ?`,
      [passwordHash, targetId]
    );

    revalidatePath('/staff');
    return { success: true };
  } catch (err) {
    console.error('adminResetStaffPassword error:', err);
    return { success: false, error: 'Failed to reset staff password.' };
  }
}
