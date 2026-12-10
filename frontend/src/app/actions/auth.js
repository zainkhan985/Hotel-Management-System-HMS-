'use server';

import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { query, getConnection } from '../../lib/db';
import { sendEmail, getAppUrl } from '../../lib/email';
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
} from '../../lib/session';

const SALT_ROUNDS = 12;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;
const ALLOWED_SIGNUP_ROLES = ['Receptionist', 'Housekeeping', 'Accountant', 'Manager'];

function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function safeHexEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

function setSessionCookie(token) {
  cookies().set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

function splitFullName(fullName) {
  const parts = fullName.trim().split(/\s+/);
  const firstName = parts[0].slice(0, 50);
  const lastName = (parts.slice(1).join(' ') || 'Staff').slice(0, 50);
  return { firstName, lastName };
}

async function generateUniqueUsername(conn, email) {
  const base =
    email
      .split('@')[0]
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '')
      .slice(0, 36) || 'staff';

  const [existing] = await conn.execute(
    'SELECT staff_id FROM staff WHERE username = ? LIMIT 1',
    [base]
  );
  if (existing.length === 0) return base;

  const suffix = crypto.randomInt(1000, 9999);
  return `${base.slice(0, 35)}_${suffix}`;
}

function matchesEnvInviteCode(submittedCode) {
  const configured = String(process.env.STAFF_INVITE_CODE || '').trim().toUpperCase();
  if (!configured || submittedCode.length !== configured.length) return false;
  return crypto.timingSafeEqual(Buffer.from(submittedCode), Buffer.from(configured));
}

export async function signUp(prevState, formData) {
  const rawName = String(formData.get('name') || '').trim();
  const rawEmail = String(formData.get('email') || '').trim().toLowerCase();
  const password = String(formData.get('password') || '');
  const rawRole = String(formData.get('role') || '').trim();
  const inviteCode = String(formData.get('inviteCode') || '').trim().toUpperCase();

  if (rawName.length < 2) {
    return { error: 'Please enter your full name (at least 2 characters).' };
  }
  if (!EMAIL_REGEX.test(rawEmail)) {
    return { error: 'Please enter a valid work email address.' };
  }
  if (password.length < 6) {
    return { error: 'Password must be at least 6 characters long.' };
  }
  if (!inviteCode) {
    return { error: 'An Admin-issued invite code is required to register.' };
  }
  if (rawRole.toLowerCase() === 'admin') {
    return { error: 'Admin accounts can only be created by an existing administrator.' };
  }

  let matchedRole = ALLOWED_SIGNUP_ROLES.find(
    (r) => r.toLowerCase() === rawRole.toLowerCase()
  );
  if (!matchedRole) {
    return { error: 'Please select a valid staff role.' };
  }

  const verificationCode = String(crypto.randomInt(100000, 1000000));
  const verificationHash = sha256Hex(verificationCode);
  let conn = null;

  try {
    conn = await getConnection();
    await conn.beginTransaction();

    let claimedInviteId = null;
    const isEnvInvite = matchesEnvInviteCode(inviteCode);

    if (!isEnvInvite) {
      const [inviteRows] = await conn.execute(
        `SELECT i.invite_id, i.role_id, r.role_name
         FROM staff_invites i
         LEFT JOIN roles r ON r.role_id = i.role_id
         WHERE i.code = ?
           AND i.is_revoked = FALSE
           AND i.used_by IS NULL
           AND i.expires_at > UTC_TIMESTAMP()
         LIMIT 1
         FOR UPDATE`,
        [inviteCode]
      );

      if (!inviteRows || inviteRows.length === 0) {
        await conn.rollback();
        return { error: 'Invalid, expired, or already used invite code.' };
      }

      const invite = inviteRows[0];
      if (invite.role_name) {
        if (invite.role_name.toLowerCase() === 'admin') {
          await conn.rollback();
          return { error: 'Admin accounts cannot be created through self-registration.' };
        }
        if (invite.role_name.toLowerCase() !== matchedRole.toLowerCase()) {
          await conn.rollback();
          return {
            error: `This invite code is issued specifically for the ${invite.role_name} role.`,
          };
        }
        matchedRole = invite.role_name;
      }

      claimedInviteId = invite.invite_id;
    }

    const [existingEmail] = await conn.execute(
      'SELECT staff_id FROM staff WHERE LOWER(email) = ? LIMIT 1',
      [rawEmail]
    );
    if (existingEmail.length > 0) {
      await conn.rollback();
      return { error: 'An account with this email already exists.' };
    }

    const [roleRows] = await conn.execute(
      'SELECT role_id, role_name FROM roles WHERE LOWER(role_name) = ? LIMIT 1',
      [matchedRole.toLowerCase()]
    );
    if (!roleRows || roleRows.length === 0) {
      await conn.rollback();
      return { error: `Role "${matchedRole}" is not configured in the database.` };
    }

    const roleRow = roleRows[0];
    const { firstName, lastName } = splitFullName(rawName);
    const username = await generateUniqueUsername(conn, rawEmail);
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const [insertRes] = await conn.execute(
      `INSERT INTO staff (
         role_id, first_name, last_name, username, password_hash, email,
         email_verified, verification_code_hash, verification_expires, hire_date, is_active
       )
       VALUES (?, ?, ?, ?, ?, ?, FALSE, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 15 MINUTE), CURDATE(), 1)`,
      [roleRow.role_id, firstName, lastName, username, passwordHash, rawEmail, verificationHash]
    );

    if (claimedInviteId) {
      const [claimRes] = await conn.execute(
        `UPDATE staff_invites
         SET used_by = ?, used_at = UTC_TIMESTAMP()
         WHERE invite_id = ? AND used_by IS NULL`,
        [insertRes.insertId, claimedInviteId]
      );
      if (claimRes.affectedRows !== 1) {
        await conn.rollback();
        return { error: 'This invite code has already been used.' };
      }
    }

    await conn.commit();
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback();
      } catch {
        // Ignore rollback errors
      }
    }
    console.error('SignUp Error:', err);
    return { error: 'Unable to create account. Please verify database connectivity.' };
  } finally {
    if (conn) conn.release();
  }

  try {
    await sendEmail({
      to: rawEmail,
      subject: 'Grand Horizon PMS — Verify Your Email Address',
      text: `Welcome to Grand Horizon Resort.\n\nYour 6-digit email verification code is: ${verificationCode}\nThis code expires in 15 minutes.`,
      html: `<p>Welcome to <strong>Grand Horizon Resort</strong>.</p><p>Your 6-digit email verification code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px;">${verificationCode}</p><p>This code expires in 15 minutes.</p>`,
    });
  } catch (mailErr) {
    console.error('Verification email dispatch error:', mailErr);
  }

  redirect(`/verify-email?email=${encodeURIComponent(rawEmail)}`);
}

