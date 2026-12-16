import { describe, expect, it } from 'vitest';
import { MIN_PASSWORD_LENGTH, hashPassword, verifyPassword } from './password';

describe('password hashing and verification', () => {
  it('hashes a valid password with unique per-call salts and verifies correctly', async () => {
    const plain = 'StrongPassword#2026!';
    const hashA = await hashPassword(plain);
    const hashB = await hashPassword(plain);

    expect(hashA).toMatch(/^scrypt\$16384\$8\$1\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    expect(hashA).not.toBe(hashB);
    await expect(verifyPassword(plain, hashA)).resolves.toBe(true);
    await expect(verifyPassword(plain, hashB)).resolves.toBe(true);
    await expect(verifyPassword('WrongPassword#2026!', hashA)).resolves.toBe(false);
  });

  it('rejects passwords shorter than MIN_PASSWORD_LENGTH', async () => {
    await expect(hashPassword('a'.repeat(MIN_PASSWORD_LENGTH - 1))).rejects.toThrow();
  });

  it('returns false for malformed stored hash strings without throwing', async () => {
    await expect(verifyPassword('StrongPassword#2026!', '')).resolves.toBe(false);
    await expect(verifyPassword('StrongPassword#2026!', 'invalid-hash')).resolves.toBe(false);
    await expect(verifyPassword('StrongPassword#2026!', 'scrypt$16384$8$1$zz$aa')).resolves.toBe(
      false,
    );
  });
});
