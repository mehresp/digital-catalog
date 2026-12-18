<?php
declare(strict_types=1);

date_default_timezone_set('UTC');

if (!defined('DC_AUTOLOADER_REGISTERED')) {
    define('DC_AUTOLOADER_REGISTERED', true);

    spl_autoload_register(static function (string $class): void {
        $prefix = 'DigitalCatalog\\';
        if (!str_starts_with($class, $prefix)) {
            return;
        }

        $relativeClass = substr($class, strlen($prefix));
        $baseDir = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'src' . DIRECTORY_SEPARATOR;
        $file = $baseDir . str_replace('\\', DIRECTORY_SEPARATOR, $relativeClass) . '.php';

        if (is_file($file)) {
            require_once $file;
        }
    });
}
