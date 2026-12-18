<?php
declare(strict_types=1);

namespace DigitalCatalog\Infrastructure\Repositories;

use DateTimeImmutable;
use DigitalCatalog\Infrastructure\Database\DatabaseInterface;
use DigitalCatalog\Infrastructure\Database\DateTimeHelper;
use DigitalCatalog\Infrastructure\Database\IdGenerator;

final class MysqlMediaRepository
{
    public function __construct(private readonly DatabaseInterface $db) {}

    /**
     * @return array<string, mixed>|null
     */
    public function findByIdForBusiness(string $id, string $businessId): ?array
    {
        $row = $this->db->fetchOne(
            'SELECT id, businessId, storageKey, provider, mimeType, sizeBytes, width, height, createdAt
             FROM media WHERE id = ? AND businessId = ? LIMIT 1',
            [$id, $businessId],
        );
        return $row !== null ? self::hydrateMedia($row) : null;
    }

    /**
     * @param list<string> $ids
     * @return array<string, array<string, mixed>> Map of id -> media record
     */
    public function findManyByIdsForBusiness(array $ids, string $businessId): array
    {
        if ($ids === []) {
            return [];
        }

        $uniqueIds = array_values(array_unique($ids));
        $placeholders = implode(', ', array_fill(0, count($uniqueIds), '?'));
        $params = array_merge([$businessId], $uniqueIds);

        $rows = $this->db->fetchAll(
            "SELECT id, businessId, storageKey, provider, mimeType, sizeBytes, width, height, createdAt
             FROM media WHERE businessId = ? AND id IN ({$placeholders})",
            $params,
        );

        $map = [];
        foreach ($rows as $row) {
            $hydrated = self::hydrateMedia($row);
            $map[(string) $hydrated['id']] = $hydrated;
        }
        return $map;
    }

    /**
     * @return array<string, mixed>
     */
    public function create(
        string $businessId,
        string $storageKey,
        string $provider,
        string $mimeType,
        int $sizeBytes,
        int $width,
        int $height,
    ): array {
        $id = IdGenerator::cuid();
        $now = DateTimeHelper::now();
        $nowSql = DateTimeHelper::toMysql($now);

        $this->db->execute(
            'INSERT INTO media (id, businessId, storageKey, provider, mimeType, sizeBytes, width, height, createdAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [$id, $businessId, $storageKey, $provider, $mimeType, $sizeBytes, $width, $height, $nowSql],
        );

        return [
            'id' => $id,
            'businessId' => $businessId,
            'storageKey' => $storageKey,
            'provider' => $provider,
            'mimeType' => $mimeType,
            'sizeBytes' => $sizeBytes,
            'width' => $width,
            'height' => $height,
            'createdAt' => $now,
        ];
    }

    /**
     * @return array{deleted: bool, storageKey: ?string}
     */
    public function deleteIfUnreferenced(string $id, string $businessId): array
    {
        return $this->db->transaction(function (DatabaseInterface $tx) use ($id, $businessId): array {
            $media = $tx->fetchOne(
                'SELECT id, storageKey FROM media WHERE id = ? AND businessId = ? LIMIT 1',
                [$id, $businessId],
            );
            if ($media === null) {
                return ['deleted' => false, 'storageKey' => null];
            }

            $prodRef = $tx->fetchOne(
                'SELECT COUNT(*) AS cnt FROM products WHERE imageId = ? AND businessId = ?',
                [$id, $businessId],
            );
            $logoRef = $tx->fetchOne(
                'SELECT COUNT(*) AS cnt FROM businesses WHERE id = ? AND logoMediaId = ?',
                [$businessId, $id],
            );

            $refCount = (int) ($prodRef['cnt'] ?? 0) + (int) ($logoRef['cnt'] ?? 0);
            if ($refCount > 0) {
                return ['deleted' => false, 'storageKey' => (string) $media['storageKey']];
            }

            $tx->execute('DELETE FROM media WHERE id = ?', [$id]);
            return ['deleted' => true, 'storageKey' => (string) $media['storageKey']];
        });
    }

    /**
     * @return list<array{id: string, storageKey: string}>
     */
    public function findOrphansOlderThan(DateTimeImmutable $cutoff): array
    {
        $rows = $this->db->fetchAll(
            'SELECT m.id, m.storageKey
             FROM media m
             WHERE m.createdAt < ?
               AND NOT EXISTS (SELECT 1 FROM products p WHERE p.imageId = m.id)
               AND NOT EXISTS (SELECT 1 FROM businesses b WHERE b.logoMediaId = m.id)',
            [DateTimeHelper::toMysql($cutoff)],
        );

        $out = [];
        foreach ($rows as $row) {
            $out[] = [
                'id' => (string) $row['id'],
                'storageKey' => (string) $row['storageKey'],
            ];
        }
        return $out;
    }

    public function deleteOrphanById(string $id): bool
    {
        return $this->db->transaction(function (DatabaseInterface $tx) use ($id): bool {
            $prodRef = $tx->fetchOne('SELECT COUNT(*) AS cnt FROM products WHERE imageId = ?', [$id]);
            $logoRef = $tx->fetchOne('SELECT COUNT(*) AS cnt FROM businesses WHERE logoMediaId = ?', [$id]);
            if ((int) ($prodRef['cnt'] ?? 0) + (int) ($logoRef['cnt'] ?? 0) > 0) {
                return false;
            }
            $affected = $tx->execute('DELETE FROM media WHERE id = ?', [$id]);
            return $affected > 0;
        });
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private static function hydrateMedia(array $row): array
    {
        return [
            'id' => (string) $row['id'],
            'businessId' => (string) $row['businessId'],
            'storageKey' => (string) $row['storageKey'],
            'provider' => (string) $row['provider'],
            'mimeType' => (string) $row['mimeType'],
            'sizeBytes' => (int) $row['sizeBytes'],
            'width' => (int) $row['width'],
            'height' => (int) $row['height'],
            'createdAt' => DateTimeHelper::fromMysql((string) $row['createdAt']),
        ];
    }
}
