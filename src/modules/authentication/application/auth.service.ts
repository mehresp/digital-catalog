import { logger } from '@/infrastructure/logging/logger';
import { UnauthorizedError } from '@/shared/errors/domain-error';
import { createCsrfToken } from '@/shared/http/csrf';
import { generateSecureToken, hmacSha256Hex } from '@/shared/security/hmac';
import { verifyPassword } from '@/shared/security/password';
import type {
  AuthThrottleRepository,
  SessionRepository,
  UserRepository,
} from '../domain/auth.repository';
import type { SessionRecord, UserRecord } from '../domain/user';
import { SESSION_TOUCH_INTERVAL_MS, SESSION_TTL_MS } from './constants';
import { LoginRateLimiter } from './rate-limiter';

export interface LoginResult {
  rawToken: string;
  expiresAt: Date;
  csrfToken: string;
  user: {
    id: string;
    username: string;
    businessId: string;
  };
}

export interface ValidatedSession {
  session: SessionRecord;
  user: UserRecord;
  csrfToken: string;
}

export class AuthService {
  private readonly rateLimiter: LoginRateLimiter;

  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionRepository,
    authThrottles: AuthThrottleRepository,
    private readonly sessionSecret: string,
  ) {
    this.rateLimiter = new LoginRateLimiter(authThrottles, sessionSecret);
  }

  async login(input: {
    username: string;
    password: string;
    ip: string;
    now?: Date;
  }): Promise<LoginResult> {
    const now = input.now ?? new Date();
    const username = input.username.trim();

    await this.rateLimiter.assertNotBlocked(input.ip, username, now);

    const user = await this.users.findByUsername(username);
    const isPasswordValid =
      user != null && user.isActive && (await verifyPassword(input.password, user.passwordHash));

    if (!user || !isPasswordValid) {
      await this.rateLimiter.recordFailure(input.ip, username, now);
      logger.warn('Admin login failed', { username });
      throw new UnauthorizedError('نام کاربری یا گذرواژه نادرست است.');
    }

    const rawToken = generateSecureToken(32);
    const tokenHash = hmacSha256Hex(this.sessionSecret, rawToken);
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

    const session = await this.sessions.create({
      userId: user.id,
      tokenHash,
      expiresAt,
    });

    await Promise.all([
      this.users.updateLastLogin(user.id, now),
      this.rateLimiter.recordSuccess(input.ip, username),
    ]);

    logger.info('Admin login succeeded', { userId: user.id, username: user.username });

    return {
      rawToken,
      expiresAt,
      csrfToken: createCsrfToken(this.sessionSecret, session.id),
      user: {
        id: user.id,
        username: user.username,
        businessId: user.businessId,
      },
    };
  }

  async validateSession(
    rawToken: string,
    now: Date = new Date(),
  ): Promise<ValidatedSession | null> {
    if (!rawToken || rawToken.length < 16) {
      return null;
    }

    const tokenHash = hmacSha256Hex(this.sessionSecret, rawToken);
    const found = await this.sessions.findActiveByTokenHash(tokenHash, now);
    if (!found) {
      return null;
    }

    if (
      !found.session.lastSeenAt ||
      now.getTime() - found.session.lastSeenAt.getTime() >= SESSION_TOUCH_INTERVAL_MS
    ) {
      await this.sessions.touchLastSeen(found.session.id, now).catch(() => {
        // Non-critical metadata update
      });
    }

    return {
      session: found.session,
      user: found.user,
      csrfToken: createCsrfToken(this.sessionSecret, found.session.id),
    };
  }

  async logout(rawToken: string): Promise<boolean> {
    if (!rawToken) {
      return false;
    }
    const tokenHash = hmacSha256Hex(this.sessionSecret, rawToken);
    return this.sessions.revokeByTokenHash(tokenHash);
  }
}
