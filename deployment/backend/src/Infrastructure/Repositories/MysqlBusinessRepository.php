<?php
declare(strict_types=1);

namespace DigitalCatalog\Infrastructure\Repositories;

use DigitalCatalog\Infrastructure\Database\DatabaseInterface;
use DigitalCatalog\Infrastructure\Database\DateTimeHelper;
use DigitalCatalog\Infrastructure\Database\IdGenerator;
use DigitalCatalog\Shared\Errors\NotFoundError;

final class MysqlBusinessRepository
{
    public function __construct(private readonly DatabaseInterface $db) {}

    public function countBusinesses(): int
    {
        $row = $this->db->fetchOne('SELECT COUNT(*) AS cnt FROM businesses');
        return (int) ($row['cnt'] ?? 0);
    }

    /**
     * @return array<string, mixed>|null
     */
    public function findById(string $id): ?array
    {
        $row = $this->db->fetchOne(
            self::baseSelectSql() . ' WHERE b.id = ? LIMIT 1',
            [$id],
        );
        return $row !== null ? self::hydrateBusinessWithSettings($row) : null;
    }

    /**
     * @return array<string, mixed>|null
     */
    public function findBySlug(string $slug): ?array
    {
        $row = $this->db->fetchOne(
            self::baseSelectSql() . ' WHERE b.slug = ? LIMIT 1',
            [$slug],
        );
        return $row !== null ? self::hydrateBusinessWithSettings($row) : null;
    }

    /**
     * @return array<string, mixed>|null
     */
    public function findActiveBySlug(string $slug): ?array
    {
        $row = $this->db->fetchOne(
            self::baseSelectSql() . ' WHERE b.slug = ? AND b.isActive = 1 LIMIT 1',
            [$slug],
        );
        return $row !== null ? self::hydrateBusinessWithSettings($row) : null;
    }

    /**
     * @return array<string, mixed>|null
     */
    public function findActivePrimary(): ?array
    {
        $row = $this->db->fetchOne(
            self::baseSelectSql() . ' WHERE b.isActive = 1 ORDER BY b.createdAt ASC, b.id ASC LIMIT 1',
        );
        return $row !== null ? self::hydrateBusinessWithSettings($row) : null;
    }

