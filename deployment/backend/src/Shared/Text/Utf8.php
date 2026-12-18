<?php
declare(strict_types=1);

namespace DigitalCatalog\Shared\Text;

final class Utf8
{
    public static function strlen(string $text): int
    {
        if (function_exists('mb_strlen')) {
            return mb_strlen($text, 'UTF-8');
        }
        if (function_exists('iconv_strlen')) {
            $len = @iconv_strlen($text, 'UTF-8');
            if ($len !== false) {
                return $len;
            }
        }
        $count = @preg_match_all('/./us', $text);
        return is_int($count) ? $count : strlen($text);
    }

    public static function strtolower(string $text): string
    {
        if (function_exists('mb_strtolower')) {
            return mb_strtolower($text, 'UTF-8');
        }
        return strtolower($text);
    }
}
