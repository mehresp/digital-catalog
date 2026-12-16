import { describe, expect, it } from 'vitest';
import { assertCsrfValid, createCsrfToken, verifyOriginHeader } from './csrf';

describe('CSRF and Origin validation', () => {
  const appUrl = 'https://catalog.example.com';
  const secret = 's'.repeat(32);

  it('verifies matching Origin or fallback Referer and rejects mismatched or missing origins', () => {
    const validOriginReq = new Request('https://catalog.example.com/api/admin/products', {
      method: 'POST',
      headers: { origin: 'https://catalog.example.com' },
    });
    expect(verifyOriginHeader(validOriginReq, appUrl)).toBe(true);

    const validRefererReq = new Request('https://catalog.example.com/api/admin/products', {
      method: 'POST',
      headers: { referer: 'https://catalog.example.com/admin/products' },
    });
    expect(verifyOriginHeader(validRefererReq, appUrl)).toBe(true);

    const badOriginReq = new Request('https://catalog.example.com/api/admin/products', {
      method: 'POST',
      headers: { origin: 'https://evil.example.net' },
    });
    expect(verifyOriginHeader(badOriginReq, appUrl)).toBe(false);

    const noHeadersReq = new Request('https://catalog.example.com/api/admin/products', {
      method: 'POST',
    });
    expect(verifyOriginHeader(noHeadersReq, appUrl)).toBe(false);
  });

  it('validates session-bound CSRF token together with Origin', () => {
    const sessionId = 'sess_123';
    const token = createCsrfToken(secret, sessionId);

    const okReq = new Request('https://catalog.example.com/api/admin/products', {
      method: 'POST',
      headers: {
        origin: 'https://catalog.example.com',
        'x-csrf-token': token,
      },
    });
    expect(() => assertCsrfValid(okReq, appUrl, secret, sessionId)).not.toThrow();

    const wrongTokenReq = new Request('https://catalog.example.com/api/admin/products', {
      method: 'POST',
      headers: {
        origin: 'https://catalog.example.com',
        'x-csrf-token': createCsrfToken(secret, 'other_session'),
      },
    });
    expect(() => assertCsrfValid(wrongTokenReq, appUrl, secret, sessionId)).toThrow();
  });
});
