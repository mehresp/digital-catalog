<?php
declare(strict_types=1);

namespace DigitalCatalog\Modules\Authentication;

use DateTimeImmutable;
use DigitalCatalog\Infrastructure\Database\DateTimeHelper;
use DigitalCatalog\Infrastructure\Repositories\MysqlAuthRepository;
use DigitalCatalog\Shared\Errors\RateLimitError;
use DigitalCatalog\Shared\Security\Hmac;
use DigitalCatalog\Shared\Text\Utf8;

final class LoginRateLimiter
{
    public function __construct(
        private readonly MysqlAuthRepository $authRepo,
        private readonly string $sessionSecret,
    ) {}

    public function assertNotBlocked(string $ip, string $username, ?DateTimeImmutable $now = null): void
    {
        $now ??= DateTimeHelper::now();
        [$ipUserKey, $userKey] = $this->buildKeys($ip, $username);

        $ipUserRecord = $this->authRepo->findThrottleByKeyHash($ipUserKey);
        $userRecord = $this->authRepo->findThrottleByKeyHash($userKey);

        $nowMs = DateTimeHelper::toUnixMilliseconds($now);
        $latestMs = null;

        foreach ([$ipUserRecord, $userRecord] as $record) {
            $blockedUntil = $record['blockedUntil'] ?? null;
            if ($blockedUntil instanceof DateTimeImmutable) {
                $blockedMs = DateTimeHelper::toUnixMilliseconds($blockedUntil);
                if ($blockedMs > $nowMs && ($latestMs === null || $blockedMs > $latestMs)) {
                    $latestMs = $blockedMs;
                }
            }
        }

        if ($latestMs !== null) {
            $retryAfterSeconds = max(1, (int) ceil(($latestMs - $nowMs) / 1000));
            throw new RateLimitError(
                $retryAfterSeconds,
                'تعداد تلاش‌های ناموفق ورود بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.',
            );
        }
    }

    public function recordFailure(string $ip, string $username, ?DateTimeImmutable $now = null): void
    {
        $now ??= DateTimeHelper::now();
        [$ipUserKey, $userKey] = $this->buildKeys($ip, $username);
        $this->incrementBucket($ipUserKey, AuthConstants::LOGIN_IP_USER_MAX_ATTEMPTS, $now);
        $this->incrementBucket($userKey, AuthConstants::LOGIN_USER_MAX_ATTEMPTS, $now);
    }

    public function recordSuccess(string $ip, string $username): void
    {
        [$ipUserKey] = $this->buildKeys($ip, $username);
        $this->authRepo->resetThrottleByKeyHash($ipUserKey);
    }

    /**
     * @return array{0: string, 1: string}
     */
    private function buildKeys(string $ip, string $username): array
    {
        $normalizedUser = Utf8::strtolower(trim($username));
        return [
            Hmac::hmacSha256Hex($this->sessionSecret, "login:ip-user:{$ip}:{$normalizedUser}"),
            Hmac::hmacSha256Hex($this->sessionSecret, "login:user:{$normalizedUser}"),
        ];
    }

    private function incrementBucket(string $keyHash, int $maxAttempts, DateTimeImmutable $now): void
    {
        $existing = $this->authRepo->findThrottleByKeyHash($keyHash);
        $nowMs = DateTimeHelper::toUnixMilliseconds($now);

        $windowExpired = true;
        if ($existing !== null && ($existing['windowStartedAt'] ?? null) instanceof DateTimeImmutable) {
            $startedMs = DateTimeHelper::toUnixMilliseconds($existing['windowStartedAt']);
            $windowExpired = ($nowMs - $startedMs) > AuthConstants::LOGIN_THROTTLE_WINDOW_MS;
        }

        $attempts = $windowExpired ? 1 : ((int) $existing['attempts'] + 1);
        $windowStartedAt = $windowExpired ? $now : $existing['windowStartedAt'];
        $blockedUntil = $attempts >= $maxAttempts
            ? DateTimeHelper::addMilliseconds($now, AuthConstants::LOGIN_THROTTLE_BLOCK_MS)
            : null;

        $this->authRepo->upsertThrottleAttempt($keyHash, $attempts, $windowStartedAt, $blockedUntil);
    }
}
