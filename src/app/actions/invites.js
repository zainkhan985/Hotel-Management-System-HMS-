'use server';

import crypto from 'crypto';
import { revalidatePath } from 'next/cache';
import { query } from '../../lib/db';
import { getSession } from '../../lib/session';

const INVITABLE_ROLES = ['Receptionist', 'Housekeeping', 'Accountant', 'Manager'];
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateReadableCode() {
  const bytes = crypto.randomBytes(8);
  let raw = '';
  for (let i = 0; i < 8; i += 1) {
    raw += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `GH-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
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
       LIMIT 25`
    );
    return { success: true, data: rows };
  } catch (err) {
    console.error('listInviteCodes error:', err);
    return { success: false, error: 'Failed to load invite codes.', data: [] };
  }
}

export async function createInviteCode({ roleName = '', expiresHours = 72 } = {}) {
  const admin = await requireAdmin();
  if (!admin) {
    return { success: false, error: 'Admin access required.' };
  }

  const trimmedRole = String(roleName || '').trim();
  if (trimmedRole.toLowerCase() === 'admin') {
    return { success: false, error: 'Invite codes cannot be issued for Admin accounts.' };
  }

  let roleId = null;
  if (trimmedRole) {
    const validRole = INVITABLE_ROLES.find(
      (r) => r.toLowerCase() === trimmedRole.toLowerCase()
    );
    if (!validRole) {
      return { success: false, error: 'Invalid target role.' };
    }
    const roleRows = await query(
      'SELECT role_id FROM roles WHERE LOWER(role_name) = ? LIMIT 1',
      [validRole.toLowerCase()]
    );
    if (!roleRows.length) {
      return { success: false, error: 'Selected role not found in database.' };
    }
    roleId = roleRows[0].role_id;
  }

  const hours = Math.min(Math.max(Number(expiresHours) || 72, 1), 720);
  const code = generateReadableCode();

  try {
    await query(
      `INSERT INTO staff_invites (code, role_id, created_by, expires_at)
       VALUES (?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? HOUR))`,
      [code, roleId, admin.staff_id, hours]
    );
    revalidatePath('/staff');
    return { success: true, code };
  } catch (err) {
    console.error('createInviteCode error:', err);
    return { success: false, error: 'Could not generate invite code.' };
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
    return { success: false, error: 'Could not revoke invite code.' };
  }
}