export async function signIn(prevState, formData) {
  const rawEmail = String(formData.get('email') || '').trim().toLowerCase();
  const password = String(formData.get('password') || '');

  if (!EMAIL_REGEX.test(rawEmail)) {
    return { error: 'Please enter a valid email address.' };
  }
  if (!password) {
    return { error: 'Please enter your password.' };
  }

  let sessionToken = null;
  let redirectTarget = '/';

  try {
    const users = await query(
      `SELECT s.staff_id, s.first_name, s.last_name, s.username, s.email, s.password_hash,
              s.email_verified, s.role_id, s.is_active, r.role_name
       FROM staff s
       JOIN roles r ON r.role_id = s.role_id
       WHERE LOWER(s.email) = ?
       LIMIT 1`,
      [rawEmail]
    );

    if (!users || users.length === 0) {
      return { error: 'Invalid email or password.' };
    }

    const user = users[0];
    if (!user.is_active) {
      return { error: 'This staff account has been deactivated. Contact an administrator.' };
    }

    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      return { error: 'Invalid email or password.' };
    }

    if (!user.email_verified) {
      return {
        error: 'Your email address has not been verified yet.',
        needsVerification: true,
        email: user.email,
      };
    }

    const roleLower = String(user.role_name || '').trim().toLowerCase();
    if (roleLower === 'housekeeping' || roleLower === 'housekeeper') {
      redirectTarget = '/housekeeping';
    }

    const fullName = `${user.first_name} ${user.last_name}`.trim();
    sessionToken = await signSessionToken({
      staff_id: user.staff_id,
      username: user.username,
      name: fullName,
      full_name: fullName,
      email: user.email,
      role: user.role_name,
      role_name: user.role_name,
      role_id: user.role_id,
    });
  } catch (err) {
    console.error('SignIn Error:', err);
    return { error: 'Unable to sign in right now. Please try again.' };
  }

  setSessionCookie(sessionToken);
  revalidatePath('/', 'layout');
  redirect(redirectTarget);
}

export async function verifyEmailCode(prevState, formData) {
  const rawEmail = String(formData.get('email') || '').trim().toLowerCase();
  const rawCode = String(formData.get('code') || '').replace(/\s+/g, '');

  if (!EMAIL_REGEX.test(rawEmail)) {
    return { error: 'Please enter a valid work email address.' };
  }
  if (!/^\d{6}$/.test(rawCode)) {
    return { error: 'Please enter the 6-digit numeric verification code.' };
  }

  let verifiedNow = false;
  let alreadyVerified = false;

  try {
    const users = await query(
      `SELECT staff_id, email_verified, verification_code_hash,
              (verification_expires IS NOT NULL AND verification_expires > UTC_TIMESTAMP()) AS not_expired
       FROM staff
       WHERE LOWER(email) = ?
       LIMIT 1`,
      [rawEmail]
    );

    if (!users || users.length === 0) {
      return { error: 'Invalid verification code or email address.' };
    }

    const user = users[0];
    if (user.email_verified) {
      alreadyVerified = true;
    } else {
      if (!user.not_expired) {
        return { error: 'Verification code has expired. Please request a new code.' };
      }
      const submittedHash = sha256Hex(rawCode);
      if (!safeHexEqual(submittedHash, user.verification_code_hash)) {
        return { error: 'Invalid 6-digit verification code.' };
      }

      await query(
        `UPDATE staff
         SET email_verified = TRUE,
             verification_code_hash = NULL,
             verification_expires = NULL
         WHERE staff_id = ?`,
        [user.staff_id]
      );
      verifiedNow = true;
    }
  } catch (err) {
    console.error('verifyEmailCode Error:', err);
    return { error: 'Unable to verify email right now. Please try again.' };
  }

  if (alreadyVerified || verifiedNow) {
    redirect('/login?verified=1');
  }
  return { error: 'Verification failed.' };
}

