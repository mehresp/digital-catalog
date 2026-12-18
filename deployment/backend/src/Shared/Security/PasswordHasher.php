<?php
declare(strict_types=1);

namespace DigitalCatalog\Shared\Security;

use DigitalCatalog\Shared\Errors\ValidationError;
use DigitalCatalog\Shared\Text\Utf8;

final class PasswordHasher
{
    public const MIN_PASSWORD_LENGTH = 10;

    public static function hash(string $plainPassword): string
    {
        if (Utf8::strlen($plainPassword) < self::MIN_PASSWORD_LENGTH) {
            throw new ValidationError('گذرواژه باید حداقل ' . self::MIN_PASSWORD_LENGTH . ' کاراکتر باشد.');
        }

        $algo = defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT;
        $options = $algo === PASSWORD_BCRYPT ? ['cost' => 12] : [];

        return password_hash($plainPassword, $algo, $options);
    }

    public static function verify(string $plainPassword, string $storedHash): bool
    {
        if ($plainPassword === '' || $storedHash === '') {
            return false;
        }

        // Standard PHP hashes ($argon2id$, $argon2i$, $2y$)
        if (str_starts_with($storedHash, '$')) {
            return password_verify($plainPassword, $storedHash);
        }

        // Compatibility with legacy Node.js scrypt hashes: scrypt$N$r$p$saltHex$derivedHex
        if (str_starts_with($storedHash, 'scrypt$')) {
            return self::verifyLegacyScrypt($plainPassword, $storedHash);
        }

        return false;
    }

    private static function verifyLegacyScrypt(string $plainPassword, string $storedHash): bool
    {
        $parts = explode('$', $storedHash);
        if (count($parts) !== 6 || $parts[0] !== 'scrypt') {
            return false;
        }

        $n = filter_var($parts[1], FILTER_VALIDATE_INT);
        $r = filter_var($parts[2], FILTER_VALIDATE_INT);
        $p = filter_var($parts[3], FILTER_VALIDATE_INT);
        $saltHex = $parts[4];
        $expectedHex = $parts[5];

        if (
            $n === false ||
            $r === false ||
            $p === false ||
            $n <= 1 ||
            ($n & ($n - 1)) !== 0 ||
            $n > 65536 ||
            $r <= 0 ||
            $r > 32 ||
            $p <= 0 ||
            $p > 8 ||
            preg_match('/^[0-9a-f]+$/i', $saltHex) !== 1 ||
            preg_match('/^[0-9a-f]+$/i', $expectedHex) !== 1
        ) {
            return false;
        }

        $salt = hex2bin($saltHex);
        $expected = hex2bin($expectedHex);
        if ($salt === false || $expected === false || $expected === '') {
            return false;
        }

        $derived = self::scryptRaw($plainPassword, $salt, $n, $r, $p, strlen($expected));
        return strlen($derived) === strlen($expected) && hash_equals($derived, $expected);
    }

    /**
     * Pure-PHP RFC 7914 scrypt for backward compatibility with Node.js password hashes.
     */
    private static function scryptRaw(string $password, string $salt, int $n, int $r, int $p, int $dkLen): string
    {
        $blockSize = 128 * $r;
        $b = hash_pbkdf2('sha256', $password, $salt, 1, $p * $blockSize, true);

        $roMixOut = '';
        for ($i = 0; $i < $p; $i++) {
            $chunk = substr($b, $i * $blockSize, $blockSize);
            $roMixOut .= self::roMix($chunk, $n, $r);
        }

        return hash_pbkdf2('sha256', $password, $roMixOut, 1, $dkLen, true);
    }

    private static function roMix(string $block, int $n, int $r): string
    {
        $x = $block;
        /** @var list<string> $v */
        $v = [];
        for ($i = 0; $i < $n; $i++) {
            $v[] = $x;
            $x = self::blockMix($x, $r);
        }

        $mask = $n - 1;
        $offset = (2 * $r - 1) * 64;
        for ($i = 0; $i < $n; $i++) {
            $jArr = unpack('V', substr($x, $offset, 4));
            $j = ($jArr !== false ? $jArr[1] : 0) & $mask;
            $x = self::blockMix($x ^ $v[$j], $r);
        }

        return $x;
    }

    private static function blockMix(string $b, int $r): string
    {
        $x = substr($b, (2 * $r - 1) * 64, 64);
        $even = '';
        $odd = '';
        $total = 2 * $r;
        for ($i = 0; $i < $total; $i++) {
            $t = $x ^ substr($b, $i * 64, 64);
            $x = self::salsa208($t);
            if (($i & 1) === 0) {
                $even .= $x;
            } else {
                $odd .= $x;
            }
        }
        return $even . $odd;
    }

