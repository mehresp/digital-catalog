<?php
declare(strict_types=1);

namespace DigitalCatalog\Modules\Authentication;

use DateTimeImmutable;
use DigitalCatalog\Infrastructure\Database\DateTimeHelper;
use DigitalCatalog\Infrastructure\Repositories\MysqlAuthRepository;
use DigitalCatalog\Shared\Errors\RateLimitError;
use DigitalCatalog\Shared\Security\Hmac;

final class ActionRateLimiter
{
    public function __construct(
        private readonly MysqlAuthRepository $authRepo,
        private readonly string $sessionSecret,
    ) {}

    public function consume(
        string $scope,
        string $actorId,
        int $maxRequests,
        int $windowMs,
        int $blockMs,
        ?DateTimeImmutable $now = null,
    ): void {
        $now ??= DateTimeHelper::now();
        $nowMs = DateTimeHelper::toUnixMilliseconds($now);
        $keyHash = Hmac::hmacSha256Hex($this->sessionSecret, "action:{$scope}:{$actorId}");
        $existing = $this->authRepo->findThrottleByKeyHash($keyHash);

        $blockedUntil = $existing['blockedUntil'] ?? null;
        if ($blockedUntil instanceof DateTimeImmutable) {
            $blockedMs = DateTimeHelper::toUnixMilliseconds($blockedUntil);
            if ($blockedMs > $nowMs) {
                $retryAfterSeconds = max(1, (int) ceil(($blockedMs - $nowMs) / 1000));
                throw new RateLimitError($retryAfterSeconds);
            }
        }

        $windowExpired = true;
        if ($existing !== null && ($existing['windowStartedAt'] ?? null) instanceof DateTimeImmutable) {
            $startedMs = DateTimeHelper::toUnixMilliseconds($existing['windowStartedAt']);
            $windowExpired = ($nowMs - $startedMs) > $windowMs;
        }

        $attempts = $windowExpired ? 1 : ((int) $existing['attempts'] + 1);
        $windowStartedAt = $windowExpired ? $now : $existing['windowStartedAt'];
        $nextBlockedUntil = $attempts > $maxRequests
            ? DateTimeHelper::addMilliseconds($now, $blockMs)
            : null;

        $this->authRepo->upsertThrottleAttempt($keyHash, $attempts, $windowStartedAt, $nextBlockedUntil);

        if ($nextBlockedUntil !== null) {
            throw new RateLimitError((int) ceil($blockMs / 1000));
        }
    }
}
