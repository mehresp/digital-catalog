<?php
declare(strict_types=1);

namespace DigitalCatalog\Shared\Errors;

final class PayloadTooLargeError extends DomainError
{
    public function __construct(string $message = 'حجم فایل ارسالی بیش از حد مجاز است.')
    {
        parent::__construct('PAYLOAD_TOO_LARGE', 413, $message);
    }
}
