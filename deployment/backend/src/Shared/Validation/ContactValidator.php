<?php
declare(strict_types=1);

namespace DigitalCatalog\Shared\Validation;

use DigitalCatalog\Shared\Errors\ValidationError;
use DigitalCatalog\Shared\Text\Utf8;

final class ContactValidator
{
    private const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    private const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
    private const ASCII_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

    public static function normalizeDigits(string $raw): string
    {
        $out = str_replace(self::PERSIAN_DIGITS, self::ASCII_DIGITS, $raw);
        return str_replace(self::ARABIC_DIGITS, self::ASCII_DIGITS, $out);
    }

    public static function normalizeNumericInput(string $raw): string
    {
        $ascii = self::normalizeDigits($raw);
        $trimmed = trim($ascii);
        return str_replace([',', '٬', '،', "\u{200c}"], '', preg_replace('/\s+/u', '', $trimmed) ?? $trimmed);
    }

    public static function validateSlug(string $slug): string
    {
        $normalized = trim($slug);
        $len = strlen($normalized);
        if ($len < 2 || $len > 100 || preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/', $normalized) !== 1) {
            throw new ValidationError(
                'شناسه آدرس (slug) باید شامل حروف کوچک انگلیسی، ارقام و خط تیره و بین ۲ تا ۱۰۰ کاراکتر باشد.',
                [['field' => 'slug', 'message' => 'شناسه آدرس معتبر نیست.']],
            );
        }
        return $normalized;
    }

    public static function validatePhone(?string $raw): ?string
    {
        if ($raw === null) {
            return null;
        }
        $trimmed = trim($raw);
        if ($trimmed === '') {
            return null;
        }
        if (Utf8::strlen($trimmed) > 40 || preg_match('/^[0-9۰-۹٠-٩+\-()\s]{3,40}$/u', $trimmed) !== 1) {
            throw new ValidationError(
                'فرمت شماره تماس معتبر نیست.',
                [['field' => 'phone', 'message' => 'شماره تماس معتبر نیست.']],
            );
        }
        return $trimmed;
    }

    public static function validateWebsiteUrl(?string $raw): ?string
    {
        if ($raw === null) {
            return null;
        }
        $trimmed = trim($raw);
        if ($trimmed === '') {
            return null;
        }
        if (Utf8::strlen($trimmed) > 500) {
            throw new ValidationError(
                'نشانی وب‌سایت نباید بیشتر از ۵۰۰ کاراکتر باشد.',
                [['field' => 'website', 'message' => 'طول نشانی وب‌سایت بیش از حد مجاز است.']],
            );
        }

        if (preg_match('/\s/u', $trimmed) === 1 || preg_match('/[\x00-\x1F\x7F]/', $trimmed) === 1) {
            throw new ValidationError(
                'نشانی وب‌سایت معتبر نیست.',
                [['field' => 'website', 'message' => 'فرمت نشانی وب‌سایت نامعتبر است.']],
            );
        }

        $parsed = parse_url($trimmed);
        if ($parsed === false || empty($parsed['scheme'])) {
            throw new ValidationError(
                'نشانی وب‌سایت معتبر نیست.',
                [['field' => 'website', 'message' => 'فرمت نشانی وب‌سایت نامعتبر است.']],
            );
        }

        $scheme = strtolower($parsed['scheme']);
        if ($scheme !== 'http' && $scheme !== 'https') {
            throw new ValidationError(
                'نشانی وب‌سایت فقط باید با پروتکل http یا https باشد.',
                [['field' => 'website', 'message' => 'پروتکل وب‌سایت مجاز نیست.']],
            );
        }

        if (empty($parsed['host'])) {
            throw new ValidationError(
                'نشانی وب‌سایت معتبر نیست.',
                [['field' => 'website', 'message' => 'فرمت نشانی وب‌سایت نامعتبر است.']],
            );
        }

        return $trimmed;
    }
}
