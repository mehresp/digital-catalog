import { describe, expect, it } from 'vitest';
import { generateSecureToken, hmacSha256Hex, timingSafeEqualHex } from './hmac';

describe('hmac and token utilities', () => {
  it('produces deterministic 64-char hex HMAC-SHA256 digests keyed by secret', () => {
    const secretA = 'secret-one-at-least-32-bytes-long-0000';
    const secretB = 'secret-two-at-least-32-bytes-long-0000';

    const digest1 = hmacSha256Hex(secretA, 'raw-token');
    const digest2 = hmacSha256Hex(secretA, 'raw-token');
    const digestOtherSecret = hmacSha256Hex(secretB, 'raw-token');

    expect(digest1).toMatch(/^[0-9a-f]{64}$/);
    expect(digest1).toBe(digest2);
    expect(digest1).not.toBe(digestOtherSecret);
  });

  it('generates distinct URL-safe random tokens', () => {
    const t1 = generateSecureToken();
    const t2 = generateSecureToken();
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(40);
  });

  it('compares hex strings in constant time safely', () => {
    const hex = 'a'.repeat(64);
    expect(timingSafeEqualHex(hex, hex)).toBe(true);
    expect(timingSafeEqualHex(hex, 'b'.repeat(64))).toBe(false);
    expect(timingSafeEqualHex(hex, 'abc')).toBe(false);
    expect(timingSafeEqualHex('not-hex!!', 'not-hex!!')).toBe(false);
  });
});
