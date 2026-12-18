<?php
declare(strict_types=1);

namespace DigitalCatalog\Shared\Config;

use RuntimeException;

final class AppConfig
{
    public function __construct(
        public readonly string $backendRoot,
        public readonly string $nodeEnv,
        public readonly string $appUrl,
        public readonly string $dbHost,
        public readonly int $dbPort,
        public readonly string $dbName,
        public readonly string $dbUser,
        public readonly string $dbPass,
        public readonly string $sessionSecret,
        public readonly bool $trustProxy,
        public readonly string $mediaStoragePath,
        public readonly int $maxUploadBytes,
        public readonly string $logLevel,
        public readonly string $installToken,
    ) {}

    public static function fromBackendRoot(string $backendRoot, bool $requireInstallTokenOnly = false): self
    {
        $resolvedRoot = rtrim($backendRoot, DIRECTORY_SEPARATOR);
        $envVars = self::loadMergedEnv($resolvedRoot);

        $get = static function (string $key, ?string $default = null) use ($envVars): ?string {
            $processVal = $_ENV[$key] ?? $_SERVER[$key] ?? getenv($key);
            if (is_string($processVal) && $processVal !== '') {
                return $processVal;
            }
            if (array_key_exists($key, $envVars)) {
                return $envVars[$key];
            }
            return $default;
        };

        $nodeEnv = strtolower(trim((string) ($get('APP_ENV') ?? $get('NODE_ENV', 'production'))));
        if (!in_array($nodeEnv, ['development', 'test', 'production'], true)) {
            $nodeEnv = 'production';
        }

        $rawAppUrl = trim((string) $get('APP_URL', ''));
        if ($rawAppUrl === '') {
            throw new RuntimeException('تنظیم APP_URL در فایل .env الزامی است.');
        }
        $parsedAppUrl = parse_url($rawAppUrl);
        $scheme = isset($parsedAppUrl['scheme']) ? strtolower($parsedAppUrl['scheme']) : '';
        if ($parsedAppUrl === false || !in_array($scheme, ['http', 'https'], true) || empty($parsedAppUrl['host'])) {
            throw new RuntimeException('مقدار APP_URL باید یک نشانی معتبر با http یا https باشد.');
        }
        $appUrl = rtrim($rawAppUrl, '/');

        [$dbHost, $dbPort, $dbName, $dbUser, $dbPass] = self::resolveDatabaseConfig($get);

        $sessionSecret = (string) $get('SESSION_SECRET', '');
        if (strlen($sessionSecret) < 32 || str_starts_with($sessionSecret, 'REPLACE_WITH_')) {
            if (!$requireInstallTokenOnly) {
                throw new RuntimeException('مقدار SESSION_SECRET باید حداقل ۳۲ کاراکتر تصادفی و امن باشد.');
            }
        }

        $trustProxyRaw = strtolower(trim((string) $get('TRUST_PROXY', 'false')));
        $trustProxy = $trustProxyRaw === 'true' || $trustProxyRaw === '1';

        $rawMediaPath = trim((string) $get('MEDIA_STORAGE_PATH', './storage/media'));
        if ($rawMediaPath === '') {
            $rawMediaPath = './storage/media';
        }
        $mediaStoragePath = self::resolvePath($resolvedRoot, $rawMediaPath);

        $maxUploadRaw = (int) ($get('MAX_UPLOAD_BYTES', '5242880') ?? 5242880);
        $maxUploadBytes = $maxUploadRaw > 0 ? $maxUploadRaw : 5_242_880;

        $logLevel = strtolower(trim((string) $get('LOG_LEVEL', 'info')));
        if (!in_array($logLevel, ['debug', 'info', 'warn', 'error'], true)) {
            $logLevel = 'info';
        }

        $installToken = trim((string) $get('INSTALL_TOKEN', ''));

        return new self(
            backendRoot: $resolvedRoot,
            nodeEnv: $nodeEnv,
            appUrl: $appUrl,
            dbHost: $dbHost,
            dbPort: $dbPort,
            dbName: $dbName,
            dbUser: $dbUser,
            dbPass: $dbPass,
            sessionSecret: $sessionSecret,
            trustProxy: $trustProxy,
            mediaStoragePath: $mediaStoragePath,
            maxUploadBytes: $maxUploadBytes,
            logLevel: $logLevel,
            installToken: $installToken,
        );
    }

    /**
     * @return array<string, string>
     */
    private static function loadMergedEnv(string $backendRoot): array
    {
        $candidates = [
            dirname($backendRoot) . DIRECTORY_SEPARATOR . '.env',
            $backendRoot . DIRECTORY_SEPARATOR . '.env',
        ];

        $merged = [];
        foreach ($candidates as $path) {
            foreach (EnvLoader::parseFile($path) as $k => $v) {
                $merged[$k] = $v;
            }
        }
        return $merged;
    }

    /**
     * @param callable(string, ?string=): ?string $get
     * @return array{0: string, 1: int, 2: string, 3: string, 4: string}
     */
    private static function resolveDatabaseConfig(callable $get): array
    {
        $dbName = trim((string) $get('DB_NAME', ''));
        $dbUser = trim((string) $get('DB_USER', ''));
        $dbHost = trim((string) $get('DB_HOST', 'localhost'));
        $dbPort = (int) ($get('DB_PORT', '3306') ?? 3306);
        $dbPass = (string) $get('DB_PASS', '');

        if ($dbName !== '' && $dbUser !== '') {
            return [
                $dbHost !== '' ? $dbHost : 'localhost',
                $dbPort > 0 ? $dbPort : 3306,
                $dbName,
                $dbUser,
                $dbPass,
            ];
        }

        $databaseUrl = trim((string) $get('DATABASE_URL', ''));
        if ($databaseUrl === '' || str_starts_with($databaseUrl, 'REPLACE_WITH_')) {
            throw new RuntimeException('تنظیمات اتصال دیتابیس (DB_NAME / DB_USER یا DATABASE_URL) وارد نشده است.');
        }

        $parts = parse_url($databaseUrl);
        if ($parts === false || empty($parts['host']) || empty($parts['path']) || !isset($parts['user'])) {
            throw new RuntimeException('فرمت DATABASE_URL نامعتبر است.');
        }

        $parsedDbName = ltrim($parts['path'], '/');
        if ($parsedDbName === '') {
            throw new RuntimeException('نام دیتابیس در DATABASE_URL مشخص نشده است.');
        }

        return [
            $parts['host'],
            isset($parts['port']) ? (int) $parts['port'] : 3306,
            urldecode($parsedDbName),
            urldecode($parts['user']),
            isset($parts['pass']) ? urldecode($parts['pass']) : '',
        ];
    }

    private static function resolvePath(string $baseDir, string $target): string
    {
        if (str_starts_with($target, '/') || preg_match('/^[A-Za-z]:[\\\\\\/]/', $target) === 1) {
            return rtrim($target, DIRECTORY_SEPARATOR);
        }

        $combined = $baseDir . DIRECTORY_SEPARATOR . $target;
        $parts = [];
        foreach (explode(DIRECTORY_SEPARATOR, str_replace(['/', '\\'], DIRECTORY_SEPARATOR, $combined)) as $segment) {
            if ($segment === '' || $segment === '.') {
                continue;
            }
            if ($segment === '..') {
                array_pop($parts);
                continue;
            }
            $parts[] = $segment;
        }

        $prefix = str_starts_with($baseDir, DIRECTORY_SEPARATOR) ? DIRECTORY_SEPARATOR : '';
        return $prefix . implode(DIRECTORY_SEPARATOR, $parts);
    }
}
