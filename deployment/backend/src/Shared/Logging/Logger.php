<?php
declare(strict_types=1);

namespace DigitalCatalog\Shared\Logging;

final class Logger
{
    private const LEVEL_PRIORITY = [
        'debug' => 10,
        'info' => 20,
        'warn' => 30,
        'error' => 40,
    ];

    private const SENSITIVE_KEYS = [
        'password' => true,
        'passwordHash' => true,
        'token' => true,
        'tokenHash' => true,
        'rawToken' => true,
        'sessionSecret' => true,
        'SESSION_SECRET' => true,
        'DB_PASS' => true,
        'DATABASE_URL' => true,
        'INSTALL_TOKEN' => true,
        'authorization' => true,
        'cookie' => true,
    ];

    public function __construct(private readonly string $minLevel = 'info') {}

    /**
     * @param array<string, mixed> $meta
     */
    public function debug(string $message, array $meta = []): void
    {
        $this->write('debug', $message, $meta);
    }

    /**
     * @param array<string, mixed> $meta
     */
    public function info(string $message, array $meta = []): void
    {
        $this->write('info', $message, $meta);
    }

    /**
     * @param array<string, mixed> $meta
     */
    public function warn(string $message, array $meta = []): void
    {
        $this->write('warn', $message, $meta);
    }

    /**
     * @param array<string, mixed> $meta
     */
    public function error(string $message, array $meta = []): void
    {
        $this->write('error', $message, $meta);
    }

    /**
     * @param array<string, mixed> $meta
     */
    private function write(string $level, string $message, array $meta): void
    {
        $threshold = self::LEVEL_PRIORITY[$this->minLevel] ?? 20;
        $priority = self::LEVEL_PRIORITY[$level] ?? 20;
        if ($priority < $threshold) {
            return;
        }

        $entry = [
            'timestamp' => gmdate('Y-m-d\TH:i:s') . '.000Z',
            'level' => $level,
            'message' => $message,
        ];
        if ($meta !== []) {
            $entry['meta'] = self::redact($meta);
        }

        $line = json_encode($entry, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($line !== false) {
            error_log($line);
        }
    }

    private static function redact(mixed $value): mixed
    {
        if (!is_array($value)) {
            return $value;
        }

        $out = [];
        foreach ($value as $k => $v) {
            if (is_string($k) && isset(self::SENSITIVE_KEYS[$k])) {
                $out[$k] = '[REDACTED]';
            } else {
                $out[$k] = self::redact($v);
            }
        }
        return $out;
    }
}
