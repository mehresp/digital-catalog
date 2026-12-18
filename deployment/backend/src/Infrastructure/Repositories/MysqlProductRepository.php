<?php
declare(strict_types=1);

namespace DigitalCatalog\Infrastructure\Repositories;

use DigitalCatalog\Infrastructure\Database\DatabaseInterface;
use DigitalCatalog\Infrastructure\Database\DateTimeHelper;
use DigitalCatalog\Infrastructure\Database\IdGenerator;
use DigitalCatalog\Shared\Errors\NotFoundError;
use DigitalCatalog\Shared\Errors\ValidationError;

final class MysqlProductRepository
{
    public function __construct(private readonly DatabaseInterface $db) {}

    /**
     * @return array<string, mixed>|null
     */
    public function findByIdForBusiness(string $id, string $businessId): ?array
    {
        $row = $this->db->fetchOne(
            'SELECT id, businessId, name, description, priceType, priceAmount, priceText, imageId, stockStatus, isActive, sortOrder, createdAt, updatedAt
             FROM products WHERE id = ? AND businessId = ? LIMIT 1',
            [$id, $businessId],
        );
        return $row !== null ? self::hydrateProduct($row) : null;
    }

    /**
     * @return array{items: list<array<string, mixed>>, total: int, page: int, pageSize: int}
     */
    public function listForBusiness(
        string $businessId,
        int $page = 1,
        int $pageSize = 50,
        string $sort = 'sortOrder',
    ): array {
        $safePage = max(1, $page);
        $safePageSize = min(100, max(1, $pageSize));
        $offset = ($safePage - 1) * $safePageSize;

        $orderClause = match ($sort) {
            'newest' => 'createdAt DESC, id DESC',
            'name' => 'name ASC, id ASC',
            default => 'sortOrder ASC, createdAt ASC, id ASC',
        };

        $rows = $this->db->fetchAll(
            "SELECT id, businessId, name, description, priceType, priceAmount, priceText, imageId, stockStatus, isActive, sortOrder, createdAt, updatedAt
             FROM products
             WHERE businessId = ?
             ORDER BY {$orderClause}
             LIMIT ? OFFSET ?",
            [$businessId, $safePageSize, $offset],
        );

        $countRow = $this->db->fetchOne(
            'SELECT COUNT(*) AS cnt FROM products WHERE businessId = ?',
            [$businessId],
        );

        $items = [];
        foreach ($rows as $row) {
            $items[] = self::hydrateProduct($row);
        }

        return [
            'items' => $items,
            'total' => (int) ($countRow['cnt'] ?? 0),
            'page' => $safePage,
            'pageSize' => $safePageSize,
        ];
    }

