<?php
declare(strict_types=1);

use DigitalCatalog\Infrastructure\Config\Container;
use DigitalCatalog\Infrastructure\Storage\LocalPersistentMediaStorage;
use DigitalCatalog\Modules\Authentication\AuthConstants;
use DigitalCatalog\Modules\Authentication\SessionCookie;
use DigitalCatalog\Modules\BusinessSettings\BusinessSettingsService;
use DigitalCatalog\Modules\QrCode\QrCodeService;
use DigitalCatalog\Shared\Config\AppConfig;
use DigitalCatalog\Shared\Errors\BadRequestError;
use DigitalCatalog\Shared\Errors\NotFoundError;
use DigitalCatalog\Shared\Errors\PayloadTooLargeError;
use DigitalCatalog\Shared\Errors\ValidationError;
use DigitalCatalog\Shared\Http\HttpRequest;
use DigitalCatalog\Shared\Http\JsonResponse;
use DigitalCatalog\Shared\Security\Csrf;
use DigitalCatalog\Shared\Text\Utf8;

$resolveBackendRoot = static function (): string {
    $envOverride = getenv('DC_BACKEND_ROOT');
    if (is_string($envOverride) && $envOverride !== '' && is_dir($envOverride)) {
        return rtrim($envOverride, DIRECTORY_SEPARATOR);
    }

    // Standard layout: public_html/backend/public/index.php -> public_html/backend
    $standardRoot = dirname(__DIR__);
    if (is_file($standardRoot . DIRECTORY_SEPARATOR . 'config' . DIRECTORY_SEPARATOR . 'bootstrap.php')) {
        return $standardRoot;
    }

    // Split-path layout (supports root or subdomain DocumentRoot, with or without public/ subfolder)
    for ($depth = 2; $depth <= 5; $depth++) {
        $homeCandidate = dirname(__DIR__, $depth) . DIRECTORY_SEPARATOR . 'digital-catalog-backend';
        if (is_file($homeCandidate . DIRECTORY_SEPARATOR . 'config' . DIRECTORY_SEPARATOR . 'bootstrap.php')) {
            return $homeCandidate;
        }
    }

    throw new RuntimeException('مسیر فایل‌های بک‌اند پیدا نشد.');
};

$backendRoot = $resolveBackendRoot();
require_once $backendRoot . DIRECTORY_SEPARATOR . 'config' . DIRECTORY_SEPARATOR . 'bootstrap.php';

