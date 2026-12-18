<?php
declare(strict_types=1);

namespace DigitalCatalog\Infrastructure\Database;

interface DatabaseInterface
{
    /**
     * @param list<mixed> $params
     * @return list<array<string, mixed>>
     */
    public function fetchAll(string $sql, array $params = []): array;

    /**
     * @param list<mixed> $params
     * @return array<string, mixed>|null
     */
    public function fetchOne(string $sql, array $params = []): ?array;

    /**
     * @param list<mixed> $params
     */
    public function execute(string $sql, array $params = []): int;

    /**
     * @template T
     * @param callable(DatabaseInterface): T $callback
     * @return T
     */
    public function transaction(callable $callback): mixed;

    public function driverName(): string;
}