    /**
     * @return array{total: int, active: int, outOfStock: int}
     */
    public function getStats(string $businessId): array
    {
        $row = $this->db->fetchOne(
            "SELECT
                COUNT(*) AS total,
                COALESCE(SUM(CASE WHEN isActive = 1 THEN 1 ELSE 0 END), 0) AS activeCount,
                COALESCE(SUM(CASE WHEN stockStatus = 'OUT_OF_STOCK' THEN 1 ELSE 0 END), 0) AS outOfStockCount
             FROM products
             WHERE businessId = ?",
            [$businessId],
        );

        return [
            'total' => (int) ($row['total'] ?? 0),
            'active' => (int) ($row['activeCount'] ?? 0),
            'outOfStock' => (int) ($row['outOfStockCount'] ?? 0),
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function listActiveForCatalog(string $businessId): array
    {
        $rows = $this->db->fetchAll(
            'SELECT id, businessId, name, description, priceType, priceAmount, priceText, imageId, stockStatus, isActive, sortOrder, createdAt, updatedAt
             FROM products
             WHERE businessId = ? AND isActive = 1
             ORDER BY sortOrder ASC, createdAt ASC, id ASC',
            [$businessId],
        );

        $out = [];
        foreach ($rows as $row) {
            $out[] = self::hydrateProduct($row);
        }
        return $out;
    }

    /**
     * @param array<string, mixed> $input
     * @return array<string, mixed>
     */
    public function create(array $input): array
    {
        return $this->db->transaction(function (DatabaseInterface $tx) use ($input): array {
            $businessId = (string) $input['businessId'];
            $imageId = (string) $input['imageId'];

            $ownedMedia = $tx->fetchOne(
                'SELECT id FROM media WHERE id = ? AND businessId = ? LIMIT 1',
                [$imageId, $businessId],
            );
            if ($ownedMedia === null) {
                throw new NotFoundError('تصویر انتخاب‌شده متعلق به این کسب‌وکار نیست.');
            }

            $id = IdGenerator::cuid();
            $nowSql = DateTimeHelper::toMysql(DateTimeHelper::now());

            $tx->execute(
                'INSERT INTO products (id, businessId, name, description, priceType, priceAmount, priceText, imageId, stockStatus, isActive, sortOrder, createdAt, updatedAt)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    $id,
                    $businessId,
                    (string) $input['name'],
                    $input['description'] ?? null,
                    (string) $input['priceType'],
                    $input['priceAmount'] ?? null,
                    $input['priceText'] ?? null,
                    $imageId,
                    (string) ($input['stockStatus'] ?? 'AVAILABLE'),
                    ((bool) ($input['isActive'] ?? true)) ? 1 : 0,
                    (int) ($input['sortOrder'] ?? 0),
                    $nowSql,
                    $nowSql,
                ],
            );

            return $this->findByIdForBusiness($id, $businessId) ?? ['id' => $id];
        });
    }

    /**
     * @param array<string, mixed> $input
     * @return array<string, mixed>
     */
    public function update(string $id, string $businessId, array $input): array
    {
        return $this->db->transaction(function (DatabaseInterface $tx) use ($id, $businessId, $input): array {
            $existing = $tx->fetchOne(
                'SELECT id FROM products WHERE id = ? AND businessId = ? LIMIT 1',
                [$id, $businessId],
            );
            if ($existing === null) {
                throw new NotFoundError('محصول موردنظر پیدا نشد.');
            }

            if (array_key_exists('imageId', $input)) {
                $ownedMedia = $tx->fetchOne(
                    'SELECT id FROM media WHERE id = ? AND businessId = ? LIMIT 1',
                    [(string) $input['imageId'], $businessId],
                );
                if ($ownedMedia === null) {
                    throw new NotFoundError('تصویر انتخاب‌شده متعلق به این کسب‌وکار نیست.');
                }
            }

            $sets = [];
            $params = [];
            foreach (['name', 'description', 'priceType', 'priceAmount', 'priceText', 'imageId', 'stockStatus'] as $field) {
                if (array_key_exists($field, $input)) {
                    $sets[] = "`{$field}` = ?";
                    $params[] = $input[$field];
                }
            }
            if (array_key_exists('isActive', $input)) {
                $sets[] = '`isActive` = ?';
                $params[] = ((bool) $input['isActive']) ? 1 : 0;
            }
            if (array_key_exists('sortOrder', $input)) {
                $sets[] = '`sortOrder` = ?';
                $params[] = (int) $input['sortOrder'];
            }

            if ($sets !== []) {
                $sets[] = '`updatedAt` = ?';
                $params[] = DateTimeHelper::toMysql(DateTimeHelper::now());
                $params[] = $id;
                $params[] = $businessId;
                $tx->execute(
                    'UPDATE products SET ' . implode(', ', $sets) . ' WHERE id = ? AND businessId = ?',
                    $params,
                );
            }

            return $this->findByIdForBusiness($id, $businessId) ?? ['id' => $id];
        });
    }

    /**
     * @return array{deleted: bool, imageId: ?string}
     */
    public function delete(string $id, string $businessId): array
    {
        return $this->db->transaction(function (DatabaseInterface $tx) use ($id, $businessId): array {
            $existing = $tx->fetchOne(
                'SELECT id, imageId FROM products WHERE id = ? AND businessId = ? LIMIT 1',
                [$id, $businessId],
            );
            if ($existing === null) {
                return ['deleted' => false, 'imageId' => null];
            }

            $tx->execute('DELETE FROM products WHERE id = ? AND businessId = ?', [$id, $businessId]);
            return ['deleted' => true, 'imageId' => (string) $existing['imageId']];
        });
    }

    /**
     * @param list<array{id: string, sortOrder: int}> $items
     */
    public function reorderInTransaction(string $businessId, array $items): void
    {
        if ($items === []) {
            throw new ValidationError('فهرست مرتب‌سازی نمی‌تواند خالی باشد.');
        }

        $seenIds = [];
        foreach ($items as $item) {
            $id = $item['id'];
            if (isset($seenIds[$id])) {
                throw new ValidationError('شناسه محصول در فهرست مرتب‌سازی تکراری است.');
            }
            $seenIds[$id] = true;
            if ($item['sortOrder'] < 0) {
                throw new ValidationError('مقدار sortOrder باید عدد صحیح غیرمنفی باشد.');
            }
        }

        $ids = array_keys($seenIds);
        $this->db->transaction(function (DatabaseInterface $tx) use ($businessId, $items, $ids): void {
            $placeholders = implode(', ', array_fill(0, count($ids), '?'));
            $ownedRows = $tx->fetchAll(
                "SELECT id FROM products WHERE businessId = ? AND id IN ({$placeholders})",
                array_merge([$businessId], $ids),
            );
            if (count($ownedRows) !== count($ids)) {
                throw new NotFoundError('یک یا چند محصول در کسب‌وکار جاری یافت نشد.');
            }

            $nowSql = DateTimeHelper::toMysql(DateTimeHelper::now());
            foreach ($items as $item) {
                $tx->execute(
                    'UPDATE products SET sortOrder = ?, updatedAt = ? WHERE id = ? AND businessId = ?',
                    [$item['sortOrder'], $nowSql, $item['id'], $businessId],
                );
            }
        });
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private static function hydrateProduct(array $row): array
    {
        return [
            'id' => (string) $row['id'],
            'businessId' => (string) $row['businessId'],
            'name' => (string) $row['name'],
            'description' => $row['description'] !== null ? (string) $row['description'] : null,
            'priceType' => (string) $row['priceType'],
            'priceAmount' => $row['priceAmount'] !== null ? (string) $row['priceAmount'] : null,
            'priceText' => $row['priceText'] !== null ? (string) $row['priceText'] : null,
            'imageId' => (string) $row['imageId'],
            'stockStatus' => (string) $row['stockStatus'],
            'isActive' => (bool) (int) $row['isActive'],
            'sortOrder' => (int) $row['sortOrder'],
            'createdAt' => DateTimeHelper::fromMysql((string) $row['createdAt']),
            'updatedAt' => DateTimeHelper::fromMysql((string) $row['updatedAt']),
        ];
    }
}
