<?php
declare(strict_types=1);

namespace DigitalCatalog\Infrastructure\Repositories;

use DateTimeImmutable;
use DigitalCatalog\Infrastructure\Database\DatabaseInterface;
use DigitalCatalog\Infrastructure\Database\DateTimeHelper;
use DigitalCatalog\Infrastructure\Database\IdGenerator;
use DigitalCatalog\Shared\Errors\NotFoundError;

final class MysqlAuthRepository
{
    public function __construct(private readonly DatabaseInterface $db) {}

    /**
     * @return array<string, mixed>|null
     */
    public function findUserById(string $id): ?array
    {
        $row = $this->db->fetchOne(
            'SELECT id, businessId, username, passwordHash, isActive, lastLoginAt, createdAt, updatedAt
             FROM users WHERE id = ? LIMIT 1',
            [$id],
        );
        return $row !== null ? self::hydrateUser($row) : null;
    }

    /**
     * @return array<string, mixed>|null
     */
    public function findUserByUsername(string $username): ?array
    {
        $row = $this->db->fetchOne(
            'SELECT id, businessId, username, passwordHash, isActive, lastLoginAt, createdAt, updatedAt
             FROM users WHERE username = ? LIMIT 1',
            [$username],
        );
        return $row !== null ? self::hydrateUser($row) : null;
    }

    public function countUsers(): int
    {
        $row = $this->db->fetchOne('SELECT COUNT(*) AS cnt FROM users');
        return (int) ($row['cnt'] ?? 0);
    }

    /**
     * @return array<string, mixed>
     */
    public function createUser(string $businessId, string $username, string $passwordHash, bool $isActive = true): array
    {
        $id = IdGenerator::cuid();
        $now = DateTimeHelper::now();
        $nowSql = DateTimeHelper::toMysql($now);

        $this->db->execute(
            'INSERT INTO users (id, businessId, username, passwordHash, isActive, lastLoginAt, createdAt, updatedAt)
             VALUES (?, ?, ?, ?, ?, NULL, ?, ?)',
            [$id, $businessId, $username, $passwordHash, $isActive ? 1 : 0, $nowSql, $nowSql],
        );

        return $this->findUserById($id) ?? [
            'id' => $id,
            'businessId' => $businessId,
            'username' => $username,
            'passwordHash' => $passwordHash,
            'isActive' => $isActive,
            'lastLoginAt' => null,
            'createdAt' => $now,
            'updatedAt' => $now,
        ];
    }

    public function updateUserLastLogin(string $userId, DateTimeImmutable $at): void
    {
        $this->db->execute(
            'UPDATE users SET lastLoginAt = ?, updatedAt = ? WHERE id = ?',
            [DateTimeHelper::toMysql($at), DateTimeHelper::toMysql($at), $userId],
        );
    }

