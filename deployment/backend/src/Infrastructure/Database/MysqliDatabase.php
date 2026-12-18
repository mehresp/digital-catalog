<?php
declare(strict_types=1);

namespace DigitalCatalog\Infrastructure\Database;

use mysqli;
use RuntimeException;
use Throwable;

final class MysqliDatabase implements DatabaseInterface
{
    private int $transactionDepth = 0;

    public function __construct(private readonly mysqli $mysqli) {}

    public static function connect(string $host, int $port, string $dbName, string $user, string $pass): self
    {
        mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
        $conn = new mysqli($host, $user, $pass, $dbName, $port);
        $conn->set_charset('utf8mb4');
        $conn->query("SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci");
        $conn->query("SET time_zone = '+00:00'");

        return new self($conn);
    }

    public function fetchAll(string $sql, array $params = []): array
    {
        $stmt = $this->prepareAndExecute($sql, $params);
        $result = $stmt->get_result();
        if ($result === false) {
            throw new RuntimeException('خطا در دریافت نتایج دیتابیس.');
        }
        /** @var list<array<string, mixed>> $rows */
        $rows = $result->fetch_all(MYSQLI_ASSOC);
        $result->free();
        $stmt->close();
        return $rows;
    }

    public function fetchOne(string $sql, array $params = []): ?array
    {
        $rows = $this->fetchAll($sql, $params);
        return $rows[0] ?? null;
    }

    public function execute(string $sql, array $params = []): int
    {
        $stmt = $this->prepareAndExecute($sql, $params);
        $affected = $stmt->affected_rows;
        $stmt->close();
        return $affected;
    }

    public function transaction(callable $callback): mixed
    {
        $isOuter = $this->transactionDepth === 0;
        if ($isOuter) {
            $this->mysqli->begin_transaction();
        }
        $this->transactionDepth++;

        try {
            $result = $callback($this);
            $this->transactionDepth--;
            if ($isOuter) {
                $this->mysqli->commit();
            }
            return $result;
        } catch (Throwable $e) {
            $this->transactionDepth--;
            if ($isOuter) {
                $this->mysqli->rollback();
            }
            throw $e;
        }
    }

    public function driverName(): string
    {
        return 'mysqli';
    }

    /**
     * @param list<mixed> $params
     */
    private function prepareAndExecute(string $sql, array $params): \mysqli_stmt
    {
        $stmt = $this->mysqli->prepare($sql);
        $normalized = [];
        foreach ($params as $value) {
            if (is_bool($value)) {
                $normalized[] = $value ? 1 : 0;
            } else {
                $normalized[] = $value;
            }
        }
        $stmt->execute($normalized);
        return $stmt;
    }
}
