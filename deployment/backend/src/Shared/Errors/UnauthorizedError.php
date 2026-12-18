<?php
declare(strict_types=1);

namespace DigitalCatalog\Shared\Errors;

final class UnauthorizedError extends DomainError
{
    public function __construct(string $message = 'احراز هویت معتبر لازم است.')
    {
        parent::__construct('UNAUTHORIZED', 401, $message);
    }
}
