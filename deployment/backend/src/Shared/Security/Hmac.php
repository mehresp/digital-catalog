<?php
declare(strict_types=1);

namespace DigitalCatalog\Shared\Security;

final class Hmac
{
    public static function hmacSha256Hex(string $secret, string $value): string
    {
        return hash_hmac('sha256', $value, $secret);
    }

    public static function generateSecureToken(int $byteLength = 32): string
    {
        $bytes = random_bytes($byteLength);
        return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
    }

    public static function timingSafeEqualHex(string $a, string $b): bool
    {
        if ($a === '' || strlen($a) !== strlen($b) || (strlen($a) % 2) !== 0) {
            return false;
        }
        if (preg_match('/^[0-9a-f]+$/i', $a) !== 1 || preg_match('/^[0-9a-f]+$/i', $b) !== 1) {
            return false;
        }

        $binA = hex2bin($a);
        $binB = hex2bin($b);
        if ($binA === false || $binB === false || strlen($binA) !== strlen($binB)) {
            return false;
        }

        return hash_equals($binA, $binB);
    }
}
