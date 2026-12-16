export interface UserRecord {
  id: string;
  businessId: string;
  username: string;
  passwordHash: string;
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
  lastSeenAt: Date | null;
}

export interface SessionWithUser {
  session: SessionRecord;
  user: UserRecord;
}

export interface AuthThrottleRecord {
  id: string;
  keyHash: string;
  attempts: number;
  windowStartedAt: Date;
  blockedUntil: Date | null;
  updatedAt: Date;
}

export interface CreateUserInput {
  businessId: string;
  username: string;
  passwordHash: string;
  isActive?: boolean;
}

export interface CreateSessionInput {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
}

export interface UpsertThrottleInput {
  keyHash: string;
  attempts: number;
  windowStartedAt: Date;
  blockedUntil: Date | null;
}
