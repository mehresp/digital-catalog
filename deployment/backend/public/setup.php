<?php
declare(strict_types=1);

use DigitalCatalog\Infrastructure\Config\Container;
use DigitalCatalog\Infrastructure\Database\DatabaseInterface;
use DigitalCatalog\Shared\Config\AppConfig;
use DigitalCatalog\Shared\Errors\ForbiddenError;
use DigitalCatalog\Shared\Errors\ValidationError;
use DigitalCatalog\Shared\Http\HttpRequest;
use DigitalCatalog\Shared\Http\JsonResponse;
use DigitalCatalog\Shared\Security\Csrf;
use DigitalCatalog\Shared\Security\PasswordHasher;
use DigitalCatalog\Shared\Text\Utf8;
use DigitalCatalog\Shared\Validation\ContactValidator;

$resolveBackendRoot = static function (): string {
    $envOverride = getenv('DC_BACKEND_ROOT');
    if (is_string($envOverride) && $envOverride !== '' && is_dir($envOverride)) {
        return rtrim($envOverride, DIRECTORY_SEPARATOR);
    }

    $standardRoot = dirname(__DIR__);
    if (is_file($standardRoot . DIRECTORY_SEPARATOR . 'config' . DIRECTORY_SEPARATOR . 'bootstrap.php')) {
        return $standardRoot;
    }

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

$request = HttpRequest::fromGlobals();
$acceptHeader = strtolower((string) ($request->header('accept') ?? ''));
$contentTypeHeader = strtolower((string) ($request->header('content-type') ?? ''));
$wantsJson = str_contains($acceptHeader, 'application/json') || str_contains($contentTypeHeader, 'application/json');

$lockFile = $backendRoot . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . '.installed.lock';
$writeLockFile = static function (string $path): void {
    $dir = dirname($path);
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    @file_put_contents($path, gmdate('c') . "\n", LOCK_EX);
};

$renderHtml = static function (int $status, string $title, string $bodyHtml): never {
    http_response_code($status);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: private, no-store');
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    echo '<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="utf-8" />'
        . '<meta name="viewport" content="width=device-width, initial-scale=1" />'
        . '<title>' . htmlspecialchars($title, ENT_QUOTES, 'UTF-8') . '</title>'
        . '<style>'
        . 'body{font-family:system-ui,-apple-system,Tahoma,sans-serif;background:#f1f5f9;color:#0f172a;margin:0;padding:24px;}'
        . '.card{max-width:520px;margin:32px auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:28px;box-shadow:0 1px 3px rgba(0,0,0,.06);}'
        . 'h1{margin:0 0 8px;font-size:20px;}p{color:#475569;font-size:14px;line-height:1.7;}'
        . 'label{display:block;font-size:13px;font-weight:600;margin:14px 0 6px;color:#334155;}'
        . 'input{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;}'
        . 'button{margin-top:18px;width:100%;padding:11px 16px;background:#0f172a;color:#fff;border:0;border-radius:8px;font-size:14px;font-weight:600;cursor:pointer;}'
        . '.alert{padding:12px 14px;border-radius:8px;font-size:13px;margin:14px 0;line-height:1.7;}'
        . '.err{background:#fef2f2;border:1px solid #fecaca;color:#991b1b;}'
        . '.ok{background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;}'
        . '.btn{display:inline-block;margin-top:14px;padding:10px 16px;background:#0f172a;color:#fff;border-radius:8px;text-decoration:none;font-size:14px;}'
        . 'code{background:#e2e8f0;padding:2px 6px;border-radius:4px;font-size:12px;}'
        . '</style></head><body><div class="card">' . $bodyHtml . '</div></body></html>';
    exit;
};

$container = null;
try {
    if (is_file($lockFile)) {
        throw new ForbiddenError('نصب اولیه قبلاً تکمیل و قفل شده است.');
    }

    $config = AppConfig::fromBackendRoot($backendRoot);
    if (
        $config->installToken === '' ||
        strlen($config->installToken) < 16 ||
        str_starts_with($config->installToken, 'REPLACE_WITH_')
    ) {
        throw new ForbiddenError('INSTALL_TOKEN در فایل .env تنظیم نشده یا طول آن کمتر از ۱۶ کاراکتر است.');
    }

    $container = new Container($config);

    // Verify DB is clean (atomic lock if already initialized)
    if ($container->authRepo->countUsers() > 0 || $container->businessRepo->countBusinesses() > 0) {
        $writeLockFile($lockFile);
        throw new ForbiddenError('دیتابیس قبلاً راه‌اندازی شده و دسترسی به صفحه نصب بسته است.');
    }

    $errorBanner = '';

    if ($request->method === 'GET') {
        if ($wantsJson) {
            JsonResponse::ok(['ready' => true]);
        }

        $renderHtml(
            200,
            'راه‌اندازی اولیه کاتالوگ دیجیتال',
            '<h1>راه‌اندازی اولیه کاتالوگ دیجیتال</h1>'
            . '<p>این فرم فقط یک‌بار پیش از ساخت اولین مدیر فعال است. برای ادامه، توکن نصب <code>INSTALL_TOKEN</code> موجود در فایل <code>.env</code> و مشخصات کسب‌وکار و مدیر را وارد کنید.</p>'
            . '<form method="POST" action="/setup.php">'
            . '<label for="installToken">توکن امنیتی نصب (INSTALL_TOKEN) *</label>'
            . '<input id="installToken" name="installToken" type="password" dir="ltr" required autocomplete="off" />'
            . '<label for="businessName">نام کسب‌وکار *</label>'
            . '<input id="businessName" name="businessName" type="text" required maxlength="160" placeholder="نام فروشگاه یا شرکت" />'
            . '<label for="businessSlug">شناسه آدرس کاتالوگ (Slug انگلیسی) *</label>'
            . '<input id="businessSlug" name="businessSlug" type="text" dir="ltr" required maxlength="100" placeholder="my-business" />'
            . '<label for="adminUsername">نام کاربری مدیر (انگلیسی، حداقل ۳ کاراکتر) *</label>'
            . '<input id="adminUsername" name="adminUsername" type="text" dir="ltr" required maxlength="64" autocomplete="username" />'
            . '<label for="adminPassword">گذرواژه مدیر (حداقل ۱۰ کاراکتر) *</label>'
            . '<input id="adminPassword" name="adminPassword" type="password" dir="ltr" required minlength="10" autocomplete="new-password" />'
            . '<button type="submit">ایجاد کسب‌وکار و حساب مدیر</button>'
            . '</form>',
        );
    }

    if ($request->method !== 'POST') {
        throw new ForbiddenError('متد درخواست مجاز نیست.');
    }

    Csrf::assertOriginAllowed($request, $config->appUrl);

    $ip = $request->extractClientIp($config->trustProxy);
    $container->actionRateLimiter->consume(
        'setup',
        $ip,
        5,
        15 * 60 * 1000,
        15 * 60 * 1000,
    );

    $input = str_contains($contentTypeHeader, 'application/json') ? $request->json() : $_POST;

    $submittedToken = isset($input['installToken']) && is_string($input['installToken'])
        ? trim($input['installToken'])
        : '';
    if ($submittedToken === '' || !hash_equals($config->installToken, $submittedToken)) {
        throw new ForbiddenError('توکن نصب (INSTALL_TOKEN) نامعتبر است.');
    }

    $businessName = isset($input['businessName']) && is_string($input['businessName'])
        ? trim($input['businessName'])
        : '';
    if ($businessName === '' || Utf8::strlen($businessName) > 160) {
        throw new ValidationError('نام کسب‌وکار باید بین ۱ تا ۱۶۰ کاراکتر باشد.', [
            ['field' => 'businessName', 'message' => 'نام کسب‌وکار نامعتبر است.'],
        ]);
    }

    $rawSlug = isset($input['businessSlug']) && is_string($input['businessSlug']) ? $input['businessSlug'] : '';
    $businessSlug = ContactValidator::validateSlug($rawSlug);

    $adminUsername = isset($input['adminUsername']) && is_string($input['adminUsername'])
        ? trim($input['adminUsername'])
        : '';
    if (preg_match('/^[a-zA-Z0-9_.-]{3,64}$/', $adminUsername) !== 1) {
        throw new ValidationError(
            'نام کاربری مدیر باید ۳ تا ۶۴ کاراکتر انگلیسی (حروف، اعداد، _، . یا -) باشد.',
            [['field' => 'adminUsername', 'message' => 'نام کاربری نامعتبر است.']],
        );
    }

    $adminPassword = isset($input['adminPassword']) && is_string($input['adminPassword'])
        ? $input['adminPassword']
        : '';
    $passwordHash = PasswordHasher::hash($adminPassword);

    $created = $container->db->transaction(function (DatabaseInterface $tx) use (
        $container,
        $businessName,
        $businessSlug,
        $adminUsername,
        $passwordHash,
        $lockFile,
        $writeLockFile,
    ): array {
        if ($container->authRepo->countUsers() > 0 || $container->businessRepo->countBusinesses() > 0) {
            $writeLockFile($lockFile);
            throw new ForbiddenError('دیتابیس قبلاً راه‌اندازی شده و قفل است.');
        }

        $business = $container->businessRepo->createWithSettings([
            'name' => $businessName,
            'slug' => $businessSlug,
            'themeId' => 'corporate',
            'productLayout' => 'grid',
        ]);

        $user = $container->authRepo->createUser(
            (string) $business['id'],
            $adminUsername,
            $passwordHash,
        );

        return ['business' => $business, 'user' => $user];
    });

    $writeLockFile($lockFile);
    $container->logger->info('Initial setup completed via setup.php', [
        'businessSlug' => $businessSlug,
        'adminUsername' => $adminUsername,
    ]);

    if ($wantsJson) {
        JsonResponse::ok([
            'business' => [
                'id' => $created['business']['id'],
                'name' => $created['business']['name'],
                'slug' => $created['business']['slug'],
            ],
            'user' => [
                'id' => $created['user']['id'],
                'username' => $created['user']['username'],
            ],
        ], null, 201);
    }

    $renderHtml(
        201,
        'نصب با موفقیت انجام شد',
        '<h1>نصب با موفقیت تکمیل شد</h1>'
        . '<div class="alert ok">'
        . 'کسب‌وکار <strong>' . htmlspecialchars($businessName, ENT_QUOTES, 'UTF-8') . '</strong> و حساب مدیر <code>' . htmlspecialchars($adminUsername, ENT_QUOTES, 'UTF-8') . '</code> ساخته شدند و فایل قفل نصب ایجاد گردید.'
        . '</div>'
        . '<p><strong>اقدام امنیتی ضروری:</strong> اکنون از طریق File Manager در cPanel مقدار <code>INSTALL_TOKEN</code> را از فایل <code>.env</code> پاک کرده و در صورت تمایل فایل <code>backend/public/setup.php</code> را حذف کنید.</p>'
        . '<a class="btn" href="/admin/login">ورود به پنل مدیریت</a>',
    );
} catch (Throwable $error) {
    if ($wantsJson) {
        JsonResponse::fromException($error, $container?->logger);
    }

    $status = $error instanceof \DigitalCatalog\Shared\Errors\DomainError ? $error->statusCode : 500;
    $msg = htmlspecialchars($error->getMessage(), ENT_QUOTES, 'UTF-8');
    $renderHtml(
        $status,
        'وضعیت نصب کاتالوگ',
        '<h1>وضعیت صفحه نصب</h1>'
        . '<div class="alert err">' . $msg . '</div>'
        . '<p>در صورت اتمام نصب می‌توانید مستقیماً وارد پنل مدیریت شوید.</p>'
        . '<a class="btn" href="/admin/login">رفتن به صفحه ورود مدیر</a>',
    );
}
