<?php
declare(strict_types=1);

use DigitalCatalog\Infrastructure\Config\Container;
use DigitalCatalog\Infrastructure\Database\DateTimeHelper;
use DigitalCatalog\Shared\Config\AppConfig;

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    header('Content-Type: text/plain; charset=utf-8');
    echo "Forbidden\n";
    exit(1);
}

$backendRoot = dirname(__DIR__);
require_once $backendRoot . DIRECTORY_SEPARATOR . 'config' . DIRECTORY_SEPARATOR . 'bootstrap.php';

$dryRun = in_array('--dry-run', $argv ?? [], true);

try {
    $config = AppConfig::fromBackendRoot($backendRoot);
    $container = new Container($config);

    $now = DateTimeHelper::now();
    $throttleCutoff = DateTimeHelper::addMilliseconds($now, -24 * 60 * 60 * 1000);
    $orphanCutoff = DateTimeHelper::addMilliseconds($now, -60 * 60 * 1000);

    $orphanMedia = $container->mediaRepo->findOrphansOlderThan($orphanCutoff);

    if ($dryRun) {
        $summary = [
            'dryRun' => true,
            'expiredSessionsCount' => $container->authRepo->countExpiredSessions($now),
            'staleThrottlesCount' => $container->authRepo->countStaleThrottles($throttleCutoff, $now),
            'orphanMediaCount' => count($orphanMedia),
        ];
        $container->logger->info('Maintenance cleanup dry-run summary', $summary);
        fwrite(STDOUT, json_encode($summary, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n");
        exit(0);
    }

    $deletedSessionsCount = $container->authRepo->deleteExpiredSessions($now);
    $deletedThrottlesCount = $container->authRepo->deleteStaleThrottles($throttleCutoff, $now);

    $deletedOrphanMediaCount = 0;
    foreach ($orphanMedia as $media) {
        if ($container->mediaRepo->deleteOrphanById($media['id'])) {
            $deletedOrphanMediaCount++;
            $container->storage->delete($media['storageKey']);
        }
    }

    $summary = [
        'dryRun' => false,
        'deletedSessionsCount' => $deletedSessionsCount,
        'deletedThrottlesCount' => $deletedThrottlesCount,
        'deletedOrphanMediaCount' => $deletedOrphanMediaCount,
    ];
    $container->logger->info('Maintenance cleanup completed', $summary);
    fwrite(STDOUT, json_encode($summary, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n");
    exit(0);
} catch (Throwable $e) {
    fwrite(STDERR, 'Maintenance cleanup failed: ' . $e->getMessage() . "\n");
    exit(1);
}
