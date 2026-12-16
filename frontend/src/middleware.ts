import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from './lib/session';

const PUBLIC_AUTH_ROUTES = new Set([
  '/login',
  '/signup',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
  '/booking-status',
]);

const ROLE_ROUTE_ALLOWLIST: Record<string, string[]> = {
  housekeeping: ['/housekeeping', '/rooms'],
  housekeeper: ['/housekeeping', '/rooms'],
  accountant: ['/billing', '/analytics'],
  receptionist: ['/', '/reservations', '/rooms', '/stays', '/guests', '/services', '/billing', '/housekeeping'],
  manager: ['/', '/reservations', '/rooms', '/stays', '/guests', '/services', '/billing', '/housekeeping', '/analytics'],
  admin: ['/', '/reservations', '/rooms', '/stays', '/guests', '/services', '/billing', '/housekeeping', '/analytics', '/staff', '/system'],
};

function isPathAllowed(pathname: string, allowedPrefixes: string[]): boolean {
  return allowedPrefixes.some((prefix) => {
    if (prefix === '/') return pathname === '/';
    return pathname === prefix || pathname.startsWith(`${prefix}/`);
  });
}

function getDefaultRouteForRole(role: string): string {
  if (role === 'housekeeping' || role === 'housekeeper') return '/housekeeping';
  if (role === 'accountant') return '/billing';
  return '/';
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  const isAuthenticated = Boolean(session?.staff_id);
  const isAuthPage = PUBLIC_AUTH_ROUTES.has(pathname);
  const role = String(session?.role || session?.role_name || '').trim().toLowerCase();

  if (isAuthPage) {
    if (isAuthenticated) {
      return NextResponse.redirect(new URL(getDefaultRouteForRole(role), request.url));
    }
    return NextResponse.next();
  }

  if (!isAuthenticated) {
    const loginUrl = new URL('/login', request.url);
    const response = NextResponse.redirect(loginUrl);
    if (token) {
      response.cookies.delete(SESSION_COOKIE_NAME);
    }
    return response;
  }

  const allowedRoutes = ROLE_ROUTE_ALLOWLIST[role];
  if (allowedRoutes && !isPathAllowed(pathname, allowedRoutes)) {
    return NextResponse.redirect(new URL(getDefaultRouteForRole(role), request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff|woff2|ico)$).*)',
  ],
};