    private static function salsa208(string $input): string
    {
        /** @var array<int, int> $u */
        $u = unpack('V16', $input);
        $b0 = $u[1]; $b1 = $u[2]; $b2 = $u[3]; $b3 = $u[4];
        $b4 = $u[5]; $b5 = $u[6]; $b6 = $u[7]; $b7 = $u[8];
        $b8 = $u[9]; $b9 = $u[10]; $b10 = $u[11]; $b11 = $u[12];
        $b12 = $u[13]; $b13 = $u[14]; $b14 = $u[15]; $b15 = $u[16];

        $x0 = $b0; $x1 = $b1; $x2 = $b2; $x3 = $b3;
        $x4 = $b4; $x5 = $b5; $x6 = $b6; $x7 = $b7;
        $x8 = $b8; $x9 = $b9; $x10 = $b10; $x11 = $b11;
        $x12 = $b12; $x13 = $b13; $x14 = $b14; $x15 = $b15;

        for ($i = 0; $i < 4; $i++) {
            // Column round
            $t = ($x0 + $x12) & 0xffffffff; $x4 ^= (($t << 7) | ($t >> 25)) & 0xffffffff;
            $t = ($x4 + $x0) & 0xffffffff;  $x8 ^= (($t << 9) | ($t >> 23)) & 0xffffffff;
            $t = ($x8 + $x4) & 0xffffffff;  $x12 ^= (($t << 13) | ($t >> 19)) & 0xffffffff;
            $t = ($x12 + $x8) & 0xffffffff; $x0 ^= (($t << 18) | ($t >> 14)) & 0xffffffff;

            $t = ($x5 + $x1) & 0xffffffff;  $x9 ^= (($t << 7) | ($t >> 25)) & 0xffffffff;
            $t = ($x9 + $x5) & 0xffffffff;  $x13 ^= (($t << 9) | ($t >> 23)) & 0xffffffff;
            $t = ($x13 + $x9) & 0xffffffff; $x1 ^= (($t << 13) | ($t >> 19)) & 0xffffffff;
            $t = ($x1 + $x13) & 0xffffffff; $x5 ^= (($t << 18) | ($t >> 14)) & 0xffffffff;

            $t = ($x10 + $x6) & 0xffffffff;  $x14 ^= (($t << 7) | ($t >> 25)) & 0xffffffff;
            $t = ($x14 + $x10) & 0xffffffff; $x2 ^= (($t << 9) | ($t >> 23)) & 0xffffffff;
            $t = ($x2 + $x14) & 0xffffffff;  $x6 ^= (($t << 13) | ($t >> 19)) & 0xffffffff;
            $t = ($x6 + $x2) & 0xffffffff;   $x10 ^= (($t << 18) | ($t >> 14)) & 0xffffffff;

            $t = ($x15 + $x11) & 0xffffffff; $x3 ^= (($t << 7) | ($t >> 25)) & 0xffffffff;
            $t = ($x3 + $x15) & 0xffffffff;  $x7 ^= (($t << 9) | ($t >> 23)) & 0xffffffff;
            $t = ($x7 + $x3) & 0xffffffff;   $x11 ^= (($t << 13) | ($t >> 19)) & 0xffffffff;
            $t = ($x11 + $x7) & 0xffffffff;  $x15 ^= (($t << 18) | ($t >> 14)) & 0xffffffff;

            // Row round
            $t = ($x0 + $x3) & 0xffffffff; $x1 ^= (($t << 7) | ($t >> 25)) & 0xffffffff;
            $t = ($x1 + $x0) & 0xffffffff; $x2 ^= (($t << 9) | ($t >> 23)) & 0xffffffff;
            $t = ($x2 + $x1) & 0xffffffff; $x3 ^= (($t << 13) | ($t >> 19)) & 0xffffffff;
            $t = ($x3 + $x2) & 0xffffffff; $x0 ^= (($t << 18) | ($t >> 14)) & 0xffffffff;

            $t = ($x5 + $x4) & 0xffffffff; $x6 ^= (($t << 7) | ($t >> 25)) & 0xffffffff;
            $t = ($x6 + $x5) & 0xffffffff; $x7 ^= (($t << 9) | ($t >> 23)) & 0xffffffff;
            $t = ($x7 + $x6) & 0xffffffff; $x4 ^= (($t << 13) | ($t >> 19)) & 0xffffffff;
            $t = ($x4 + $x7) & 0xffffffff; $x5 ^= (($t << 18) | ($t >> 14)) & 0xffffffff;

            $t = ($x10 + $x9) & 0xffffffff;  $x11 ^= (($t << 7) | ($t >> 25)) & 0xffffffff;
            $t = ($x11 + $x10) & 0xffffffff; $x8 ^= (($t << 9) | ($t >> 23)) & 0xffffffff;
            $t = ($x8 + $x11) & 0xffffffff;  $x9 ^= (($t << 13) | ($t >> 19)) & 0xffffffff;
            $t = ($x9 + $x8) & 0xffffffff;   $x10 ^= (($t << 18) | ($t >> 14)) & 0xffffffff;

            $t = ($x15 + $x14) & 0xffffffff; $x12 ^= (($t << 7) | ($t >> 25)) & 0xffffffff;
            $t = ($x12 + $x15) & 0xffffffff; $x13 ^= (($t << 9) | ($t >> 23)) & 0xffffffff;
            $t = ($x13 + $x12) & 0xffffffff; $x14 ^= (($t << 13) | ($t >> 19)) & 0xffffffff;
            $t = ($x14 + $x13) & 0xffffffff; $x15 ^= (($t << 18) | ($t >> 14)) & 0xffffffff;
        }

        return pack(
            'V16',
            ($b0 + $x0) & 0xffffffff,
            ($b1 + $x1) & 0xffffffff,
            ($b2 + $x2) & 0xffffffff,
            ($b3 + $x3) & 0xffffffff,
            ($b4 + $x4) & 0xffffffff,
            ($b5 + $x5) & 0xffffffff,
            ($b6 + $x6) & 0xffffffff,
            ($b7 + $x7) & 0xffffffff,
            ($b8 + $x8) & 0xffffffff,
            ($b9 + $x9) & 0xffffffff,
            ($b10 + $x10) & 0xffffffff,
            ($b11 + $x11) & 0xffffffff,
            ($b12 + $x12) & 0xffffffff,
            ($b13 + $x13) & 0xffffffff,
            ($b14 + $x14) & 0xffffffff,
            ($b15 + $x15) & 0xffffffff,
        );
    }
}
