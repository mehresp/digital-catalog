<?php
declare(strict_types=1);

namespace DigitalCatalog\Infrastructure\Database;

use PDO;
use PDOStatement;
use Throwable;

final class PdoMysqlDatabase implements DatabaseInterface
{
    private int $transactionDepth = 0;

    public function __construct(private readonly PDO $pdo) {}

    public static function connect(string $host, int $port, string $dbName, string $user, string $pass): self
    {
        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $host, $port, $dbName);
        $pdo = new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_STRINGIFY_FETCHES => false,
        ]);

        $pdo->exec("SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci");
        $pdo->exec("SET time_zone = '+00:00'");

        return new self($pdo);
    }

    public function fetchAll(string $sql, array $params = []): array
    {
        $stmt = $this->prepareAndExecute($sql, $params);
        /** @var list<array<string, mixed>> $rows */
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
        return $rows;
    }

    public function fetchOne(string $sql, array $params = []): ?array
    {
        $stmt = $this->prepareAndExecute($sql, $params);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return is_array($row) ? $row : null;
    }

    public function execute(string $sql, array $params = []): int
    {
        $stmt = $this->prepareAndExecute($sql, $params);
        return $stmt->rowCount();
    }

    public function transaction(callable $callback): mixed
    {
        $isOuter = $this->transactionDepth === 0;
        if ($isOuter) {
            $this->pdo->beginTransaction();
        }
        $this->transactionDepth++;

        try {
            $result = $callback($this);
            $this->transactionDepth--;
            if ($isOuter) {
                $this->pdo->commit();
            }
            return $result;
        } catch (Throwable $e) {
            $this->transactionDepth--;
            if ($isOuter && $this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $e;
        }
    }

    public function driverName(): string
    {
        return 'pdo_' . (string) $this->pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
    }

    /**
     * @param list<mixed> $params
     */
    private function prepareAndExecute(string $sql, array $params): PDOStatement
    {
        $stmt = $this->pdo->prepare($sql);
        foreach ($params as $idx => $value) {
            $position = $idx + 1;
            if ($value === null) {
                $stmt->bindValue($position, null, PDO::PARAM_NULL);
            } elseif (is_bool($value)) {
                $stmt->bindValue($position, $value ? 1 : 0, PDO::PARAM_INT);
            } elseif (is_int($value)) {
                $stmt->bindValue($position, $value, PDO::PARAM_INT);
            } else {
                $stmt->bindValue($position, (string) $value, PDO::PARAM_STR);
            }
        }
        $stmt->execute();
        return $stmt;
    }
}
