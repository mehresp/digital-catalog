import { afterEach, describe, expect, it, vi } from 'vitest';
import { getEnv, resetEnvCacheForTest } from './env';

afterEach(() => {
  vi.unstubAllEnvs();
  resetEnvCacheForTest();
});

describe('getEnv', () => {
  it('parses valid development environment variables', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('APP_URL', 'http://localhost:3000');
    vi.stubEnv('DATABASE_URL', 'mysql://user:pass@127.0.0.1:3306/digital_catalog');
    vi.stubEnv('SESSION_SECRET', 'a'.repeat(32));
    vi.stubEnv('TRUST_PROXY', 'false');

    const env = getEnv();
    expect(env.APP_URL).toBe('http://localhost:3000');
    expect(env.TRUST_PROXY).toBe(false);
    expect(env.MAX_UPLOAD_BYTES).toBe(5_242_880);
  });

  it('rejects short SESSION_SECRET', () => {
    vi.stubEnv('APP_URL', 'http://localhost:3000');
    vi.stubEnv('DATABASE_URL', 'mysql://user:pass@127.0.0.1:3306/digital_catalog');
    vi.stubEnv('SESSION_SECRET', 'short-secret');

    expect(() => getEnv()).toThrow(/SESSION_SECRET/);
  });
});
