<?php
declare(strict_types=1);

namespace DigitalCatalog\Modules\BusinessSettings;

use DigitalCatalog\Infrastructure\Repositories\MysqlBusinessRepository;
use DigitalCatalog\Infrastructure\Repositories\MysqlMediaRepository;
use DigitalCatalog\Infrastructure\Storage\LocalPersistentMediaStorage;
use DigitalCatalog\Modules\Catalog\ProductLayoutMeta;
use DigitalCatalog\Modules\Media\MediaService;
use DigitalCatalog\Modules\Products\ProductService;
use DigitalCatalog\Shared\Errors\NotFoundError;
use DigitalCatalog\Shared\Errors\ValidationError;
use DigitalCatalog\Shared\Logging\Logger;
use DigitalCatalog\Shared\Text\Utf8;
use DigitalCatalog\Shared\Validation\ContactValidator;

final class BusinessSettingsService
{
    public function __construct(
        private readonly MysqlBusinessRepository $businessRepo,
        private readonly MysqlMediaRepository $mediaRepo,
        private readonly MediaService $mediaService,
        private readonly ProductService $productService,
        private readonly LocalPersistentMediaStorage $storage,
        private readonly string $appUrl,
        private readonly Logger $logger,
    ) {}

    public static function buildCatalogUrl(string $appUrl, string $slug): string
    {
        $base = rtrim($appUrl, '/');
        $cleanSlug = ltrim(trim($slug), '/');
        return $base . '/c/' . $cleanSlug;
    }