    /**
     * @param array<string, mixed> $input
     * @return array<string, mixed>
     */
    public function createWithSettings(array $input): array
    {
        return $this->db->transaction(function (DatabaseInterface $tx) use ($input): array {
            $businessId = IdGenerator::cuid();
            $settingsId = IdGenerator::cuid();
            $nowSql = DateTimeHelper::toMysql(DateTimeHelper::now());

            $tx->execute(
                'INSERT INTO businesses (id, name, slug, isActive, phone, address, website, logoMediaId, createdAt, updatedAt)
                 VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)',
                [
                    $businessId,
                    (string) $input['name'],
                    (string) $input['slug'],
                    ((bool) ($input['isActive'] ?? true)) ? 1 : 0,
                    $input['phone'] ?? null,
                    $input['address'] ?? null,
                    $input['website'] ?? null,
                    $nowSql,
                    $nowSql,
                ],
            );

            $tx->execute(
                'INSERT INTO business_settings (id, businessId, themeId, productLayout, updatedAt)
                 VALUES (?, ?, ?, ?, ?)',
                [
                    $settingsId,
                    $businessId,
                    (string) ($input['themeId'] ?? 'corporate'),
                    (string) ($input['productLayout'] ?? 'grid'),
                    $nowSql,
                ],
            );

            return $this->findById($businessId) ?? ['id' => $businessId];
        });
    }

    /**
     * @param array<string, mixed> $input
     * @return array<string, mixed>
     */
    public function update(string $businessId, array $input): array
    {
        return $this->db->transaction(function (DatabaseInterface $tx) use ($businessId, $input): array {
            $existing = $tx->fetchOne('SELECT id FROM businesses WHERE id = ? LIMIT 1', [$businessId]);
            if ($existing === null) {
                throw new NotFoundError('کسب‌وکار موردنظر پیدا نشد.');
            }

            if (array_key_exists('logoMediaId', $input) && $input['logoMediaId'] !== null) {
                $logo = $tx->fetchOne(
                    'SELECT id FROM media WHERE id = ? AND businessId = ? LIMIT 1',
                    [(string) $input['logoMediaId'], $businessId],
                );
                if ($logo === null) {
                    throw new NotFoundError('رسانه انتخاب‌شده برای لوگو متعلق به این کسب‌وکار نیست.');
                }
            }

            $sets = [];
            $params = [];
            foreach (['name', 'phone', 'address', 'website', 'logoMediaId'] as $field) {
                if (array_key_exists($field, $input)) {
                    $sets[] = "`{$field}` = ?";
                    $params[] = $input[$field];
                }
            }

            if ($sets !== []) {
                $sets[] = '`updatedAt` = ?';
                $params[] = DateTimeHelper::toMysql(DateTimeHelper::now());
                $params[] = $businessId;
                $tx->execute(
                    'UPDATE businesses SET ' . implode(', ', $sets) . ' WHERE id = ?',
                    $params,
                );
            }

            return $this->findById($businessId) ?? ['id' => $businessId];
        });
    }

    /**
     * @param array<string, mixed> $input
     */
    public function updateSettings(string $businessId, array $input): void
    {
        $this->db->transaction(function (DatabaseInterface $tx) use ($businessId, $input): void {
            $existing = $tx->fetchOne(
                'SELECT id, themeId, productLayout FROM business_settings WHERE businessId = ? LIMIT 1',
                [$businessId],
            );

            $nowSql = DateTimeHelper::toMysql(DateTimeHelper::now());
            if ($existing === null) {
                $tx->execute(
                    'INSERT INTO business_settings (id, businessId, themeId, productLayout, updatedAt)
                     VALUES (?, ?, ?, ?, ?)',
                    [
                        IdGenerator::cuid(),
                        $businessId,
                        (string) ($input['themeId'] ?? 'corporate'),
                        (string) ($input['productLayout'] ?? 'grid'),
                        $nowSql,
                    ],
                );
                return;
            }

            $nextTheme = array_key_exists('themeId', $input) ? (string) $input['themeId'] : (string) $existing['themeId'];
            $nextLayout = array_key_exists('productLayout', $input)
                ? (string) $input['productLayout']
                : (string) $existing['productLayout'];

            $tx->execute(
                'UPDATE business_settings SET themeId = ?, productLayout = ?, updatedAt = ? WHERE businessId = ?',
                [$nextTheme, $nextLayout, $nowSql, $businessId],
            );
        });
    }

    private static function baseSelectSql(): string
    {
        return 'SELECT
                b.id,
                b.name,
                b.slug,
                b.isActive,
                b.phone,
                b.address,
                b.website,
                b.logoMediaId,
                b.createdAt,
                b.updatedAt,
                s.id AS settings_id,
                s.themeId AS settings_themeId,
                s.productLayout AS settings_productLayout,
                s.updatedAt AS settings_updatedAt
            FROM businesses b
            LEFT JOIN business_settings s ON s.businessId = b.id';
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private static function hydrateBusinessWithSettings(array $row): array
    {
        $settings = null;
        if ($row['settings_id'] !== null) {
            $settings = [
                'id' => (string) $row['settings_id'],
                'businessId' => (string) $row['id'],
                'themeId' => (string) $row['settings_themeId'],
                'productLayout' => (string) $row['settings_productLayout'],
                'updatedAt' => DateTimeHelper::fromMysql((string) $row['settings_updatedAt']),
            ];
        }

        return [
            'id' => (string) $row['id'],
            'name' => (string) $row['name'],
            'slug' => (string) $row['slug'],
            'isActive' => (bool) (int) $row['isActive'],
            'phone' => $row['phone'] !== null ? (string) $row['phone'] : null,
            'address' => $row['address'] !== null ? (string) $row['address'] : null,
            'website' => $row['website'] !== null ? (string) $row['website'] : null,
            'logoMediaId' => $row['logoMediaId'] !== null ? (string) $row['logoMediaId'] : null,
            'createdAt' => DateTimeHelper::fromMysql((string) $row['createdAt']),
            'updatedAt' => DateTimeHelper::fromMysql((string) $row['updatedAt']),
            'settings' => $settings,
        ];
    }
}
