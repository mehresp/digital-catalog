<?php
declare(strict_types=1);

namespace DigitalCatalog\Infrastructure\Config;

use DigitalCatalog\Infrastructure\Database\DatabaseFactory;
use DigitalCatalog\Infrastructure\Database\DatabaseInterface;
use DigitalCatalog\Infrastructure\Repositories\MysqlAuthRepository;
use DigitalCatalog\Infrastructure\Repositories\MysqlBusinessRepository;
use DigitalCatalog\Infrastructure\Repositories\MysqlMediaRepository;
use DigitalCatalog\Infrastructure\Repositories\MysqlProductRepository;
use DigitalCatalog\Infrastructure\Storage\LocalPersistentMediaStorage;
use DigitalCatalog\Modules\Authentication\ActionRateLimiter;
use DigitalCatalog\Modules\Authentication\AuthService;
use DigitalCatalog\Modules\BusinessSettings\BusinessSettingsService;
use DigitalCatalog\Modules\Catalog\GetPublicCatalogService;
use DigitalCatalog\Modules\Media\GdImageProcessor;
use DigitalCatalog\Modules\Media\MediaService;
use DigitalCatalog\Modules\Products\ProductService;
use DigitalCatalog\Modules\QrCode\QrCodeService;
use DigitalCatalog\Shared\Config\AppConfig;
use DigitalCatalog\Shared\Logging\Logger;

final class Container
{
    public readonly AppConfig $config;
    public readonly Logger $logger;
    public readonly DatabaseInterface $db;
    public readonly MysqlAuthRepository $authRepo;
    public readonly MysqlBusinessRepository $businessRepo;
    public readonly MysqlMediaRepository $mediaRepo;
    public readonly MysqlProductRepository $productRepo;
    public readonly LocalPersistentMediaStorage $storage;
    public readonly AuthService $authService;
    public readonly ActionRateLimiter $actionRateLimiter;
    public readonly MediaService $mediaService;
    public readonly ProductService $productService;
    public readonly BusinessSettingsService $businessSettingsService;
    public readonly GetPublicCatalogService $getPublicCatalog;
    public readonly QrCodeService $qrCodeService;

    public function __construct(AppConfig $config)
    {
        $this->config = $config;
        $this->logger = new Logger($config->logLevel);
        $this->db = DatabaseFactory::create($config);

        $this->authRepo = new MysqlAuthRepository($this->db);
        $this->businessRepo = new MysqlBusinessRepository($this->db);
        $this->mediaRepo = new MysqlMediaRepository($this->db);
        $this->productRepo = new MysqlProductRepository($this->db);

        $this->storage = new LocalPersistentMediaStorage($config->mediaStoragePath);
        $processor = new GdImageProcessor();

        $this->authService = new AuthService($this->authRepo, $config->sessionSecret, $this->logger);
        $this->actionRateLimiter = new ActionRateLimiter($this->authRepo, $config->sessionSecret);
        $this->mediaService = new MediaService(
            $this->mediaRepo,
            $this->storage,
            $processor,
            $config->maxUploadBytes,
            $this->logger,
        );
        $this->productService = new ProductService(
            $this->productRepo,
            $this->mediaRepo,
            $this->mediaService,
            $this->storage,
            $this->logger,
        );
        $this->businessSettingsService = new BusinessSettingsService(
            $this->businessRepo,
            $this->mediaRepo,
            $this->mediaService,
            $this->productService,
            $this->storage,
            $config->appUrl,
            $this->logger,
        );
        $this->getPublicCatalog = new GetPublicCatalogService(
            $this->businessRepo,
            $this->productRepo,
            $this->mediaRepo,
            $this->storage,
        );
        $this->qrCodeService = new QrCodeService();
    }

    public static function resolveBackendRoot(): string
    {
        $override = getenv('DC_BACKEND_ROOT');
        if (is_string($override) && $override !== '' && is_dir($override)) {
            return rtrim($override, DIRECTORY_SEPARATOR);
        }

        // Split-path option: /home/<user>/digital-catalog-backend outside public_html
        $defaultDir = dirname(__DIR__, 3);
        $outsideCandidate = dirname($defaultDir) . DIRECTORY_SEPARATOR . 'digital-catalog-backend';
        if (is_dir($outsideCandidate) && is_file($outsideCandidate . DIRECTORY_SEPARATOR . 'config' . DIRECTORY_SEPARATOR . 'bootstrap.php')) {
            return $outsideCandidate;
        }

        return $defaultDir;
    }
}
