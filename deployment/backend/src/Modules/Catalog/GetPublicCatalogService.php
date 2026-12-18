<?php
declare(strict_types=1);

namespace DigitalCatalog\Modules\Catalog;

use DigitalCatalog\Infrastructure\Repositories\MysqlBusinessRepository;
use DigitalCatalog\Infrastructure\Repositories\MysqlMediaRepository;
use DigitalCatalog\Infrastructure\Repositories\MysqlProductRepository;
use DigitalCatalog\Infrastructure\Storage\LocalPersistentMediaStorage;
use DigitalCatalog\Modules\BusinessSettings\ThemeCatalogMeta;

final class GetPublicCatalogService
{
    public function __construct(
        private readonly MysqlBusinessRepository $businessRepo,
        private readonly MysqlProductRepository $productRepo,
        private readonly MysqlMediaRepository $mediaRepo,
        private readonly LocalPersistentMediaStorage $storage,
    ) {}

    public function getPrimaryActiveSlug(): ?string
    {
        $primary = $this->businessRepo->findActivePrimary();
        return $primary !== null ? (string) $primary['slug'] : null;
    }

    /**
     * @return array<string, mixed>|null
     */
    public function getBySlug(string $slug): ?array
    {
        $normalizedSlug = trim($slug);
        if ($normalizedSlug === '') {
            return null;
        }

        $business = $this->businessRepo->findActiveBySlug($normalizedSlug);
        if ($business === null) {
            return null;
        }

        $businessId = (string) $business['id'];
        $activeProducts = $this->productRepo->listActiveForCatalog($businessId);

        $logoMedia = null;
        if (!empty($business['logoMediaId'])) {
            $logoMedia = $this->mediaRepo->findByIdForBusiness((string) $business['logoMediaId'], $businessId);
        }

        $imageIds = [];
        foreach ($activeProducts as $p) {
            $imageIds[] = (string) $p['imageId'];
        }
        $imageMap = $this->mediaRepo->findManyByIdsForBusiness($imageIds, $businessId);

        $products = [];
        foreach ($activeProducts as $product) {
            $media = $imageMap[(string) $product['imageId']] ?? null;
            if ($media === null) {
                continue;
            }

            if ($product['priceType'] === 'FIXED') {
                $price = [
                    'type' => 'FIXED',
                    'amount' => (string) ($product['priceAmount'] ?? '0'),
                    'currencyLabel' => 'تومان',
                    'text' => null,
                ];
            } else {
                $price = [
                    'type' => 'CUSTOM',
                    'amount' => null,
                    'currencyLabel' => null,
                    'text' => (string) ($product['priceText'] ?? ''),
                ];
            }

            $products[] = [
                'id' => (string) $product['id'],
                'name' => (string) $product['name'],
                'description' => $product['description'],
                'image' => [
                    'url' => $this->storage->getPublicUrl((string) $media['storageKey']),
                    'width' => (int) $media['width'],
                    'height' => (int) $media['height'],
                ],
                'price' => $price,
                'stockStatus' => (string) $product['stockStatus'],
            ];
        }

        $settings = is_array($business['settings']) ? $business['settings'] : null;
        $themeId = $settings !== null && is_string($settings['themeId'])
            ? $settings['themeId']
            : ThemeCatalogMeta::DEFAULT_THEME_ID;
        $productLayout = ProductLayoutMeta::normalize(
            $settings !== null && is_string($settings['productLayout']) ? $settings['productLayout'] : null,
        );

        return [
            'business' => [
                'name' => (string) $business['name'],
                'slug' => (string) $business['slug'],
                'logoUrl' => $logoMedia !== null
                    ? $this->storage->getPublicUrl((string) $logoMedia['storageKey'])
                    : null,
                'phone' => $business['phone'],
                'address' => $business['address'],
                'website' => $business['website'],
            ],
            'themeId' => $themeId,
            'productLayout' => $productLayout,
            'products' => $products,
        ];
    }
}
