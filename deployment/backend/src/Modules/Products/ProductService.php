<?php
declare(strict_types=1);

namespace DigitalCatalog\Modules\Products;

use DigitalCatalog\Infrastructure\Database\DateTimeHelper;
use DigitalCatalog\Infrastructure\Repositories\MysqlMediaRepository;
use DigitalCatalog\Infrastructure\Repositories\MysqlProductRepository;
use DigitalCatalog\Infrastructure\Storage\LocalPersistentMediaStorage;
use DigitalCatalog\Modules\Media\MediaService;
use DigitalCatalog\Shared\Errors\NotFoundError;
use DigitalCatalog\Shared\Errors\ValidationError;
use DigitalCatalog\Shared\Logging\Logger;
use DigitalCatalog\Shared\Text\Utf8;

final class ProductService
{
    public function __construct(
        private readonly MysqlProductRepository $productRepo,
        private readonly MysqlMediaRepository $mediaRepo,
        private readonly MediaService $mediaService,
        private readonly LocalPersistentMediaStorage $storage,
        private readonly Logger $logger,
    ) {}

    /**
     * @return array{total: int, active: int, outOfStock: int}
     */
    public function getStats(string $businessId): array
    {
        return $this->productRepo->getStats($businessId);
    }

    /**
     * @return array{items: list<array<string, mixed>>, meta: array{page: int, pageSize: int, total: int}}
     */
    public function list(string $businessId, int $page = 1, int $pageSize = 50, string $sort = 'sortOrder'): array
    {
        $result = $this->productRepo->listForBusiness($businessId, $page, $pageSize, $sort);
        $imageIds = [];
        foreach ($result['items'] as $product) {
            $imageIds[] = (string) $product['imageId'];
        }
        $mediaMap = $this->mediaRepo->findManyByIdsForBusiness($imageIds, $businessId);

        $items = [];
        foreach ($result['items'] as $product) {
            $media = $mediaMap[(string) $product['imageId']] ?? null;
            $items[] = $this->formatDto($product, $media);
        }

        return [
            'items' => $items,
            'meta' => [
                'page' => $result['page'],
                'pageSize' => $result['pageSize'],
                'total' => $result['total'],
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function getById(string $id, string $businessId): array
    {
        $product = $this->productRepo->findByIdForBusiness($id, $businessId);
        if ($product === null) {
            throw new NotFoundError('محصول موردنظر پیدا نشد.');
        }

        $media = $this->mediaRepo->findByIdForBusiness((string) $product['imageId'], $businessId);
        return $this->formatDto($product, $media);
    }

    /**
     * @param array<string, mixed> $input
     * @return array<string, mixed>
     */
    public function create(string $businessId, array $input): array
    {
        $name = isset($input['name']) && is_string($input['name']) ? trim($input['name']) : '';
        if ($name === '' || Utf8::strlen($name) > 200) {
            throw new ValidationError('نام محصول باید بین ۱ تا ۲۰۰ کاراکتر باشد.', [
                ['field' => 'name', 'message' => 'نام محصول نامعتبر است.'],
            ]);
        }

        $rawDesc = $input['description'] ?? null;
        if ($rawDesc !== null && !is_string($rawDesc)) {
            throw new ValidationError('توضیحات محصول نامعتبر است.', [
                ['field' => 'description', 'message' => 'توضیحات باید متن باشد.'],
            ]);
        }
        $description = ($rawDesc !== null && trim($rawDesc) !== '') ? trim($rawDesc) : null;
        if ($description !== null && Utf8::strlen($description) > 5000) {
            throw new ValidationError('توضیحات محصول نباید بیشتر از ۵۰۰۰ کاراکتر باشد.', [
                ['field' => 'description', 'message' => 'طول توضیحات بیش از حد مجاز است.'],
            ]);
        }

        $priceType = isset($input['priceType']) && is_string($input['priceType']) ? $input['priceType'] : '';
        $validatedPrice = ProductPriceValidator::validate(
            $priceType,
            $input['priceAmount'] ?? null,
            $input['priceText'] ?? null,
        );

        if ($validatedPrice['priceText'] !== null && Utf8::strlen($validatedPrice['priceText']) > 200) {
            throw new ValidationError('متن قیمت نباید بیشتر از ۲۰۰ کاراکتر باشد.', [
                ['field' => 'priceText', 'message' => 'طول متن قیمت بیش از حد مجاز است.'],
            ]);
        }

        $imageId = isset($input['imageId']) && is_string($input['imageId']) ? trim($input['imageId']) : '';
        if ($imageId === '') {
            throw new ValidationError('تصویر محصول الزامی است.', [
                ['field' => 'imageId', 'message' => 'تصویر محصول الزامی است.'],
            ]);
        }

        $stockStatus = $input['stockStatus'] ?? 'AVAILABLE';
        if (!in_array($stockStatus, ['AVAILABLE', 'OUT_OF_STOCK', 'COMING_SOON'], true)) {
            throw new ValidationError('وضعیت موجودی نامعتبر است.', [
                ['field' => 'stockStatus', 'message' => 'وضعیت موجودی نامعتبر است.'],
            ]);
        }

        $isActive = array_key_exists('isActive', $input) ? $this->parseBool($input['isActive'], 'isActive') : true;

        $sortOrder = 0;
        if (array_key_exists('sortOrder', $input) && $input['sortOrder'] !== null) {
            $sortOrder = $this->parseNonNegativeInt($input['sortOrder'], 'sortOrder', 'ترتیب نمایش باید عدد صحیح غیرمنفی باشد.');
        }

        $created = $this->productRepo->create([
            'businessId' => $businessId,
            'name' => $name,
            'description' => $description,
            'priceType' => $priceType,
            'priceAmount' => $validatedPrice['priceAmount'],
            'priceText' => $validatedPrice['priceText'],
            'imageId' => $imageId,
            'stockStatus' => $stockStatus,
            'isActive' => $isActive,
            'sortOrder' => $sortOrder,
        ]);

        $this->logger->info('Product created', ['businessId' => $businessId, 'productId' => $created['id']]);
        $media = $this->mediaRepo->findByIdForBusiness((string) $created['imageId'], $businessId);
        return $this->formatDto($created, $media);
    }

    /**
     * @param array<string, mixed> $patch
     * @return array<string, mixed>
     */
    public function update(string $id, string $businessId, array $patch): array
    {
        $existing = $this->productRepo->findByIdForBusiness($id, $businessId);
        if ($existing === null) {
            throw new NotFoundError('محصول موردنظر پیدا نشد.');
        }

        $updateData = [];

        if (array_key_exists('name', $patch)) {
            $trimmed = is_string($patch['name']) ? trim($patch['name']) : '';
            if ($trimmed === '' || Utf8::strlen($trimmed) > 200) {
                throw new ValidationError('نام محصول باید بین ۱ تا ۲۰۰ کاراکتر باشد.', [
                    ['field' => 'name', 'message' => 'نام محصول نامعتبر است.'],
                ]);
            }
            $updateData['name'] = $trimmed;
        }

        if (array_key_exists('description', $patch)) {
            $rawDesc = $patch['description'];
            if ($rawDesc !== null && !is_string($rawDesc)) {
                throw new ValidationError('توضیحات محصول نامعتبر است.', [
                    ['field' => 'description', 'message' => 'توضیحات باید متن باشد.'],
                ]);
            }
            $nextDesc = ($rawDesc !== null && trim($rawDesc) !== '') ? trim($rawDesc) : null;
            if ($nextDesc !== null && Utf8::strlen($nextDesc) > 5000) {
                throw new ValidationError('توضیحات محصول نباید بیشتر از ۵۰۰۰ کاراکتر باشد.', [
                    ['field' => 'description', 'message' => 'طول توضیحات بیش از حد مجاز است.'],
                ]);
            }
            $updateData['description'] = $nextDesc;
        }

        if (array_key_exists('sortOrder', $patch)) {
            $updateData['sortOrder'] = $this->parseNonNegativeInt(
                $patch['sortOrder'],
                'sortOrder',
                'ترتیب نمایش باید عدد صحیح غیرمنفی باشد.',
            );
        }

        if (array_key_exists('stockStatus', $patch)) {
            if (!in_array($patch['stockStatus'], ['AVAILABLE', 'OUT_OF_STOCK', 'COMING_SOON'], true)) {
                throw new ValidationError('وضعیت موجودی نامعتبر است.', [
                    ['field' => 'stockStatus', 'message' => 'وضعیت موجودی نامعتبر است.'],
                ]);
            }
            $updateData['stockStatus'] = $patch['stockStatus'];
        }

        if (array_key_exists('isActive', $patch)) {
            $updateData['isActive'] = $this->parseBool($patch['isActive'], 'isActive');
        }

        if (array_key_exists('imageId', $patch)) {
            $imgId = is_string($patch['imageId']) ? trim($patch['imageId']) : '';
            if ($imgId === '') {
                throw new ValidationError('تصویر محصول نامعتبر است.', [
                    ['field' => 'imageId', 'message' => 'imageId نامعتبر است.'],
                ]);
            }
            $updateData['imageId'] = $imgId;
        }

        $priceFieldsTouched =
            array_key_exists('priceType', $patch) ||
            array_key_exists('priceAmount', $patch) ||
            array_key_exists('priceText', $patch);

        if ($priceFieldsTouched) {
            $mergedType = array_key_exists('priceType', $patch)
                ? (is_string($patch['priceType']) ? $patch['priceType'] : '')
                : (string) $existing['priceType'];
            $mergedAmount = array_key_exists('priceAmount', $patch) ? $patch['priceAmount'] : $existing['priceAmount'];
            $mergedText = array_key_exists('priceText', $patch) ? $patch['priceText'] : $existing['priceText'];

            $validatedPrice = ProductPriceValidator::validate($mergedType, $mergedAmount, $mergedText);
            if ($validatedPrice['priceText'] !== null && Utf8::strlen($validatedPrice['priceText']) > 200) {
                throw new ValidationError('متن قیمت نباید بیشتر از ۲۰۰ کاراکتر باشد.', [
                    ['field' => 'priceText', 'message' => 'طول متن قیمت بیش از حد مجاز است.'],
                ]);
            }

            if (array_key_exists('priceType', $patch)) {
                $updateData['priceType'] = $mergedType;
            }
            $updateData['priceAmount'] = $validatedPrice['priceAmount'];
            $updateData['priceText'] = $validatedPrice['priceText'];
        }

        $updated = $this->productRepo->update($id, $businessId, $updateData);

        if (array_key_exists('imageId', $updateData) && $updateData['imageId'] !== $existing['imageId']) {
            $this->mediaService->cleanupIfUnreferenced((string) $existing['imageId'], $businessId);
        }

        $this->logger->info('Product updated', ['businessId' => $businessId, 'productId' => $updated['id']]);
        $media = $this->mediaRepo->findByIdForBusiness((string) $updated['imageId'], $businessId);
        return $this->formatDto($updated, $media);
    }

    public function delete(string $id, string $businessId): void
    {
        $result = $this->productRepo->delete($id, $businessId);
        if (!$result['deleted']) {
            throw new NotFoundError('محصول موردنظر پیدا نشد.');
        }

        if ($result['imageId'] !== null) {
            $this->mediaService->cleanupIfUnreferenced($result['imageId'], $businessId);
        }

        $this->logger->info('Product deleted', ['businessId' => $businessId, 'productId' => $id]);
    }

    /**
     * @param list<mixed> $rawItems
     */
    public function reorder(string $businessId, array $rawItems): int
    {
        if ($rawItems === []) {
            throw new ValidationError('فهرست مرتب‌سازی نمی‌تواند خالی باشد.', [
                ['field' => 'items', 'message' => 'فهرست مرتب‌سازی نمی‌تواند خالی باشد.'],
            ]);
        }

        $normalized = [];
        foreach ($rawItems as $idx => $entry) {
            if (!is_array($entry)) {
                throw new ValidationError('اطلاعات واردشده معتبر نیست.', [
                    ['field' => "items.{$idx}", 'message' => 'ساختار آیتم نامعتبر است.'],
                ]);
            }
            $id = isset($entry['id']) && is_string($entry['id']) ? trim($entry['id']) : '';
            if ($id === '') {
                throw new ValidationError('اطلاعات واردشده معتبر نیست.', [
                    ['field' => "items.{$idx}.id", 'message' => 'شناسه محصول الزامی است.'],
                ]);
            }
            $sortOrder = $this->parseNonNegativeInt(
                $entry['sortOrder'] ?? null,
                "items.{$idx}.sortOrder",
                'مقدار sortOrder باید عدد صحیح غیرمنفی باشد.',
            );
            $normalized[] = ['id' => $id, 'sortOrder' => $sortOrder];
        }

        $this->productRepo->reorderInTransaction($businessId, $normalized);
        $this->logger->info('Products reordered', ['businessId' => $businessId, 'count' => count($normalized)]);
        return count($normalized);
    }

    /**
     * @param array<string, mixed> $product
     * @param array<string, mixed>|null $media
     * @return array<string, mixed>
     */
    private function formatDto(array $product, ?array $media): array
    {
        return [
            'id' => (string) $product['id'],
            'name' => (string) $product['name'],
            'description' => $product['description'],
            'priceType' => (string) $product['priceType'],
            'priceAmount' => $product['priceAmount'],
            'priceText' => $product['priceText'],
            'imageId' => (string) $product['imageId'],
            'image' => $media !== null
                ? [
                    'id' => (string) $media['id'],
                    'url' => $this->storage->getPublicUrl((string) $media['storageKey']),
                    'width' => (int) $media['width'],
                    'height' => (int) $media['height'],
                ]
                : null,
            'stockStatus' => (string) $product['stockStatus'],
            'isActive' => (bool) $product['isActive'],
            'sortOrder' => (int) $product['sortOrder'],
            'createdAt' => DateTimeHelper::toIso8601($product['createdAt']),
            'updatedAt' => DateTimeHelper::toIso8601($product['updatedAt']),
        ];
    }

    private function parseBool(mixed $value, string $field): bool
    {
        if (!is_bool($value)) {
            throw new ValidationError('اطلاعات واردشده معتبر نیست.', [
                ['field' => $field, 'message' => 'مقدار بولی معتبر نیست.'],
            ]);
        }
        return $value;
    }

    private function parseNonNegativeInt(mixed $value, string $field, string $message): int
    {
        if (!is_int($value) || $value < 0) {
            throw new ValidationError($message, [['field' => $field, 'message' => $message]]);
        }
        return $value;
    }
}
