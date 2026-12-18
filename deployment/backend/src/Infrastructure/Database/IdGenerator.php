<?php
declare(strict_types=1);

namespace DigitalCatalog\Infrastructure\Database;

final class IdGenerator
{
    public static function cuid(): string
    {
        $ms = (int) floor(microtime(true) * 1000);
        $timePart = base_convert((string) $ms, 10, 36);
        $randomPart = base_convert(bin2hex(random_bytes(8)), 16, 36);
        return 'c' . $timePart . substr(str_pad($randomPart, 12, '0', STR_PAD_LEFT), 0, 14);
    }

    public static function uuidV4(): string
    {
        $data = random_bytes(16);
        $data[6] = chr((ord($data[6]) & 0x0f) | 0x40);
        $data[8] = chr((ord($data[8]) & 0x3f) | 0x80);
        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($data), 4));
    }
}
