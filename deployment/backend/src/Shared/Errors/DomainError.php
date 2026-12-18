<?php
declare(strict_types=1);

namespace DigitalCatalog\Shared\Errors;

use RuntimeException;

class DomainError extends RuntimeException
{
    /**
     * @param list<array{field?: string, message: string}> $details
     */
    public function __construct(
        public readonly string $errorCode,
        public readonly int $statusCode,
        string $message,
        public readonly array $details = [],
    ) {
        parent::__construct($message, $statusCode);
    }
}
