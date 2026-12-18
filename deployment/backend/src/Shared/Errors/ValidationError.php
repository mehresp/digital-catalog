<?php
declare(strict_types=1);

namespace DigitalCatalog\Shared\Errors;

final class ValidationError extends DomainError
{
    /**
     * @param list<array{field?: string, message: string}> $details
     */
    public function __construct(string $message, array $details = [])
    {
        parent::__construct('VALIDATION_ERROR', 422, $message, $details);
    }
}
