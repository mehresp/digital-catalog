import type { AuthThrottleRepository } from '../domain/auth.repository';
import { RateLimitError } from '@/shared/errors/domain-error';
import { hmacSha256Hex } from '@/shared/security/hmac';
import {
  LOGIN_IP_USER_MAX_ATTEMPTS,
  LOGIN_THROTTLE_BLOCK_MS,
  LOGIN_THROTTLE_WINDOW_MS,
  LOGIN_USER_MAX_ATTEMPTS,
} from './constants';

export class LoginRateLimiter {
  constructor(
    private readonly throttleRepo: AuthThrottleRepository,
    private readonly sessionSecret: string,
  ) {}

  private buildKeys(ip: string, username: string) {
    const normalizedUser = username.trim().toLowerCase();
    return {
      ipUserKey: hmacSha256Hex(this.sessionSecret, `login:ip-user:${ip}:${normalizedUser}`),
      userKey: hmacSha256Hex(this.sessionSecret, `login:user:${normalizedUser}`),
    };
  }

  async assertNotBlocked(ip: string, username: string, now: Date = new Date()): Promise<void> {
    const { ipUserKey, userKey } = this.buildKeys(ip, username);
    const [ipUserRecord, userRecord] = await Promise.all([
      this.throttleRepo.findByKeyHash(ipUserKey),
      this.throttleRepo.findByKeyHash(userKey),
    ]);

    const blockedUntilCandidates = [ipUserRecord?.blockedUntil, userRecord?.blockedUntil].filter(
      (dt): dt is Date => dt != null && dt.getTime() > now.getTime(),
    );

    if (blockedUntilCandidates.length > 0) {
      const latestMs = Math.max(...blockedUntilCandidates.map((dt) => dt.getTime()));
      const retryAfterSeconds = Math.max(1, Math.ceil((latestMs - now.getTime()) / 1000));
      throw new RateLimitError(
        retryAfterSeconds,
        'تعداد تلاش‌های ناموفق ورود بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.',
      );
    }
  }

  async recordFailure(ip: string, username: string, now: Date = new Date()): Promise<void> {
    const { ipUserKey, userKey } = this.buildKeys(ip, username);
    await Promise.all([
      this.incrementBucket(ipUserKey, LOGIN_IP_USER_MAX_ATTEMPTS, now),
      this.incrementBucket(userKey, LOGIN_USER_MAX_ATTEMPTS, now),
    ]);
  }

  async recordSuccess(ip: string, username: string): Promise<void> {
    const { ipUserKey } = this.buildKeys(ip, username);
    await this.throttleRepo.resetByKeyHash(ipUserKey);
  }

  private async incrementBucket(keyHash: string, maxAttempts: number, now: Date): Promise<void> {
    const existing = await this.throttleRepo.findByKeyHash(keyHash);
    const windowExpired =
      !existing || now.getTime() - existing.windowStartedAt.getTime() > LOGIN_THROTTLE_WINDOW_MS;

    const attempts = windowExpired ? 1 : existing.attempts + 1;
    const windowStartedAt = windowExpired ? now : existing.windowStartedAt;
    const blockedUntil =
      attempts >= maxAttempts ? new Date(now.getTime() + LOGIN_THROTTLE_BLOCK_MS) : null;

    await this.throttleRepo.upsertAttempt({
      keyHash,
      attempts,
      windowStartedAt,
      blockedUntil,
    });
  }
}

export class ActionRateLimiter {
  constructor(
    private readonly throttleRepo: AuthThrottleRepository,
    private readonly sessionSecret: string,
  ) {}

  async consume(
    scope: string,
    actorId: string,
    maxRequests: number,
    windowMs: number,
    blockMs: number,
    now: Date = new Date(),
  ): Promise<void> {
    const keyHash = hmacSha256Hex(this.sessionSecret, `action:${scope}:${actorId}`);
    const existing = await this.throttleRepo.findByKeyHash(keyHash);

    if (existing?.blockedUntil && existing.blockedUntil.getTime() > now.getTime()) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((existing.blockedUntil.getTime() - now.getTime()) / 1000),
      );
      throw new RateLimitError(retryAfterSeconds);
    }

    const windowExpired =
      !existing || now.getTime() - existing.windowStartedAt.getTime() > windowMs;
    const attempts = windowExpired ? 1 : existing.attempts + 1;
    const windowStartedAt = windowExpired ? now : existing.windowStartedAt;
    const blockedUntil = attempts > maxRequests ? new Date(now.getTime() + blockMs) : null;

    await this.throttleRepo.upsertAttempt({
      keyHash,
      attempts,
      windowStartedAt,
      blockedUntil,
    });

    if (blockedUntil) {
      throw new RateLimitError(Math.ceil(blockMs / 1000));
    }
  }
}
