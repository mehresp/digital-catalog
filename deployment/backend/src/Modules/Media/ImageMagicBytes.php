<?php
declare(strict_types=1);

namespace DigitalCatalog\Modules\Media;

final class ImageMagicBytes
{
    public static function detect(string $bytes): ?string
    {
        if (strlen($bytes) < 12) {
            return null;
        }

        // JPEG: FF D8 FF
        if (ord($bytes[0]) === 0xFF && ord($bytes[1]) === 0xD8 && ord($bytes[2]) === 0xFF) {
            return 'jpeg';
        }

        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (str_starts_with($bytes, "\x89PNG\r\n\x1A\n")) {
            return 'png';
        }

        // WebP: RIFF....WEBP
        if (substr($bytes, 0, 4) === 'RIFF' && substr($bytes, 8, 4) === 'WEBP') {
            return 'webp';
        }

        return null;
    }
}