    /**
     * @return array<string, mixed>
     */
    public function getSettings(string $businessId): array
    {
        $business = $this->businessRepo->findById($businessId);
        if ($business === null) {
            throw new NotFoundError('کسب‌وکار موردنظر پیدا نشد.');
        }

        $logoMedia = !empty($business['logoMediaId'])
            ? $this->mediaRepo->findByIdForBusiness((string) $business['logoMediaId'], (string) $business['id'])
            : null;

        $settings = is_array($business['settings']) ? $business['settings'] : null;

        return [
            'business' => [
                'name' => (string) $business['name'],
                'slug' => (string) $business['slug'],
                'catalogUrl' => self::buildCatalogUrl($this->appUrl, (string) $business['slug']),
                'phone' => $business['phone'],
                'address' => $business['address'],
                'website' => $business['website'],
                'logo' => $logoMedia !== null
                    ? [
                        'id' => (string) $logoMedia['id'],
                        'url' => $this->storage->getPublicUrl((string) $logoMedia['storageKey']),
                    ]
                    : null,
            ],
            'themeId' => $settings !== null && is_string($settings['themeId'])
                ? $settings['themeId']
                : ThemeCatalogMeta::DEFAULT_THEME_ID,
            'productLayout' => ProductLayoutMeta::normalize(
                $settings !== null && is_string($settings['productLayout']) ? $settings['productLayout'] : null,
            ),
            'availableThemes' => ThemeCatalogMeta::listThemes(),
            'availableProductLayouts' => ProductLayoutMeta::listLayouts(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function getDashboard(string $businessId): array
    {
        $business = $this->businessRepo->findById($businessId);
        $stats = $this->productService->getStats($businessId);

        $settings = ($business !== null && is_array($business['settings'])) ? $business['settings'] : null;
        $themeId = $settings !== null && is_string($settings['themeId'])
            ? $settings['themeId']
            : ThemeCatalogMeta::DEFAULT_THEME_ID;
        $productLayout = ProductLayoutMeta::normalize(
            $settings !== null && is_string($settings['productLayout']) ? $settings['productLayout'] : null,
        );

        return [
            'business' => $business !== null
                ? [
                    'name' => (string) $business['name'],
                    'slug' => (string) $business['slug'],
                    'catalogUrl' => self::buildCatalogUrl($this->appUrl, (string) $business['slug']),
                ]
                : null,
            'stats' => $stats,
            'themeId' => $themeId,
            'productLayout' => $productLayout,
        ];
    }

    /**
     * @param array<string, mixed> $input
     * @return array<string, mixed>
     */
    public function updateSettings(string $businessId, array $input): array
    {
        $existing = $this->businessRepo->findById($businessId);
        if ($existing === null) {
            throw new NotFoundError('کسب‌وکار موردنظر پیدا نشد.');
        }

        $businessUpdates = [];

        if (array_key_exists('name', $input)) {
            $trimmed = is_string($input['name']) ? trim($input['name']) : '';
            if ($trimmed === '' || Utf8::strlen($trimmed) > 160) {
                throw new ValidationError('نام کسب‌وکار باید بین ۱ تا ۱۶۰ کاراکتر باشد.', [
                    ['field' => 'name', 'message' => 'نام کسب‌وکار نامعتبر است.'],
                ]);
            }
            $businessUpdates['name'] = $trimmed;
        }

        if (array_key_exists('phone', $input)) {
            if ($input['phone'] !== null && !is_string($input['phone'])) {
                throw new ValidationError('فرمت شماره تماس معتبر نیست.', [
                    ['field' => 'phone', 'message' => 'شماره تماس معتبر نیست.'],
                ]);
            }
            $businessUpdates['phone'] = ContactValidator::validatePhone($input['phone']);
        }

        if (array_key_exists('website', $input)) {
            if ($input['website'] !== null && !is_string($input['website'])) {
                throw new ValidationError('نشانی وب‌سایت معتبر نیست.', [
                    ['field' => 'website', 'message' => 'نشانی وب‌سایت معتبر نیست.'],
                ]);
            }
            $businessUpdates['website'] = ContactValidator::validateWebsiteUrl($input['website']);
        }

        if (array_key_exists('address', $input)) {
            if ($input['address'] !== null && !is_string($input['address'])) {
                throw new ValidationError('نشانی معتبر نیست.', [
                    ['field' => 'address', 'message' => 'نشانی باید متن باشد.'],
                ]);
            }
            $trimmedAddr = $input['address'] !== null ? trim($input['address']) : '';
            if (Utf8::strlen($trimmedAddr) > 1000) {
                throw new ValidationError('نشانی نباید بیشتر از ۱۰۰۰ کاراکتر باشد.', [
                    ['field' => 'address', 'message' => 'طول نشانی بیش از حد مجاز است.'],
                ]);
            }
            $businessUpdates['address'] = $trimmedAddr !== '' ? $trimmedAddr : null;
        }

        if (array_key_exists('logoMediaId', $input)) {
            if ($input['logoMediaId'] === null) {
                $businessUpdates['logoMediaId'] = null;
            } elseif (is_string($input['logoMediaId']) && trim($input['logoMediaId']) !== '') {
                $businessUpdates['logoMediaId'] = trim($input['logoMediaId']);
            } else {
                throw new ValidationError('شناسه لوگوی انتخاب‌شده نامعتبر است.', [
                    ['field' => 'logoMediaId', 'message' => 'logoMediaId نامعتبر است.'],
                ]);
            }
        }

        $settingsUpdates = [];
        if (array_key_exists('themeId', $input)) {
            $themeId = is_string($input['themeId']) ? trim($input['themeId']) : '';
            if ($themeId === '' || Utf8::strlen($themeId) > 64 || !ThemeCatalogMeta::isValidThemeId($themeId)) {
                throw new ValidationError('قالب انتخاب‌شده در رجیستری قالب‌ها وجود ندارد.', [
                    ['field' => 'themeId', 'message' => 'شناسه قالب معتبر نیست.'],
                ]);
            }
            $settingsUpdates['themeId'] = $themeId;
        }

        if (array_key_exists('productLayout', $input)) {
            $layout = is_string($input['productLayout']) ? $input['productLayout'] : '';
            if (!ProductLayoutMeta::isValid($layout)) {
                throw new ValidationError('چیدمان انتخاب‌شده برای کارت محصولات معتبر نیست.', [
                    ['field' => 'productLayout', 'message' => 'شناسه چیدمان معتبر نیست.'],
                ]);
            }
            $settingsUpdates['productLayout'] = $layout;
        }

        if ($businessUpdates !== []) {
            $this->businessRepo->update($businessId, $businessUpdates);
        }

        if ($settingsUpdates !== []) {
            $this->businessRepo->updateSettings($businessId, $settingsUpdates);
        }

        if (
            array_key_exists('logoMediaId', $businessUpdates) &&
            !empty($existing['logoMediaId']) &&
            $businessUpdates['logoMediaId'] !== $existing['logoMediaId']
        ) {
            $this->mediaService->cleanupIfUnreferenced((string) $existing['logoMediaId'], $businessId);
        }

        $this->logger->info('Business settings updated', [
            'businessId' => $businessId,
            'themeId' => $settingsUpdates['themeId'] ?? null,
            'productLayout' => $settingsUpdates['productLayout'] ?? null,
        ]);

        return $this->getSettings($businessId);
    }
}
