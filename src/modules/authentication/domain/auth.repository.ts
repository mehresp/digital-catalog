import type {
  AuthThrottleRecord,
  CreateSessionInput,
  CreateUserInput,
  SessionRecord,
  SessionWithUser,
  UpsertThrottleInput,
  UserRecord,
} from './user';

export interface UserRepository {
  findById(id: string): Promise<UserRecord | null>;
  findByUsername(username: string): Promise<UserRecord | null>;
  create(input: CreateUserInput): Promise<UserRecord>;
  updatePasswordAndRevokeSessions(
    userId: string,
    passwordHash: string,
  ): Promise<{ revokedCount: number }>;
  setActiveAndRevokeSessions(
    userId: string,
    isActive: boolean,
  ): Promise<{ user: UserRecord; revokedCount: number }>;
  updateLastLogin(userId: string, at: Date): Promise<void>;
}

export interface SessionRepository {
  create(input: CreateSessionInput): Promise<SessionRecord>;
  findActiveByTokenHash(tokenHash: string, now?: Date): Promise<SessionWithUser | null>;
  touchLastSeen(sessionId: string, at: Date): Promise<void>;
  revokeByTokenHash(tokenHash: string): Promise<boolean>;
  revokeAllForUser(userId: string): Promise<number>;
  deleteExpired(now?: Date): Promise<number>;
}

export interface AuthThrottleRepository {
  findByKeyHash(keyHash: string): Promise<AuthThrottleRecord | null>;
  upsertAttempt(input: UpsertThrottleInput): Promise<AuthThrottleRecord>;
  resetByKeyHash(keyHash: string): Promise<void>;
  deleteExpired(cutoff: Date): Promise<number>;
}
