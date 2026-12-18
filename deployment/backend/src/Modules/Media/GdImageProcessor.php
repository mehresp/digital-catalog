<?php
declare(strict_types=1);

namespace DigitalCatalog\Modules\Media;

use DigitalCatalog\Shared\Errors\UnsupportedMediaTypeError;
use GdImage;
use RuntimeException;
use Throwable;

final class GdImageProcessor
{
    private const MAX_INPUT_PIXELS = 40_000_000;
    private const MAX_DIMENSION = 1200;
    private const WEBP_QUALITY = 82;

    /**
     * Validates magic dimensions against decompression bombs, auto-orients EXIF,
     * resizes proportionally up to 1200x1200, strips metadata, and encodes WebP
     * (with PNG/JPEG fallback ONLY if host GD/Imagick lacks WebP encoder).
     *
     * @return array{buffer: string, mimeType: string, extension: string, width: int, height: int, sizeBytes: int}
     */
    public function process(string $inputBytes, string $detectedFormat): array
    {
        if (!extension_loaded('gd')) {
            if (class_exists('Imagick')) {
                return $this->processWithImagick($inputBytes, $detectedFormat);
            }
            throw new RuntimeException('افزونه GD یا Imagick برای پردازش تصویر روی PHP فعال نیست.');
        }

        $info = @getimagesizefromstring($inputBytes);
        if (!is_array($info) || empty($info[0]) || empty($info[1]) || empty($info[2])) {
            throw new UnsupportedMediaTypeError('فایل ارسالی یک تصویر معتبر و قابل پردازش نیست.');
        }

        $srcW = (int) $info[0];
        $srcH = (int) $info[1];
        $imageType = (int) $info[2];

        if ($srcW <= 0 || $srcH <= 0 || ($srcW * $srcH) > self::MAX_INPUT_PIXELS) {
            throw new UnsupportedMediaTypeError('ابعاد یا تراکم پیکسلی تصویر ارسالی بیش از حد مجاز است.');
        }

        $expectedImageType = match ($detectedFormat) {
            'jpeg' => IMAGETYPE_JPEG,
            'png' => IMAGETYPE_PNG,
            'webp' => IMAGETYPE_WEBP,
            default => 0,
        };
        if ($imageType !== $expectedImageType) {
            throw new UnsupportedMediaTypeError('ساختار داخلی فایل تصویری معتبر نیست.');
        }

        $src = @imagecreatefromstring($inputBytes);
        if (!($src instanceof GdImage)) {
            throw new UnsupportedMediaTypeError('فایل ارسالی یک تصویر معتبر و قابل پردازش نیست.');
        }

        $oriented = $src;
        $dst = null;
        try {
            if ($detectedFormat === 'jpeg') {
                $oriented = $this->applyExifOrientation($src, $inputBytes);
            }

            $curW = imagesx($oriented);
            $curH = imagesy($oriented);
            if ($curW <= 0 || $curH <= 0) {
                throw new UnsupportedMediaTypeError('ابعاد تصویر ارسالی معتبر نیست.');
            }

            $targetW = $curW;
            $targetH = $curH;
            if ($curW > self::MAX_DIMENSION || $curH > self::MAX_DIMENSION) {
                $scale = min(self::MAX_DIMENSION / $curW, self::MAX_DIMENSION / $curH);
                $targetW = max(1, (int) round($curW * $scale));
                $targetH = max(1, (int) round($curH * $scale));
            }

            $dst = imagecreatetruecolor($targetW, $targetH);
            if (!($dst instanceof GdImage)) {
                throw new UnsupportedMediaTypeError('خطا در آماده‌سازی بوم خروجی تصویر.');
            }

            // Always create a clean RGBA canvas so EXIF/IPTC/XMP metadata is stripped cleanly
            imagealphablending($dst, false);
            imagesavealpha($dst, true);
            $transparent = imagecolorallocatealpha($dst, 0, 0, 0, 127);
            if ($transparent !== false) {
                imagefilledrectangle($dst, 0, 0, $targetW, $targetH, $transparent);
            }

            imagecopyresampled($dst, $oriented, 0, 0, 0, 0, $targetW, $targetH, $curW, $curH);

            if (function_exists('imagewebp') && (imagetypes() & IMG_WEBP) !== 0) {
                $webpData = $this->captureOutput(static fn(): bool => imagewebp($dst, null, self::WEBP_QUALITY));
                if ($webpData !== '' && strlen($webpData) > 0) {
                    return [
                        'buffer' => $webpData,
                        'mimeType' => 'image/webp',
                        'extension' => 'webp',
                        'width' => $targetW,
                        'height' => $targetH,
                        'sizeBytes' => strlen($webpData),
                    ];
                }
            }

            // Fallback to PNG first cleanly (preserves transparency) if host GD was compiled without libwebp
            if (function_exists('imagepng') && (imagetypes() & IMG_PNG) !== 0) {
                $pngData = $this->captureOutput(static fn(): bool => imagepng($dst, null, 6));
                if ($pngData !== '') {
                    return [
                        'buffer' => $pngData,
                        'mimeType' => 'image/png',
                        'extension' => 'png',
                        'width' => $targetW,
                        'height' => $targetH,
                        'sizeBytes' => strlen($pngData),
                    ];
                }
            }

            if (function_exists('imagejpeg') && (imagetypes() & IMG_JPG) !== 0) {
                $jpgData = $this->captureOutput(static fn(): bool => imagejpeg($dst, null, 85));
                if ($jpgData !== '') {
                    return [
                        'buffer' => $jpgData,
                        'mimeType' => 'image/jpeg',
                        'extension' => 'jpg',
                        'width' => $targetW,
                        'height' => $targetH,
                        'sizeBytes' => strlen($jpgData),
                    ];
                }
            }

            throw new UnsupportedMediaTypeError('امکان رمزگذاری خروجی تصویر روی سرور وجود ندارد.');
        } finally {
            if ($dst instanceof GdImage) {
                imagedestroy($dst);
            }
            if ($oriented instanceof GdImage && $oriented !== $src) {
                imagedestroy($oriented);
            }
            imagedestroy($src);
        }
    }

