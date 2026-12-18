<?php
declare(strict_types=1);

namespace DigitalCatalog\Shared\Http;

use DigitalCatalog\Shared\Errors\DomainError;
use DigitalCatalog\Shared\Errors\RateLimitError;
use DigitalCatalog\Shared\Logging\Logger;
use Throwable;

final class JsonResponse
{
    private const SECURITY_HEADERS = [
        'X-Content-Type-Options' => 'nosniff',
        'Referrer-Policy' => 'strict-origin-when-cross-origin',
        'X-Frame-Options' => 'DENY',
    ];

    /**
     * @param array<string, mixed>|null $meta
     * @param array<string, string> $headers
     */
    public static function ok(mixed $data, ?array $meta = null, int $status = 200, array $headers = []): never
    {
        $payload = ['data' => $data];
        if ($meta !== null) {
            $payload['meta'] = $meta;
        }

        self::sendJson($payload, $status, $headers);
    }

    /**
     * @param array<string, string> $headers
     */
    public static function noContent(array $headers = []): never
    {
        http_response_code(204);
        self::emitDefaultHeaders($headers);
        exit;
    }

    /**
     * @param array<string, string> $headers
     */
    public static function sendRaw(int $status, string $contentType, string $body, array $headers = []): never
    {
        http_response_code($status);
        header('Content-Type: ' . $contentType);
        self::emitDefaultHeaders($headers);
        echo $body;
        exit;
    }

    public static function fromException(Throwable $error, ?Logger $logger = null): never
    {
        if ($error instanceof DomainError) {
            $headers = [];
            if ($error instanceof RateLimitError) {
                $headers['Retry-After'] = (string) $error->retryAfterSeconds;
            }

            self::sendJson(
                [
                    'error' => [
                        'code' => $error->errorCode,
                        'message' => $error->getMessage(),
                        'details' => $error->details,
                    ],
                ],
                $error->statusCode,
                $headers,
            );
        }

        $logger?->error('Unhandled API error', ['error' => $error->getMessage()]);
        if ($logger === null) {
            error_log('Unhandled API error: ' . $error->getMessage());
        }

        self::sendJson(
            [
                'error' => [
                    'code' => 'INTERNAL_ERROR',
                    'message' => 'خطای داخلی سرور رخ داد.',
                    'details' => [],
                ],
            ],
            500,
        );
    }

    /**
     * @param array<string, mixed> $payload
     * @param array<string, string> $headers
     */
    private static function sendJson(array $payload, int $status, array $headers = []): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        self::emitDefaultHeaders($headers);
        echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
        exit;
    }

    /**
     * @param array<string, string> $extraHeaders
     */
    private static function emitDefaultHeaders(array $extraHeaders): void
    {
        foreach (self::SECURITY_HEADERS as $k => $v) {
            header($k . ': ' . $v);
        }
        if (!isset($extraHeaders['Cache-Control'])) {
            header('Cache-Control: private, no-store');
        }
        foreach ($extraHeaders as $k => $v) {
            header($k . ': ' . $v);
        }
    }
}