export async function resendVerificationCode(prevState, formData) {
  const rawEmail = String(formData.get('email') || '').trim().toLowerCase();
  if (!EMAIL_REGEX.test(rawEmail)) {
    return { error: 'Please enter a valid email address to resend the code.' };
  }

  try {
    const users = await query(
      `SELECT staff_id, email_verified, is_active
       FROM staff
       WHERE LOWER(email) = ?
       LIMIT 1`,
      [rawEmail]
    );

    if (users.length > 0 && users[0].is_active && !users[0].email_verified) {
      const code = String(crypto.randomInt(100000, 1000000));
      const hash = sha256Hex(code);

      await query(
        `UPDATE staff
         SET verification_code_hash = ?,
             verification_expires = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 15 MINUTE)
         WHERE staff_id = ?`,
        [hash, users[0].staff_id]
      );

      await sendEmail({
        to: rawEmail,
        subject: 'Grand Horizon PMS — New Verification Code',
        text: `Your new 6-digit email verification code is: ${code}\nThis code expires in 15 minutes.`,
        html: `<p>Your new 6-digit email verification code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px;">${code}</p><p>This code expires in 15 minutes.</p>`,
      });
    }

    return {
      success: 'If this account is awaiting verification, a new 6-digit code has been sent.',
    };
  } catch (err) {
    console.error('resendVerificationCode Error:', err);
    return { error: 'Unable to resend verification code right now.' };
  }
}

export async function requestPasswordReset(prevState, formData) {
  const rawEmail = String(formData.get('email') || '').trim().toLowerCase();
  if (!EMAIL_REGEX.test(rawEmail)) {
    return { error: 'Please enter a valid work email address.' };
  }

  const genericMessage =
    'If an active account exists for that email, a password reset link has been sent.';

  try {
    const users = await query(
      `SELECT staff_id, first_name, is_active
       FROM staff
       WHERE LOWER(email) = ? AND is_active = TRUE
       LIMIT 1`,
      [rawEmail]
    );

    if (users && users.length > 0) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = sha256Hex(rawToken);
      const resetUrl = `${getAppUrl()}/reset-password?token=${rawToken}`;

      await query(
        `UPDATE staff
         SET reset_token_hash = ?,
             reset_token_expires = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 MINUTE)
         WHERE staff_id = ?`,
        [tokenHash, users[0].staff_id]
      );

      await sendEmail({
        to: rawEmail,
        subject: 'Grand Horizon PMS — Password Reset Request',
        text: `Hello ${users[0].first_name || 'Staff'},\n\nUse the link below to reset your password (valid for 30 minutes):\n${resetUrl}\n\nIf you did not request this, you can safely ignore this message.`,
        html: `<p>Hello ${users[0].first_name || 'Staff'},</p><p>Click below to reset your Grand Horizon PMS password (valid for 30 minutes):</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>If you did not request this, please ignore this email.</p>`,
      });
    }

    return { success: genericMessage };
  } catch (err) {
    console.error('requestPasswordReset Error:', err);
    return { error: 'Unable to process password reset request right now.' };
  }
}

export async function resetPassword(prevState, formData) {
  const rawToken = String(formData.get('token') || '').trim();
  const password = String(formData.get('password') || '');
  const confirmPassword = String(formData.get('confirmPassword') || '');

  if (!rawToken) {
    return { error: 'Missing password reset token. Please request a new reset link.' };
  }
  if (password.length < 6) {
    return { error: 'New password must be at least 6 characters long.' };
  }
  if (password !== confirmPassword) {
    return { error: 'Passwords do not match.' };
  }

  try {
    const tokenHash = sha256Hex(rawToken);
    const users = await query(
      `SELECT staff_id
       FROM staff
       WHERE reset_token_hash = ?
         AND reset_token_expires IS NOT NULL
         AND reset_token_expires > UTC_TIMESTAMP()
         AND is_active = TRUE
       LIMIT 1`,
      [tokenHash]
    );

    if (!users || users.length === 0) {
      return { error: 'This password reset link is invalid or has expired.' };
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    await query(
      `UPDATE staff
       SET password_hash = ?,
           reset_token_hash = NULL,
           reset_token_expires = NULL,
           email_verified = TRUE
       WHERE staff_id = ?`,
      [passwordHash, users[0].staff_id]
    );
  } catch (err) {
    console.error('resetPassword Error:', err);
    return { error: 'Unable to reset password right now. Please try again.' };
  }

  redirect('/login?reset=success');
}

export async function logout() {
  cookies().delete(SESSION_COOKIE_NAME);
  revalidatePath('/', 'layout');
  redirect('/login');
}