    private function applyExifOrientation(GdImage $image, string $rawJpegBytes): GdImage
    {
        if (!function_exists('exif_read_data')) {
            return $image;
        }

        $tmpFile = tempnam(sys_get_temp_dir(), 'dc_exif_');
        if ($tmpFile === false) {
            return $image;
        }

        $orientation = 1;
        try {
            file_put_contents($tmpFile, $rawJpegBytes);
            $exif = @exif_read_data($tmpFile);
            if (is_array($exif) && isset($exif['Orientation'])) {
                $orientation = (int) $exif['Orientation'];
            }
        } catch (Throwable) {
            $orientation = 1;
        } finally {
            @unlink($tmpFile);
        }

        return match ($orientation) {
            2 => $this->flipImage($image, IMG_FLIP_HORIZONTAL),
            3 => $this->rotateImage($image, 180),
            4 => $this->flipImage($image, IMG_FLIP_VERTICAL),
            5 => $this->rotateAndFlip($image, -90, IMG_FLIP_HORIZONTAL),
            6 => $this->rotateImage($image, -90),
            7 => $this->rotateAndFlip($image, 90, IMG_FLIP_HORIZONTAL),
            8 => $this->rotateImage($image, 90),
            default => $image,
        };
    }

    private function flipImage(GdImage $image, int $mode): GdImage
    {
        imageflip($image, $mode);
        return $image;
    }

    private function rotateImage(GdImage $image, float $angle): GdImage
    {
        $rotated = @imagerotate($image, $angle, 0);
        return $rotated instanceof GdImage ? $rotated : $image;
    }

    private function rotateAndFlip(GdImage $image, float $angle, int $flipMode): GdImage
    {
        $rotated = $this->rotateImage($image, $angle);
        imageflip($rotated, $flipMode);
        return $rotated;
    }

    /**
     * @param callable(): bool $writer
     */
    private function captureOutput(callable $writer): string
    {
        ob_start();
        $ok = false;
        try {
            $ok = $writer();
            $data = ob_get_contents();
            return ($ok && is_string($data)) ? $data : '';
        } finally {
            ob_end_clean();
        }
    }

    /**
     * @return array{buffer: string, mimeType: string, extension: string, width: int, height: int, sizeBytes: int}
     */
    private function processWithImagick(string $inputBytes, string $detectedFormat): array
    {
        try {
            $imagick = new \Imagick();
            $imagick->readImageBlob($inputBytes);
            $w = $imagick->getImageWidth();
            $h = $imagick->getImageHeight();
            if ($w <= 0 || $h <= 0 || ($w * $h) > self::MAX_INPUT_PIXELS) {
                $imagick->clear();
                throw new UnsupportedMediaTypeError('ابعاد یا تراکم پیکسلی تصویر ارسالی بیش از حد مجاز است.');
            }
            if ($detectedFormat === 'jpeg') {
                $imagick->autoOrient();
            }
            $imagick->stripImage();
            if ($imagick->getImageWidth() > self::MAX_DIMENSION || $imagick->getImageHeight() > self::MAX_DIMENSION) {
                $imagick->resizeImage(self::MAX_DIMENSION, self::MAX_DIMENSION, \Imagick::FILTER_LANCZOS, 1, true);
            }
            $imagick->setImageFormat('webp');
            $imagick->setImageCompressionQuality(self::WEBP_QUALITY);
            $outBytes = $imagick->getImageBlob();
            $outW = $imagick->getImageWidth();
            $outH = $imagick->getImageHeight();
            $imagick->clear();

            return [
                'buffer' => $outBytes,
                'mimeType' => 'image/webp',
                'extension' => 'webp',
                'width' => $outW,
                'height' => $outH,
                'sizeBytes' => strlen($outBytes),
            ];
        } catch (UnsupportedMediaTypeError $e) {
            throw $e;
        } catch (Throwable) {
            throw new UnsupportedMediaTypeError('فایل ارسالی یک تصویر معتبر و قابل پردازش نیست.');
        }
    }
}
