<?php
declare(strict_types=1);

namespace DigitalCatalog\Shared\Config;

final class EnvLoader
{
    /**
     * Parses a .env file supporting UTF-8 BOM, CRLF, comments, and quoted secrets.
     *
     * @return array<string, string>
     */
    public static function parseFile(string $filePath): array
    {
        if (!is_file($filePath) || !is_readable($filePath)) {
            return [];
        }

        $raw = file_get_contents($filePath);
        if ($raw === false) {
            return [];
        }

        return self::parseString($raw);
    }

    /**
     * @return array<string, string>
     */
    public static function parseString(string $content): array
    {
        // Strip UTF-8 BOM if present
        if (str_starts_with($content, "\xEF\xBB\xBF")) {
            $content = substr($content, 3);
        }

        $vars = [];
        $lines = preg_split('/\r\n|\n|\r/', $content);
        if ($lines === false) {
            return [];
        }

        foreach ($lines as $line) {
            $trimmed = trim($line);
            if ($trimmed === '' || str_starts_with($trimmed, '#')) {
                continue;
            }

            if (str_starts_with($trimmed, 'export ')) {
                $trimmed = ltrim(substr($trimmed, 7));
            }

            $eqPos = strpos($trimmed, '=');
            if ($eqPos === false || $eqPos === 0) {
                continue;
            }

            $key = trim(substr($trimmed, 0, $eqPos));
            if ($key === '' || !preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $key)) {
                continue;
            }

            $rawValue = ltrim(substr($trimmed, $eqPos + 1));
            $vars[$key] = self::parseValue($rawValue);
        }

        return $vars;
    }

    private static function parseValue(string $rawValue): string
    {
        if ($rawValue === '') {
            return '';
        }

        $first = $rawValue[0];
        if ($first === '"' || $first === "'") {
            return self::parseQuotedValue($rawValue, $first);
        }

        // Unquoted: strip inline comment preceded by whitespace
        $len = strlen($rawValue);
        $result = '';
        for ($i = 0; $i < $len; $i++) {
            $ch = $rawValue[$i];
            if ($ch === '#' && $i > 0 && ctype_space($rawValue[$i - 1])) {
                break;
            }
            $result .= $ch;
        }

        return trim($result);
    }

    private static function parseQuotedValue(string $rawValue, string $quote): string
    {
        $len = strlen($rawValue);
        $out = '';
        for ($i = 1; $i < $len; $i++) {
            $ch = $rawValue[$i];
            if ($quote === '"' && $ch === '\\' && $i + 1 < $len) {
                $next = $rawValue[$i + 1];
                $out .= match ($next) {
                    'n' => "\n",
                    'r' => "\r",
                    't' => "\t",
                    '\\' => '\\',
                    '"' => '"',
                    default => '\\' . $next,
                };
                $i++;
                continue;
            }
            if ($ch === $quote) {
                return $out;
            }
            $out .= $ch;
        }

        return $out;
    }
}
