<?php
declare(strict_types=1);

namespace DigitalCatalog\Infrastructure\Database;

use DigitalCatalog\Shared\Config\AppConfig;
use PDO;
use RuntimeException;

final class DatabaseFactory
{
    public static function create(AppConfig $config): DatabaseInterface
    {
        if (extension_loaded('pdo_mysql') && in_array('mysql', PDO::getAvailableDrivers(), true)) {
            return PdoMysqlDatabase::connect(
                $config->dbHost,
                $config->dbPort,
                $config->dbName,
                $config->dbUser,
                $config->dbPass,
            );
        }

        if (extension_loaded('mysqli')) {
            return MysqliDatabase::connect(
                $config->dbHost,
                $config->dbPort,
                $config->dbName,
                $config->dbUser,
                $config->dbPass,
            );
        }

        throw new RuntimeException('افزونه pdo_mysql یا mysqli برای اتصال به MySQL روی PHP فعال نیست.');
    }
}
