import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

export const SESSION_COOKIE_NAME = 'hms_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8; // 8 hours

function getJwtSecretBytes() {
  const secret =
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV !== 'production'
      ? 'super_secret_jwt_key_hotel_management_2026'
      : '');

  if (!secret) {
    throw new Error('JWT_SECRET environment variable is required.');
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getJwtSecretBytes());
}

export async function verifySessionToken(token) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes());
    return payload;
  } catch {
    return null;
  }
}

export async function getSession() {
  const cookieStore = cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = await verifySessionToken(token);
  if (!payload || !payload.staff_id) return null;

  return {
    staff_id: payload.staff_id,
    username: payload.username,
    name: payload.name || payload.full_name,
    full_name: payload.full_name || payload.name,
    email: payload.email,
    role: payload.role || payload.role_name,
    role_name: payload.role_name || payload.role,
    role_id: payload.role_id,
    exp: payload.exp || null,
  };
}
