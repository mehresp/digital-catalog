<?php
declare(strict_types=1);

namespace DigitalCatalog\Modules\Media;

use DigitalCatalog\Infrastructure\Database\IdGenerator;
use DigitalCatalog\Infrastructure\Repositories\MysqlMediaRepository;
use DigitalCatalog\Infrastructure\Storage\LocalPersistentMediaStorage;
use DigitalCatalog\Shared\Errors\ConflictError;
use DigitalCatalog\Shared\Errors\NotFoundError;
use DigitalCatalog\Shared\Errors\PayloadTooLargeError;
use DigitalCatalog\Shared\Errors\UnsupportedMediaTypeError;
use DigitalCatalog\Shared\Errors\ValidationError;
use DigitalCatalog\Shared\Logging\Logger;
use Throwable;

final class MediaService
{
    private const ALLOWED_DECLARED_MIMES = [
        'image/jpeg' => true,
        'image/jpg' => true,
        'image/png' => true,
        'image/webp' => true,
        '' => true,
        'application/octet-stream' => true,
    ];

    public function __construct(
        private readonly MysqlMediaRepository $mediaRepo,
        private readonly LocalPersistentMediaStorage $storage,
        private readonly GdImageProcessor $processor,
        private readonly int $maxUploadBytes,
        private readonly Logger $logger,
    ) {}

    /**
     * @return array{id: string, url: string, mimeType: string, width: int, height: int, sizeBytes: int}
     */
    public function upload(string $businessId, string $bytes, ?string $declaredMimeType, int $sizeBytes): array
    {
        if ($sizeBytes <= 0 || $bytes === '') {
            throw new ValidationError('فایل تصویر خالی است.');
        }

        if ($sizeBytes > $this->maxUploadBytes || strlen($bytes) > $this->maxUploadBytes) {
            throw new PayloadTooLargeError('حجم فایل ارسالی بیش از سقف مجاز است.');
        }

        $declared = strtolower(trim((string) $declaredMimeType));
        if ($declared !== '' && !isset(self::ALLOWED_DECLARED_MIMES[$declared])) {
            throw new UnsupportedMediaTypeError('فقط تصاویر JPG، PNG و WebP پشتیبانی می‌شوند.');
        }

        $detected = ImageMagicBytes::detect($bytes);
        if ($detected === null) {
            throw new UnsupportedMediaTypeError(
                'محتوای واقعی فایل با فرمت‌های مجاز تصویری (JPG، PNG، WebP) مطابقت ندارد.',
            );
        }

        $processed = $this->processor->process($bytes, $detected);
        $storageKey = IdGenerator::uuidV4() . '.' . $processed['extension'];

        $this->storage->save($storageKey, $processed['buffer']);

        try {
            $record = $this->mediaRepo->create(
                businessId: $businessId,
                storageKey: $storageKey,
                provider: 'local',
                mimeType: $processed['mimeType'],
                sizeBytes: $processed['sizeBytes'],
                width: $processed['width'],
                height: $processed['height'],
            );

            return [
                'id' => (string) $record['id'],
                'url' => $this->storage->getPublicUrl((string) $record['storageKey']),
                'mimeType' => (string) $record['mimeType'],
                'width' => (int) $record['width'],
                'height' => (int) $record['height'],
                'sizeBytes' => (int) $record['sizeBytes'],
            ];
        } catch (Throwable $e) {
            try {
                $this->storage->delete($storageKey);
            } catch (Throwable $cleanupErr) {
                $this->logger->warn('Failed to clean up media file after DB error', [
                    'storageKey' => $storageKey,
                    'error' => $cleanupErr->getMessage(),
                ]);
            }
            throw $e;
        }
    }

    public function deleteOwnedMedia(string $id, string $businessId): void
    {
        $owned = $this->mediaRepo->findByIdForBusiness($id, $businessId);
        if ($owned === null) {
            throw new NotFoundError('رسانه موردنظر پیدا نشد.');
        }

        $result = $this->mediaRepo->deleteIfUnreferenced($id, $businessId);
        if (!$result['deleted']) {
            throw new ConflictError('این تصویر به یک محصول یا لوگوی کسب‌وکار متصل است و قابل حذف نیست.');
        }

        if ($result['storageKey'] !== null) {
            try {
                $this->storage->delete($result['storageKey']);
            } catch (Throwable $cleanupErr) {
                $this->logger->warn('Failed to delete physical media file after DB delete', [
                    'mediaId' => $id,
                    'storageKey' => $result['storageKey'],
                    'error' => $cleanupErr->getMessage(),
                ]);
            }
        }
    }

    public function cleanupIfUnreferenced(string $id, string $businessId): void
    {
        try {
            $result = $this->mediaRepo->deleteIfUnreferenced($id, $businessId);
            if ($result['deleted'] && $result['storageKey'] !== null) {
                $this->storage->delete($result['storageKey']);
            }
        } catch (Throwable $e) {
            $this->logger->warn('Best-effort media cleanup skipped due to error', [
                'mediaId' => $id,
                'error' => $e->getMessage(),
            ]);
        }
    }
}
