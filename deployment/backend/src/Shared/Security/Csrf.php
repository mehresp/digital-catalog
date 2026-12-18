<?php
declare(strict_types=1);

namespace DigitalCatalog\Shared\Security;

use DigitalCatalog\Shared\Errors\ForbiddenError;
use DigitalCatalog\Shared\Http\HttpRequest;

final class Csrf
{
    public static function createToken(string $sessionSecret, string $sessionId): string
    {
        return Hmac::hmacSha256Hex($sessionSecret, 'csrf:' . $sessionId);
    }

    public static function extractOrigin(string $rawUrl): ?string
    {
        $parts = parse_url(trim($rawUrl));
        if ($parts === false || empty($parts['scheme']) || empty($parts['host'])) {
            return null;
        }

        $scheme = strtolower($parts['scheme']);
        $host = strtolower($parts['host']);
        $port = $parts['port'] ?? null;

        if ($port === null || ($scheme === 'http' && $port === 80) || ($scheme === 'https' && $port === 443)) {
            return $scheme . '://' . $host;
        }

        return $scheme . '://' . $host . ':' . $port;
    }

    public static function verifyOriginHeader(HttpRequest $request, string $appUrl): bool
    {
        $expectedOrigin = self::extractOrigin($appUrl);
        if ($expectedOrigin === null) {
            return false;
        }

        $origin = $request->header('origin');
        if ($origin !== null && $origin !== '') {
            return self::extractOrigin($origin) === $expectedOrigin;
        }

        $referer = $request->header('referer');
        if ($referer !== null && $referer !== '') {
            return self::extractOrigin($referer) === $expectedOrigin;
        }

        return false;
    }

    public static function assertOriginAllowed(HttpRequest $request, string $appUrl): void
    {
        if (!self::verifyOriginHeader($request, $appUrl)) {
            throw new ForbiddenError('درخواست از مبدا غیرمجاز رد شد.', 'CSRF_INVALID');
        }
    }

    public static function assertValid(
        HttpRequest $request,
        string $appUrl,
        string $sessionSecret,
        string $sessionId,
    ): void {
        self::assertOriginAllowed($request, $appUrl);

        $provided = trim((string) ($request->header('x-csrf-token') ?? ''));
        $expected = self::createToken($sessionSecret, $sessionId);
        if ($provided === '' || !Hmac::timingSafeEqualHex($provided, $expected)) {
            throw new ForbiddenError('توکن امنیتی CSRF نامعتبر است.', 'CSRF_INVALID');
        }
    }
}
