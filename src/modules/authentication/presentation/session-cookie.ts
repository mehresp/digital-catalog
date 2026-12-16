import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { NextResponse } from 'next/server';
import { getServices } from '@/infrastructure/config/container';
import { UnauthorizedError } from '@/shared/errors/domain-error';
import { assertCsrfValid } from '@/shared/http/csrf';
import { SESSION_COOKIE_NAME } from '../application/constants';
import type { UserRecord } from '../domain/user';

export interface AuthenticatedAdminContext {
  rawToken: string;
  sessionId: string;
  csrfToken: string;
  user: UserRecord;
}

function shouldUseSecureCookie(appUrl: string): boolean {
  return appUrl.startsWith('https://');
}

function parseCookieHeader(headerValue: string, targetName: string): string | null {
  const parts = headerValue.split(';');
  for (const part of parts) {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) continue;
    const key = part.slice(0, eqIndex).trim();
    if (key === targetName) {
      return decodeURIComponent(part.slice(eqIndex + 1).trim());
    }
  }
  return null;
}

export function setSessionCookie(
  response: NextResponse,
  rawToken: string,
  expiresAt: Date,
  appUrl: string,
): void {
  response.cookies.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: shouldUseSecureCookie(appUrl),
    expires: expiresAt,
  });
}

export function clearSessionCookie(response: NextResponse, appUrl: string): void {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: shouldUseSecureCookie(appUrl),
    maxAge: 0,
  });
}

export async function readSessionToken(request?: Request): Promise<string | null> {
  const headerCookie = request?.headers.get('cookie');
  if (headerCookie) {
    return parseCookieHeader(headerCookie, SESSION_COOKIE_NAME);
  }

  try {
    const cookieStore = await cookies();
    return cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
  } catch {
    return null;
  }
}

export async function getAdminSessionFromRequest(
  request?: Request,
): Promise<AuthenticatedAdminContext | null> {
  const rawToken = await readSessionToken(request);
  if (!rawToken) {
    return null;
  }

  const { authService } = getServices();
  const validated = await authService.validateSession(rawToken);
  if (!validated) {
    return null;
  }

  return {
    rawToken,
    sessionId: validated.session.id,
    csrfToken: validated.csrfToken,
    user: validated.user,
  };
}

export async function requireAdminApiAuth(
  request: Request,
  options: { requireCsrf?: boolean } = {},
): Promise<AuthenticatedAdminContext> {
  const session = await getAdminSessionFromRequest(request);
  if (!session) {
    throw new UnauthorizedError('نشست معتبر مدیریت وجود ندارد. لطفاً وارد شوید.');
  }

  const requireCsrf =
    options.requireCsrf ?? (request.method !== 'GET' && request.method !== 'HEAD');
  if (requireCsrf) {
    const { env } = getServices();
    assertCsrfValid(request, env.APP_URL, env.SESSION_SECRET, session.sessionId);
  }

  return session;
}

export async function requireAdminPageSession(): Promise<AuthenticatedAdminContext> {
  const session = await getAdminSessionFromRequest();
  if (!session) {
    redirect('/admin/login');
  }
  return session;
}
