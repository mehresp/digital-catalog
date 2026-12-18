<?php
declare(strict_types=1);

namespace DigitalCatalog\Infrastructure\Database;

use DateTimeImmutable;
use DateTimeZone;

final class DateTimeHelper
{
    public static function utc(): DateTimeZone
    {
        return new DateTimeZone('UTC');
    }

    public static function now(): DateTimeImmutable
    {
        return new DateTimeImmutable('now', self::utc());
    }

    public static function toMysql(DateTimeImmutable $dt): string
    {
        return $dt->setTimezone(self::utc())->format('Y-m-d H:i:s.v');
    }

    public static function toIso8601(DateTimeImmutable $dt): string
    {
        return $dt->setTimezone(self::utc())->format('Y-m-d\TH:i:s.v\Z');
    }

    public static function fromMysql(?string $raw): ?DateTimeImmutable
    {
        if ($raw === null || trim($raw) === '') {
            return null;
        }

        $utc = self::utc();
        foreach (['Y-m-d H:i:s.u', 'Y-m-d H:i:s.v', 'Y-m-d H:i:s'] as $format) {
            $parsed = DateTimeImmutable::createFromFormat($format, $raw, $utc);
            if ($parsed !== false) {
                return $parsed;
            }
        }

        return new DateTimeImmutable($raw, $utc);
    }

    public static function addMilliseconds(DateTimeImmutable $dt, int $ms): DateTimeImmutable
    {
        $totalMicros = ((int) $dt->format('U')) * 1_000_000 + (int) $dt->format('u') + ($ms * 1000);
        $secs = intdiv($totalMicros, 1_000_000);
        $remMicros = $totalMicros % 1_000_000;
        if ($remMicros < 0) {
            $secs--;
            $remMicros += 1_000_000;
        }
        return DateTimeImmutable::createFromFormat(
            'U.u',
            sprintf('%d.%06d', $secs, $remMicros),
            self::utc(),
        ) ?: $dt;
    }

    public static function toUnixMilliseconds(DateTimeImmutable $dt): int
    {
        return ((int) $dt->format('U')) * 1000 + intdiv((int) $dt->format('u'), 1000);
    }
}
