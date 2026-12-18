<?php
declare(strict_types=1);

namespace DigitalCatalog\Shared\Errors;

final class ConflictError extends DomainError
{
    public function __construct(string $message = 'تعارض در داده‌های درخواستی وجود دارد.')
    {
        parent::__construct('CONFLICT', 409, $message);
    }
}
