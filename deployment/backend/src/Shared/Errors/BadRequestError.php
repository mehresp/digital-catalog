<?php
declare(strict_types=1);

namespace DigitalCatalog\Shared\Errors;

final class BadRequestError extends DomainError
{
    /**
     * @param list<array{field?: string, message: string}> $details
     */
    public function __construct(string $message = 'ساختار درخواست نامعتبر است.', array $details = [])
    {
        parent::__construct('BAD_REQUEST', 400, $message, $details);
    }
}
