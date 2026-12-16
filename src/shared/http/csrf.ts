import { ForbiddenError } from '@/shared/errors/domain-error';
import { hmacSha256Hex, timingSafeEqualHex } from '@/shared/security/hmac';

export function createCsrfToken(sessionSecret: string, sessionId: string): string {
  return hmacSha256Hex(sessionSecret, `csrf:${sessionId}`);
}

export function verifyOriginHeader(request: Request, appUrl: string): boolean {
  let expectedOrigin: string;
  try {
    expectedOrigin = new URL(appUrl).origin;
  } catch {
    return false;
  }

  const origin = request.headers.get('origin');
  if (origin) {
    try {
      return new URL(origin).origin === expectedOrigin;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get('referer');
  if (referer) {
    try {
      return new URL(referer).origin === expectedOrigin;
    } catch {
      return false;
    }
  }

  return false;
}

export function assertOriginAllowed(request: Request, appUrl: string): void {
  if (!verifyOriginHeader(request, appUrl)) {
    throw new ForbiddenError('درخواست از مبدا غیرمجاز رد شد.', 'CSRF_INVALID');
  }
}

export function assertCsrfValid(
  request: Request,
  appUrl: string,
  sessionSecret: string,
  sessionId: string,
): void {
  assertOriginAllowed(request, appUrl);

  const provided = request.headers.get('x-csrf-token')?.trim() ?? '';
  const expected = createCsrfToken(sessionSecret, sessionId);
  if (!provided || !timingSafeEqualHex(provided, expected)) {
    throw new ForbiddenError('توکن امنیتی CSRF نامعتبر است.', 'CSRF_INVALID');
  }
}