$container = null;
try {
    $config = AppConfig::fromBackendRoot($backendRoot);
    $container = new Container($config);
    $request = HttpRequest::fromGlobals();

    $rawPath = $request->path;
    $path = $rawPath === '/' ? '/' : rtrim($rawPath, '/');
    $method = $request->method;

    // 1. GET /api/health
    if ($path === '/api/health' && $method === 'GET') {
        try {
            $container->db->fetchOne('SELECT 1 AS ok');
            JsonResponse::ok(['status' => 'ok', 'database' => 'ok']);
        } catch (Throwable $e) {
            $container->logger->error('Healthcheck database ping failed', ['error' => $e->getMessage()]);
            JsonResponse::sendRaw(
                503,
                'application/json; charset=utf-8',
                (string) json_encode([
                    'error' => [
                        'code' => 'SERVICE_UNAVAILABLE',
                        'message' => 'سرویس موقتاً در دسترس نیست.',
                        'details' => [],
                    ],
                ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            );
        }
    }

    // 2. GET /api/public/primary-business
    if ($path === '/api/public/primary-business' && $method === 'GET') {
        $slug = $container->getPublicCatalog->getPrimaryActiveSlug();
        JsonResponse::ok(['slug' => $slug]);
    }

    // 3. GET /api/public/catalog/{slug}
    if (preg_match('#^/api/public/catalog/([^/]+)$#', $path, $matches) === 1 && $method === 'GET') {
        $slug = rawurldecode($matches[1]);
        $catalog = $container->getPublicCatalog->getBySlug($slug);
        if ($catalog === null) {
            throw new NotFoundError('کاتالوگ موردنظر پیدا نشد.');
        }
        JsonResponse::ok($catalog);
    }

    // 4. GET /media/{filename}
    if (preg_match('#^/media/(.+)$#', $path, $matches) === 1 && $method === 'GET') {
        $filename = rawurldecode($matches[1]);
        if (preg_match(LocalPersistentMediaStorage::VALID_FILENAME_REGEX, $filename) !== 1) {
            throw new NotFoundError('فایل موردنظر پیدا نشد.');
        }

        $bytes = $container->storage->read($filename);
        if ($bytes === null) {
            throw new NotFoundError('فایل موردنظر پیدا نشد.');
        }

        JsonResponse::sendRaw(
            200,
            LocalPersistentMediaStorage::mimeTypeFromFilename($filename),
            $bytes,
            ['Cache-Control' => 'public, max-age=31536000, immutable'],
        );
    }

    // 5. POST /api/admin/auth/login
    if ($path === '/api/admin/auth/login' && $method === 'POST') {
        Csrf::assertOriginAllowed($request, $config->appUrl);
        $body = $request->json();

        $username = isset($body['username']) && is_string($body['username']) ? trim($body['username']) : '';
        $password = isset($body['password']) && is_string($body['password']) ? $body['password'] : '';
        $details = [];
        if ($username === '' || Utf8::strlen($username) > 64) {
            $details[] = ['field' => 'username', 'message' => 'نام کاربری الزامی است.'];
        }
        if ($password === '' || strlen($password) > 256) {
            $details[] = ['field' => 'password', 'message' => 'گذرواژه الزامی است.'];
        }
        if ($details !== []) {
            throw new ValidationError('اطلاعات واردشده معتبر نیست.', $details);
        }

        $ip = $request->extractClientIp($config->trustProxy);
        $result = $container->authService->login($username, $password, $ip);

        SessionCookie::set($result['rawToken'], $result['expiresAt'], $config->appUrl);
        JsonResponse::ok([
            'user' => [
                'id' => $result['user']['id'],
                'username' => $result['user']['username'],
            ],
            'csrfToken' => $result['csrfToken'],
        ]);
    }

    // 6. POST /api/admin/auth/logout
    if ($path === '/api/admin/auth/logout' && $method === 'POST') {
        $auth = SessionCookie::requireAdminApiAuth(
            $request,
            $container->authService,
            $config->appUrl,
            $config->sessionSecret,
            true,
        );
        $container->authService->logout($auth['rawToken']);
        SessionCookie::clear($config->appUrl);
        JsonResponse::noContent();
    }

    // 7. GET /api/admin/auth/session
    if ($path === '/api/admin/auth/session' && $method === 'GET') {
        $auth = SessionCookie::requireAdminApiAuth(
            $request,
            $container->authService,
            $config->appUrl,
            $config->sessionSecret,
            false,
        );
        $business = $container->businessRepo->findById((string) $auth['user']['businessId']);
        JsonResponse::ok([
            'user' => [
                'id' => $auth['user']['id'],
                'username' => $auth['user']['username'],
            ],
            'csrfToken' => $auth['csrfToken'],
            'business' => $business !== null
                ? [
                    'name' => $business['name'],
                    'slug' => $business['slug'],
                ]
                : null,
        ]);
    }

    // 8. GET /api/admin/dashboard
    if ($path === '/api/admin/dashboard' && $method === 'GET') {
        $auth = SessionCookie::requireAdminApiAuth(
            $request,
            $container->authService,
            $config->appUrl,
            $config->sessionSecret,
            false,
        );
        $dashboard = $container->businessSettingsService->getDashboard((string) $auth['user']['businessId']);
        JsonResponse::ok($dashboard);
    }

    // 9. POST /api/admin/media
    if ($path === '/api/admin/media' && $method === 'POST') {
        $auth = SessionCookie::requireAdminApiAuth(
            $request,
            $container->authService,
            $config->appUrl,
            $config->sessionSecret,
            true,
        );

        $container->actionRateLimiter->consume(
            'upload',
            (string) $auth['user']['id'],
            AuthConstants::UPLOAD_USER_MAX_ATTEMPTS,
            AuthConstants::UPLOAD_THROTTLE_WINDOW_MS,
            AuthConstants::UPLOAD_THROTTLE_BLOCK_MS,
        );

        $contentType = strtolower((string) ($request->header('content-type') ?? ''));
        if (!str_contains($contentType, 'multipart/form-data')) {
            throw new BadRequestError('درخواست آپلود باید در قالب multipart/form-data ارسال شود.');
        }

        if (!isset($_FILES['file']) || !is_array($_FILES['file'])) {
            throw new BadRequestError('فیلد فایل (`file`) در درخواست ارسال نشده است.');
        }

        $file = $_FILES['file'];
        $uploadError = isset($file['error']) ? (int) $file['error'] : UPLOAD_ERR_NO_FILE;
        if ($uploadError === UPLOAD_ERR_INI_SIZE || $uploadError === UPLOAD_ERR_FORM_SIZE) {
            throw new PayloadTooLargeError('حجم فایل ارسالی بیش از سقف مجاز است.');
        }
        if ($uploadError === UPLOAD_ERR_NO_FILE) {
            throw new ValidationError('فایل تصویر خالی است.');
        }
        if ($uploadError !== UPLOAD_ERR_OK) {
            throw new BadRequestError('دریافت فایل ارسالی ناموفق بود.');
        }

        $tmpName = isset($file['tmp_name']) && is_string($file['tmp_name']) ? $file['tmp_name'] : '';
        if ($tmpName === '' || !is_uploaded_file($tmpName)) {
            throw new BadRequestError('فایل آپلودی معتبر نیست.');
        }

        $bytes = file_get_contents($tmpName);
        if (!is_string($bytes)) {
            throw new BadRequestError('امکان خواندن فایل آپلودی وجود ندارد.');
        }

        $declaredMime = isset($file['type']) && is_string($file['type']) ? $file['type'] : '';
        $sizeBytes = isset($file['size']) ? (int) $file['size'] : strlen($bytes);

        $uploaded = $container->mediaService->upload(
            (string) $auth['user']['businessId'],
            $bytes,
            $declaredMime,
            $sizeBytes,
        );
        JsonResponse::ok($uploaded, null, 201);
    }

    // 10. DELETE /api/admin/media/{id}
    if (preg_match('#^/api/admin/media/([^/]+)$#', $path, $matches) === 1 && $method === 'DELETE') {
        $auth = SessionCookie::requireAdminApiAuth(
            $request,
            $container->authService,
            $config->appUrl,
            $config->sessionSecret,
            true,
        );
        $mediaId = rawurldecode($matches[1]);
        $container->mediaService->deleteOwnedMedia($mediaId, (string) $auth['user']['businessId']);
        JsonResponse::noContent();
    }

    // 11. GET & POST /api/admin/products
    if ($path === '/api/admin/products' && $method === 'GET') {
        $auth = SessionCookie::requireAdminApiAuth(
            $request,
            $container->authService,
            $config->appUrl,
            $config->sessionSecret,
            false,
        );
        $page = max(1, (int) ($request->query['page'] ?? 1) ?: 1);
        $pageSize = max(1, (int) ($request->query['pageSize'] ?? 50) ?: 50);
        $rawSort = $request->query['sort'] ?? null;
        $sort = in_array($rawSort, ['newest', 'name', 'sortOrder'], true) ? (string) $rawSort : 'sortOrder';

        $result = $container->productService->list((string) $auth['user']['businessId'], $page, $pageSize, $sort);
        JsonResponse::ok($result['items'], $result['meta']);
    }

    if ($path === '/api/admin/products' && $method === 'POST') {
        $auth = SessionCookie::requireAdminApiAuth(
            $request,
            $container->authService,
            $config->appUrl,
            $config->sessionSecret,
            true,
        );
        $body = $request->json();
        $created = $container->productService->create((string) $auth['user']['businessId'], $body);
        JsonResponse::ok($created, null, 201);
    }

    // 12. PATCH /api/admin/products/reorder (must precede /api/admin/products/{id})
    if ($path === '/api/admin/products/reorder' && $method === 'PATCH') {
        $auth = SessionCookie::requireAdminApiAuth(
            $request,
            $container->authService,
            $config->appUrl,
            $config->sessionSecret,
            true,
        );
        $body = $request->json();
        if (!isset($body['items']) || !is_array($body['items'])) {
            throw new ValidationError('اطلاعات واردشده معتبر نیست.', [
                ['field' => 'items', 'message' => 'فهرست مرتب‌سازی نامعتبر است.'],
            ]);
        }
        $updated = $container->productService->reorder((string) $auth['user']['businessId'], array_values($body['items']));
        JsonResponse::ok(['updated' => $updated]);
    }

    // 13. GET / PATCH / DELETE /api/admin/products/{id}
    if (preg_match('#^/api/admin/products/([^/]+)$#', $path, $matches) === 1) {
        $productId = rawurldecode($matches[1]);
        if ($method === 'GET') {
            $auth = SessionCookie::requireAdminApiAuth(
                $request,
                $container->authService,
                $config->appUrl,
                $config->sessionSecret,
                false,
            );
            $product = $container->productService->getById($productId, (string) $auth['user']['businessId']);
            JsonResponse::ok($product);
        }
        if ($method === 'PATCH') {
            $auth = SessionCookie::requireAdminApiAuth(
                $request,
                $container->authService,
                $config->appUrl,
                $config->sessionSecret,
                true,
            );
            $body = $request->json();
            $updated = $container->productService->update($productId, (string) $auth['user']['businessId'], $body);
            JsonResponse::ok($updated);
        }
        if ($method === 'DELETE') {
            $auth = SessionCookie::requireAdminApiAuth(
                $request,
                $container->authService,
                $config->appUrl,
                $config->sessionSecret,
                true,
            );
            $container->productService->delete($productId, (string) $auth['user']['businessId']);
            JsonResponse::noContent();
        }
    }

    // 14. GET & PATCH /api/admin/settings
    if ($path === '/api/admin/settings' && $method === 'GET') {
        $auth = SessionCookie::requireAdminApiAuth(
            $request,
            $container->authService,
            $config->appUrl,
            $config->sessionSecret,
            false,
        );
        $settings = $container->businessSettingsService->getSettings((string) $auth['user']['businessId']);
        JsonResponse::ok($settings);
    }

    if ($path === '/api/admin/settings' && $method === 'PATCH') {
        $auth = SessionCookie::requireAdminApiAuth(
            $request,
            $container->authService,
            $config->appUrl,
            $config->sessionSecret,
            true,
        );
        $body = $request->json();
        $updated = $container->businessSettingsService->updateSettings((string) $auth['user']['businessId'], $body);
        JsonResponse::ok($updated);
    }

    // 15. GET /api/admin/qr-code
    if ($path === '/api/admin/qr-code' && $method === 'GET') {
        $auth = SessionCookie::requireAdminApiAuth(
            $request,
            $container->authService,
            $config->appUrl,
            $config->sessionSecret,
            false,
        );

        $business = $container->businessRepo->findById((string) $auth['user']['businessId']);
        if ($business === null) {
            throw new NotFoundError('کسب‌وکار موردنظر پیدا نشد.');
        }

        $rawFormat = strtolower((string) ($request->query['format'] ?? 'svg'));
        if ($rawFormat !== 'svg' && $rawFormat !== 'png') {
            throw new ValidationError('فرمت خروجی QR باید svg یا png باشد.', [
                ['field' => 'format', 'message' => 'فرمت QR نامعتبر است.'],
            ]);
        }

        $size = QrCodeService::QR_DEFAULT_SIZE;
        if (array_key_exists('size', $request->query)) {
            $rawSize = trim((string) $request->query['size']);
            if (preg_match('/^-?\d+$/', $rawSize) !== 1) {
                throw new ValidationError('مقدار size باید عدد صحیح باشد.', [
                    ['field' => 'size', 'message' => 'اندازه نامعتبر است.'],
                ]);
            }
            $size = (int) $rawSize;
        }

        $download = ($request->query['download'] ?? '') === '1';
        $canonicalUrl = BusinessSettingsService::buildCatalogUrl($config->appUrl, (string) $business['slug']);
        $generated = $container->qrCodeService->generate($canonicalUrl, $rawFormat, $size);

        $headers = ['Cache-Control' => 'private, no-store'];
        if ($download) {
            $headers['Content-Disposition'] =
                'attachment; filename="catalog-qr-' . $business['slug'] . '.' . $generated['extension'] . '"';
        }

        JsonResponse::sendRaw(200, $generated['contentType'], $generated['body'], $headers);
    }

    throw new NotFoundError('مسیر درخواستی یافت نشد.');
} catch (Throwable $error) {
    JsonResponse::fromException($error, $container?->logger);
}