    public function updatePasswordAndRevokeSessions(string $userId, string $passwordHash): int
    {
        return $this->db->transaction(function (DatabaseInterface $tx) use ($userId, $passwordHash): int {
            $existing = $tx->fetchOne('SELECT id FROM users WHERE id = ? LIMIT 1', [$userId]);
            if ($existing === null) {
                throw new NotFoundError('کاربر مدیر موردنظر پیدا نشد.');
            }

            $nowSql = DateTimeHelper::toMysql(DateTimeHelper::now());
            $tx->execute(
                'UPDATE users SET passwordHash = ?, updatedAt = ? WHERE id = ?',
                [$passwordHash, $nowSql, $userId],
            );

            return $tx->execute('DELETE FROM sessions WHERE userId = ?', [$userId]);
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function createSession(string $userId, string $tokenHash, DateTimeImmutable $expiresAt): array
    {
        $id = IdGenerator::cuid();
        $now = DateTimeHelper::now();
        $nowSql = DateTimeHelper::toMysql($now);
        $expiresSql = DateTimeHelper::toMysql($expiresAt);

        $this->db->execute(
            'INSERT INTO sessions (id, userId, tokenHash, expiresAt, createdAt, lastSeenAt)
             VALUES (?, ?, ?, ?, ?, NULL)',
            [$id, $userId, $tokenHash, $expiresSql, $nowSql],
        );

        return [
            'id' => $id,
            'userId' => $userId,
            'tokenHash' => $tokenHash,
            'expiresAt' => $expiresAt,
            'createdAt' => $now,
            'lastSeenAt' => null,
        ];
    }

    /**
     * @return array{session: array<string, mixed>, user: array<string, mixed>}|null
     */
    public function findActiveSessionByTokenHash(string $tokenHash, DateTimeImmutable $now): ?array
    {
        $row = $this->db->fetchOne(
            'SELECT
                s.id AS s_id,
                s.userId AS s_userId,
                s.tokenHash AS s_tokenHash,
                s.expiresAt AS s_expiresAt,
                s.createdAt AS s_createdAt,
                s.lastSeenAt AS s_lastSeenAt,
                u.id AS u_id,
                u.businessId AS u_businessId,
                u.username AS u_username,
                u.passwordHash AS u_passwordHash,
                u.isActive AS u_isActive,
                u.lastLoginAt AS u_lastLoginAt,
                u.createdAt AS u_createdAt,
                u.updatedAt AS u_updatedAt
             FROM sessions s
             INNER JOIN users u ON u.id = s.userId
             WHERE s.tokenHash = ?
             LIMIT 1',
            [$tokenHash],
        );

        if ($row === null) {
            return null;
        }

        $expiresAt = DateTimeHelper::fromMysql((string) $row['s_expiresAt']);
        $userActive = (bool) (int) $row['u_isActive'];
        if ($expiresAt === null || $expiresAt <= $now || !$userActive) {
            return null;
        }

        return [
            'session' => [
                'id' => (string) $row['s_id'],
                'userId' => (string) $row['s_userId'],
                'tokenHash' => (string) $row['s_tokenHash'],
                'expiresAt' => $expiresAt,
                'createdAt' => DateTimeHelper::fromMysql((string) $row['s_createdAt']),
                'lastSeenAt' => DateTimeHelper::fromMysql($row['s_lastSeenAt'] !== null ? (string) $row['s_lastSeenAt'] : null),
            ],
            'user' => [
                'id' => (string) $row['u_id'],
                'businessId' => (string) $row['u_businessId'],
                'username' => (string) $row['u_username'],
                'passwordHash' => (string) $row['u_passwordHash'],
                'isActive' => $userActive,
                'lastLoginAt' => DateTimeHelper::fromMysql($row['u_lastLoginAt'] !== null ? (string) $row['u_lastLoginAt'] : null),
                'createdAt' => DateTimeHelper::fromMysql((string) $row['u_createdAt']),
                'updatedAt' => DateTimeHelper::fromMysql((string) $row['u_updatedAt']),
            ],
        ];
    }

    public function touchSessionLastSeen(string $sessionId, DateTimeImmutable $at): void
    {
        $this->db->execute(
            'UPDATE sessions SET lastSeenAt = ? WHERE id = ?',
            [DateTimeHelper::toMysql($at), $sessionId],
        );
    }

    public function revokeSessionByTokenHash(string $tokenHash): bool
    {
        $count = $this->db->execute('DELETE FROM sessions WHERE tokenHash = ?', [$tokenHash]);
        return $count > 0;
    }

    public function deleteExpiredSessions(DateTimeImmutable $now): int
    {
        return $this->db->execute('DELETE FROM sessions WHERE expiresAt <= ?', [DateTimeHelper::toMysql($now)]);
    }

    /**
     * @return array<string, mixed>|null
     */
    public function findThrottleByKeyHash(string $keyHash): ?array
    {
        $row = $this->db->fetchOne(
            'SELECT id, keyHash, attempts, windowStartedAt, blockedUntil, updatedAt
             FROM auth_throttles WHERE keyHash = ? LIMIT 1',
            [$keyHash],
        );
        if ($row === null) {
            return null;
        }

        return [
            'id' => (string) $row['id'],
            'keyHash' => (string) $row['keyHash'],
            'attempts' => (int) $row['attempts'],
            'windowStartedAt' => DateTimeHelper::fromMysql((string) $row['windowStartedAt']),
            'blockedUntil' => DateTimeHelper::fromMysql($row['blockedUntil'] !== null ? (string) $row['blockedUntil'] : null),
            'updatedAt' => DateTimeHelper::fromMysql((string) $row['updatedAt']),
        ];
    }

    public function upsertThrottleAttempt(
        string $keyHash,
        int $attempts,
        DateTimeImmutable $windowStartedAt,
        ?DateTimeImmutable $blockedUntil,
    ): void {
        $id = IdGenerator::cuid();
        $nowSql = DateTimeHelper::toMysql(DateTimeHelper::now());
        $windowSql = DateTimeHelper::toMysql($windowStartedAt);
        $blockedSql = $blockedUntil !== null ? DateTimeHelper::toMysql($blockedUntil) : null;

        $this->db->execute(
            'INSERT INTO auth_throttles (id, keyHash, attempts, windowStartedAt, blockedUntil, updatedAt)
             VALUES (?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
               attempts = VALUES(attempts),
               windowStartedAt = VALUES(windowStartedAt),
               blockedUntil = VALUES(blockedUntil),
               updatedAt = VALUES(updatedAt)',
            [$id, $keyHash, $attempts, $windowSql, $blockedSql, $nowSql],
        );
    }

    public function resetThrottleByKeyHash(string $keyHash): void
    {
        $this->db->execute('DELETE FROM auth_throttles WHERE keyHash = ?', [$keyHash]);
    }

    public function countStaleThrottles(DateTimeImmutable $cutoff, DateTimeImmutable $now): int
    {
        $row = $this->db->fetchOne(
            'SELECT COUNT(*) AS cnt FROM auth_throttles
             WHERE updatedAt < ? AND (blockedUntil IS NULL OR blockedUntil <= ?)',
            [DateTimeHelper::toMysql($cutoff), DateTimeHelper::toMysql($now)],
        );
        return (int) ($row['cnt'] ?? 0);
    }

    public function deleteStaleThrottles(DateTimeImmutable $cutoff, DateTimeImmutable $now): int
    {
        return $this->db->execute(
            'DELETE FROM auth_throttles
             WHERE updatedAt < ? AND (blockedUntil IS NULL OR blockedUntil <= ?)',
            [DateTimeHelper::toMysql($cutoff), DateTimeHelper::toMysql($now)],
        );
    }

    public function countExpiredSessions(DateTimeImmutable $now): int
    {
        $row = $this->db->fetchOne(
            'SELECT COUNT(*) AS cnt FROM sessions WHERE expiresAt <= ?',
            [DateTimeHelper::toMysql($now)],
        );
        return (int) ($row['cnt'] ?? 0);
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private static function hydrateUser(array $row): array
    {
        return [
            'id' => (string) $row['id'],
            'businessId' => (string) $row['businessId'],
            'username' => (string) $row['username'],
            'passwordHash' => (string) $row['passwordHash'],
            'isActive' => (bool) (int) $row['isActive'],
            'lastLoginAt' => DateTimeHelper::fromMysql($row['lastLoginAt'] !== null ? (string) $row['lastLoginAt'] : null),
            'createdAt' => DateTimeHelper::fromMysql((string) $row['createdAt']),
            'updatedAt' => DateTimeHelper::fromMysql((string) $row['updatedAt']),
        ];
    }
}
