<?php
declare(strict_types=1);

namespace DigitalCatalog\Shared\Errors;

final class RateLimitError extends DomainError
{
    public readonly int $retryAfterSeconds;

    public function __construct(
        int|float $retryAfterSeconds,
        string $message = 'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.',
    ) {
        parent::__construct('RATE_LIMITED', 429, $message);
        $this->retryAfterSeconds = max(1, (int) ceil((float) $retryAfterSeconds));
    }
}
