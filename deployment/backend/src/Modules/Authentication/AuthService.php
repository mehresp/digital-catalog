<?php
declare(strict_types=1);

namespace DigitalCatalog\Modules\Authentication;

use DateTimeImmutable;
use DigitalCatalog\Infrastructure\Database\DateTimeHelper;
use DigitalCatalog\Infrastructure\Repositories\MysqlAuthRepository;
use DigitalCatalog\Shared\Errors\UnauthorizedError;
use DigitalCatalog\Shared\Logging\Logger;
use DigitalCatalog\Shared\Security\Csrf;
use DigitalCatalog\Shared\Security\Hmac;
use DigitalCatalog\Shared\Security\PasswordHasher;
use Throwable;

final class AuthService
{
    private readonly LoginRateLimiter $rateLimiter;

    public function __construct(
        private readonly MysqlAuthRepository $authRepo,
        private readonly string $sessionSecret,
        private readonly Logger $logger,
    ) {
        $this->rateLimiter = new LoginRateLimiter($authRepo, $sessionSecret);
    }

    /**
     * @return array{
     *   rawToken: string,
     *   expiresAt: DateTimeImmutable,
     *   csrfToken: string,
     *   user: array{id: string, username: string, businessId: string}
     * }
     */
    public function login(string $username, string $password, string $ip, ?DateTimeImmutable $now = null): array
    {
        $now ??= DateTimeHelper::now();
        $cleanUsername = trim($username);

        $this->rateLimiter->assertNotBlocked($ip, $cleanUsername, $now);

        $user = $this->authRepo->findUserByUsername($cleanUsername);
        $isPasswordValid =
            $user !== null &&
            ((bool) $user['isActive']) &&
            PasswordHasher::verify($password, (string) $user['passwordHash']);

        if ($user === null || !$isPasswordValid) {
            $this->rateLimiter->recordFailure($ip, $cleanUsername, $now);
            $this->logger->warn('Admin login failed', ['username' => $cleanUsername]);
            throw new UnauthorizedError('نام کاربری یا گذرواژه نادرست است.');
        }

        $rawToken = Hmac::generateSecureToken(32);
        $tokenHash = Hmac::hmacSha256Hex($this->sessionSecret, $rawToken);
        $expiresAt = DateTimeHelper::addMilliseconds($now, AuthConstants::SESSION_TTL_MS);

        $session = $this->authRepo->createSession((string) $user['id'], $tokenHash, $expiresAt);
        $this->authRepo->updateUserLastLogin((string) $user['id'], $now);
        $this->rateLimiter->recordSuccess($ip, $cleanUsername);

        $this->logger->info('Admin login succeeded', [
            'userId' => $user['id'],
            'username' => $user['username'],
        ]);

        return [
            'rawToken' => $rawToken,
            'expiresAt' => $expiresAt,
            'csrfToken' => Csrf::createToken($this->sessionSecret, (string) $session['id']),
            'user' => [
                'id' => (string) $user['id'],
                'username' => (string) $user['username'],
                'businessId' => (string) $user['businessId'],
            ],
        ];
    }

    /**
     * @return array{
     *   session: array<string, mixed>,
     *   user: array<string, mixed>,
     *   csrfToken: string
     * }|null
     */
    public function validateSession(string $rawToken, ?DateTimeImmutable $now = null): ?array
    {
        if ($rawToken === '' || strlen($rawToken) < 16) {
            return null;
        }

        $now ??= DateTimeHelper::now();
        $tokenHash = Hmac::hmacSha256Hex($this->sessionSecret, $rawToken);
        $found = $this->authRepo->findActiveSessionByTokenHash($tokenHash, $now);
        if ($found === null) {
            return null;
        }

        $lastSeen = $found['session']['lastSeenAt'] ?? null;
        $shouldTouch = true;
        if ($lastSeen instanceof DateTimeImmutable) {
            $elapsedMs = DateTimeHelper::toUnixMilliseconds($now) - DateTimeHelper::toUnixMilliseconds($lastSeen);
            $shouldTouch = $elapsedMs >= AuthConstants::SESSION_TOUCH_INTERVAL_MS;
        }

        if ($shouldTouch) {
            try {
                $this->authRepo->touchSessionLastSeen((string) $found['session']['id'], $now);
            } catch (Throwable) {
                // Non-critical metadata update
            }
        }

        return [
            'session' => $found['session'],
            'user' => $found['user'],
            'csrfToken' => Csrf::createToken($this->sessionSecret, (string) $found['session']['id']),
        ];
    }

    public function logout(string $rawToken): bool
    {
        if ($rawToken === '') {
            return false;
        }
        $tokenHash = Hmac::hmacSha256Hex($this->sessionSecret, $rawToken);
        return $this->authRepo->revokeSessionByTokenHash($tokenHash);
    }
}
