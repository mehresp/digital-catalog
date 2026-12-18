<?php
declare(strict_types=1);

namespace DigitalCatalog\Shared\Http;

use DigitalCatalog\Shared\Errors\BadRequestError;
use JsonException;

final class HttpRequest
{
    /**
     * @param array<string, string> $headers Lowercased header names
     * @param array<string, string> $query
     * @param array<string, string> $cookies
     */
    public function __construct(
        public readonly string $method,
        public readonly string $path,
        public readonly array $query,
        public readonly array $headers,
        public readonly array $cookies,
        public readonly string $rawBody,
        public readonly string $remoteAddr,
    ) {}

    public static function fromGlobals(): self
    {
        $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
        $requestUri = (string) ($_SERVER['REQUEST_URI'] ?? '/');
        $parsedPath = parse_url($requestUri, PHP_URL_PATH);
        $path = is_string($parsedPath) && $parsedPath !== '' ? $parsedPath : '/';

        $headers = [];
        if (function_exists('getallheaders')) {
            foreach (getallheaders() as $k => $v) {
                $headers[strtolower((string) $k)] = (string) $v;
            }
        }
        foreach ($_SERVER as $key => $value) {
            if (!is_string($value)) {
                continue;
            }
            if (str_starts_with($key, 'HTTP_')) {
                $headerName = strtolower(str_replace('_', '-', substr($key, 5)));
                $headers[$headerName] = $value;
            } elseif (in_array($key, ['CONTENT_TYPE', 'CONTENT_LENGTH'], true)) {
                $headers[strtolower(str_replace('_', '-', $key))] = $value;
            }
        }

        $query = [];
        foreach ($_GET as $k => $v) {
            if (is_scalar($v)) {
                $query[(string) $k] = (string) $v;
            }
        }

        $cookies = [];
        foreach ($_COOKIE as $k => $v) {
            if (is_scalar($v)) {
                $cookies[(string) $k] = (string) $v;
            }
        }

        $rawBody = file_get_contents('php://input');
        if ($rawBody === false) {
            $rawBody = '';
        }

        $remoteAddr = (string) ($_SERVER['REMOTE_ADDR'] ?? '');

        return new self(
            method: $method,
            path: $path,
            query: $query,
            headers: $headers,
            cookies: $cookies,
            rawBody: $rawBody,
            remoteAddr: $remoteAddr,
        );
    }

    public function header(string $name): ?string
    {
        return $this->headers[strtolower($name)] ?? null;
    }

    public function cookie(string $name): ?string
    {
        return $this->cookies[$name] ?? null;
    }

    /**
     * @return array<string, mixed>
     */
    public function json(): array
    {
        if (trim($this->rawBody) === '') {
            throw new BadRequestError('بدنه JSON درخواست نامعتبر یا ناقص است.');
        }

        try {
            $decoded = json_decode($this->rawBody, true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw new BadRequestError('بدنه JSON درخواست نامعتبر یا ناقص است.');
        }

        if (!is_array($decoded) || array_is_list($decoded)) {
            throw new BadRequestError('بدنه JSON درخواست باید یک آبجکت معتبر باشد.');
        }

        return $decoded;
    }

    public function extractClientIp(bool $trustProxy): string
    {
        if ($trustProxy) {
            $forwardedFor = $this->header('x-forwarded-for');
            if ($forwardedFor !== null && $forwardedFor !== '') {
                $parts = explode(',', $forwardedFor);
                $first = trim($parts[0]);
                if ($first !== '') {
                    return substr($first, 0, 64);
                }
            }

            $realIp = trim((string) ($this->header('x-real-ip') ?? ''));
            if ($realIp !== '') {
                return substr($realIp, 0, 64);
            }
        }

        $remote = trim($this->remoteAddr);
        return $remote !== '' ? substr($remote, 0, 64) : 'direct';
    }
}
