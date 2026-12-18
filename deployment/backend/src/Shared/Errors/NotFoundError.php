<?php
declare(strict_types=1);

namespace DigitalCatalog\Shared\Errors;

final class NotFoundError extends DomainError
{
    public function __construct(string $message = 'منبع موردنظر پیدا نشد.')
    {
        parent::__construct('NOT_FOUND', 404, $message);
    }
}
