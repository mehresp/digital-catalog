import type { PrismaClient } from '@prisma/client';
import type {
  AuthThrottleRecord,
  AuthThrottleRepository,
  CreateSessionInput,
  CreateUserInput,
  SessionRecord,
  SessionRepository,
  SessionWithUser,
  UpsertThrottleInput,
  UserRecord,
  UserRepository,
} from '@/modules/authentication';
import { NotFoundError } from '@/shared/errors/domain-error';

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async findByUsername(username: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { username } });
  }

  async create(input: CreateUserInput): Promise<UserRecord> {
    return this.prisma.user.create({
      data: {
        businessId: input.businessId,
        username: input.username,
        passwordHash: input.passwordHash,
        isActive: input.isActive ?? true,
      },
    });
  }

  async updatePasswordAndRevokeSessions(
    userId: string,
    passwordHash: string,
  ): Promise<{ revokedCount: number }> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true },
      });
      if (!existing) {
        throw new NotFoundError('کاربر مدیر موردنظر پیدا نشد.');
      }

      await tx.user.update({
        where: { id: userId },
        data: { passwordHash },
      });

      const deleted = await tx.session.deleteMany({
        where: { userId },
      });

      return { revokedCount: deleted.count };
    });
  }

  async setActiveAndRevokeSessions(
    userId: string,
    isActive: boolean,
  ): Promise<{ user: UserRecord; revokedCount: number }> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true },
      });
      if (!existing) {
        throw new NotFoundError('کاربر مدیر موردنظر پیدا نشد.');
      }

      const user = await tx.user.update({
        where: { id: userId },
        data: { isActive },
      });

      const deleted = !isActive
        ? await tx.session.deleteMany({ where: { userId } })
        : { count: 0 };

      return { user, revokedCount: deleted.count };
    });
  }

  async updateLastLogin(userId: string, at: Date): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { lastLoginAt: at },
    });
  }
}

export class PrismaSessionRepository implements SessionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(input: CreateSessionInput): Promise<SessionRecord> {
    return this.prisma.session.create({
      data: {
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
      },
    });
  }

  async findActiveByTokenHash(
    tokenHash: string,
    now: Date = new Date(),
  ): Promise<SessionWithUser | null> {
    const record = await this.prisma.session.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!record || record.expiresAt <= now || !record.user.isActive) {
      return null;
    }

    const { user, ...session } = record;
    return { session, user };
  }

  async touchLastSeen(sessionId: string, at: Date): Promise<void> {
    await this.prisma.session.update({
      where: { id: sessionId },
      data: { lastSeenAt: at },
    });
  }

  async revokeByTokenHash(tokenHash: string): Promise<boolean> {
    const deleted = await this.prisma.session.deleteMany({
      where: { tokenHash },
    });
    return deleted.count > 0;
  }

  async revokeAllForUser(userId: string): Promise<number> {
    const deleted = await this.prisma.session.deleteMany({
      where: { userId },
    });
    return deleted.count;
  }

  async deleteExpired(now: Date = new Date()): Promise<number> {
    const deleted = await this.prisma.session.deleteMany({
      where: { expiresAt: { lte: now } },
    });
    return deleted.count;
  }
}

export class PrismaAuthThrottleRepository implements AuthThrottleRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByKeyHash(keyHash: string): Promise<AuthThrottleRecord | null> {
    return this.prisma.authThrottle.findUnique({ where: { keyHash } });
  }

  async upsertAttempt(input: UpsertThrottleInput): Promise<AuthThrottleRecord> {
    return this.prisma.authThrottle.upsert({
      where: { keyHash: input.keyHash },
      update: {
        attempts: input.attempts,
        windowStartedAt: input.windowStartedAt,
        blockedUntil: input.blockedUntil,
      },
      create: {
        keyHash: input.keyHash,
        attempts: input.attempts,
        windowStartedAt: input.windowStartedAt,
        blockedUntil: input.blockedUntil,
      },
    });
  }

  async resetByKeyHash(keyHash: string): Promise<void> {
    await this.prisma.authThrottle.deleteMany({ where: { keyHash } });
  }

  async deleteExpired(cutoff: Date): Promise<number> {
    const deleted = await this.prisma.authThrottle.deleteMany({
      where: {
        updatedAt: { lt: cutoff },
        OR: [{ blockedUntil: null }, { blockedUntil: { lte: cutoff } }],
      },
    });
    return deleted.count;
  }
}
