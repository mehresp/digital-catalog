<?php
declare(strict_types=1);

namespace DigitalCatalog\Shared\Errors;

final class UnsupportedMediaTypeError extends DomainError
{
    public function __construct(string $message = 'فرمت یا نوع فایل پشتیبانی نمی‌شود.')
    {
        parent::__construct('UNSUPPORTED_MEDIA_TYPE', 415, $message);
    }
}
