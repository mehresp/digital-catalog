<?php
declare(strict_types=1);

namespace DigitalCatalog\Infrastructure\Storage;

use DigitalCatalog\Shared\Errors\ValidationError;
use RuntimeException;

final class LocalPersistentMediaStorage
{
    public const VALID_FILENAME_REGEX = '/^[a-zA-Z0-9_-]+\.(webp|png|jpg)$/';

    private readonly string $baseDir;

    public function __construct(string $storagePath)
    {
        $this->baseDir = rtrim($storagePath, DIRECTORY_SEPARATOR);
    }

    public function save(string $storageKey, string $data): void
    {
        $targetPath = $this->resolveSafePath($storageKey);
        if (!is_dir($this->baseDir) && !mkdir($this->baseDir, 0755, true) && !is_dir($this->baseDir)) {
            throw new RuntimeException('امکان ایجاد پوشه ذخیره‌سازی رسانه وجود ندارد.');
        }

        // 'xb' matches exclusive creation flag 'wx' in Node.js
        $fp = @fopen($targetPath, 'xb');
        if ($fp === false) {
            throw new RuntimeException('امکان ذخیره فایل رسانه روی دیسک وجود ندارد.');
        }
        try {
            $written = fwrite($fp, $data);
            if ($written === false || $written !== strlen($data)) {
                throw new RuntimeException('خطا در نوشتن کامل فایل رسانه.');
            }
        } finally {
            fclose($fp);
        }
    }

    public function read(string $storageKey): ?string
    {
        if (preg_match(self::VALID_FILENAME_REGEX, $storageKey) !== 1) {
            return null;
        }

        $targetPath = $this->resolveSafePath($storageKey);
        if (!is_file($targetPath)) {
            return null;
        }

        $data = file_get_contents($targetPath);
        return $data !== false ? $data : null;
    }

    public function delete(string $storageKey): void
    {
        if (preg_match(self::VALID_FILENAME_REGEX, $storageKey) !== 1) {
            return;
        }

        $targetPath = $this->resolveSafePath($storageKey);
        if (is_file($targetPath)) {
            @unlink($targetPath);
        }
    }

    public function getPublicUrl(string $storageKey): string
    {
        return '/media/' . $storageKey;
    }

    public static function mimeTypeFromFilename(string $filename): string
    {
        $ext = strtolower(pathinfo($filename, PATHINFO_EXTENSION));
        return match ($ext) {
            'webp' => 'image/webp',
            'png' => 'image/png',
            'jpg' => 'image/jpeg',
            default => 'application/octet-stream',
        };
    }

    private function resolveSafePath(string $storageKey): string
    {
        if (preg_match(self::VALID_FILENAME_REGEX, $storageKey) !== 1 || str_contains($storageKey, '..')) {
            throw new ValidationError('نام فایل رسانه نامعتبر است.');
        }

        return $this->baseDir . DIRECTORY_SEPARATOR . $storageKey;
    }
}
