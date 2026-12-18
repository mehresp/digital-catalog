<?php
declare(strict_types=1);

namespace DigitalCatalog\Shared\Errors;

final class ForbiddenError extends DomainError
{
    public function __construct(string $message = 'دسترسی مجاز نیست.', string $errorCode = 'FORBIDDEN')
    {
        parent::__construct($errorCode, 403, $message);
    }
}
