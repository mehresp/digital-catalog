<?php
declare(strict_types=1);

namespace DigitalCatalog\Modules\QrCode;

use DigitalCatalog\Shared\Errors\ValidationError;

final class QrCodeService
{
    public const QR_MIN_SIZE = 256;
    public const QR_MAX_SIZE = 2048;
    public const QR_DEFAULT_SIZE = 512;
    private const QR_MARGIN = 2;

    /**
     * @return array{contentType: string, body: string, extension: string}
     */
    public function generate(string $url, string $format = 'svg', ?int $size = null): array
    {
        $cleanFormat = strtolower(trim($format));
        if ($cleanFormat !== 'svg' && $cleanFormat !== 'png') {
            throw new ValidationError('فرمت خروجی QR باید svg یا png باشد.', [
                ['field' => 'format', 'message' => 'فرمت QR نامعتبر است.'],
            ]);
        }

        $targetSize = $size ?? self::QR_DEFAULT_SIZE;
        if ($targetSize < self::QR_MIN_SIZE || $targetSize > self::QR_MAX_SIZE) {
            throw new ValidationError(
                'اندازه تصویر QR باید عدد صحیح بین ' . self::QR_MIN_SIZE . ' تا ' . self::QR_MAX_SIZE . ' پیکسل باشد.',
                [['field' => 'size', 'message' => 'اندازه QR نامعتبر است.']],
            );
        }

        $matrix = QrEncoder::encodeMatrix($url);

        if ($cleanFormat === 'svg') {
            return [
                'contentType' => 'image/svg+xml; charset=utf-8',
                'body' => QrEncoder::renderSvg($matrix, self::QR_MARGIN),
                'extension' => 'svg',
            ];
        }

        return [
            'contentType' => 'image/png',
            'body' => QrEncoder::renderPng($matrix, $targetSize, self::QR_MARGIN),
            'extension' => 'png',
        ];
    }
}
