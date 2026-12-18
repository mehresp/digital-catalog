<?php
declare(strict_types=1);

namespace DigitalCatalog\Modules\Authentication;

use DateTimeImmutable;
use DigitalCatalog\Shared\Errors\UnauthorizedError;
use DigitalCatalog\Shared\Http\HttpRequest;
use DigitalCatalog\Shared\Security\Csrf;

final class SessionCookie
{
    public static function set(string $rawToken, DateTimeImmutable $expiresAt, string $appUrl): void
    {
        setcookie(AuthConstants::SESSION_COOKIE_NAME, $rawToken, [
            'expires' => $expiresAt->getTimestamp(),
            'path' => '/',
            'secure' => str_starts_with(strtolower($appUrl), 'https://'),
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
    }

    public static function clear(string $appUrl): void
    {
        setcookie(AuthConstants::SESSION_COOKIE_NAME, '', [
            'expires' => 1,
            'path' => '/',
            'secure' => str_starts_with(strtolower($appUrl), 'https://'),
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
    }

    /**
     * @return array{
     *   rawToken: string,
     *   sessionId: string,
     *   csrfToken: string,
     *   user: array<string, mixed>
     * }
     */
    public static function requireAdminApiAuth(
        HttpRequest $request,
        AuthService $authService,
        string $appUrl,
        string $sessionSecret,
        bool $requireCsrf,
    ): array {
        $rawToken = $request->cookie(AuthConstants::SESSION_COOKIE_NAME) ?? '';
        $validated = $rawToken !== '' ? $authService->validateSession($rawToken) : null;
        if ($validated === null) {
            throw new UnauthorizedError('نشست معتبر مدیریت وجود ندارد. لطفاً وارد شوید.');
        }

        $sessionId = (string) $validated['session']['id'];
        if ($requireCsrf) {
            Csrf::assertValid($request, $appUrl, $sessionSecret, $sessionId);
        }

        return [
            'rawToken' => $rawToken,
            'sessionId' => $sessionId,
            'csrfToken' => (string) $validated['csrfToken'],
            'user' => $validated['user'],
        ];
    }
}
