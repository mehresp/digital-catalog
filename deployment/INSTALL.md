# راهنمای نصب و استقرار سامانه کاتالوگ دیجیتال روی هاست اشتراکی cPanel (بدون Terminal و SSH)

این راهنما دقیقاً مطابق ساختار بسته `deployment/` و مشخصات هاست شما (مسیر خانه `/home/h458160`، پنل cPanel، وب‌سرور Apache، PHP و MySQL 8.0) نوشته شده است و هیچ نیازی به **Node.js**، **Composer** یا دسترسی **Terminal/SSH** ندارد.

---

## ۱. پیش‌نیازهای فنی هاست (نسخه PHP و Extensionها)

پیش از شروع، در بخش **Select PHP Version** یا **MultiPHP Manager** در cPanel موارد زیر را بررسی کنید:

- **نسخه PHP موردنیاز:** `PHP 8.1` یا بالاتر (پیشنهادی: `PHP 8.2` یا `PHP 8.3`).
- **Extensionهای ضروری PHP:**
  - **`pdo_mysql`** (اصلی) یا **`mysqli`** (جایگزین خودکار) — برای اتصال امن به MySQL 8.0
  - **`gd`** با پشتیبانی `WebP`، `JPEG` و `PNG` (یا `imagick`) — برای اعتبارسنجی، حذف EXIF، تغییر اندازه و بهینه‌سازی تصاویر (در صورت نبود کتابخانه `webp` در GD/Imagick، بک‌اند به‌طور خودکار به خروجی ایمن `PNG`/`JPEG` سوییچ می‌کند تا عملکرد آپلود قطع نشود)
  - **`json`**، **`mbstring`**، **`openssl`**، **`zlib`** (به‌صورت پیش‌فرض در PHP 8.x فعال‌اند؛ برای هش رمز، HMAC/CSRF و تولید PNG کدهای QR)
- **Extensionهای توصیه‌شده:**
  - **`exif`** — برای اصلاح خودکار چرخش تصاویر دوربین موبایل هنگام آپلود (در صورت نبود، آپلود همچنان انجام می‌شود)
  - **`fileinfo`**
- **ماژول‌های Apache:** `mod_rewrite` و `mod_headers` (به‌صورت استاندارد روی cPanel فعال هستند).

---

## ۲. ساختار بسته استقرار (`deployment/`)

```text
deployment/
├── dist/                   # فایل‌های استاتیک Frontend (خروجی HTML/CSS/JS بدون اطلاعات حساس)
├── backend/                # بک‌اند خالص PHP 8.1+ (بدون نیاز به Composer)
│   ├── public/             # نقاط ورود HTTP (index.php و setup.php)
│   ├── config/             # autoloader و بوت‌استرپ
│   ├── src/                # منطق دامنه، احراز هویت، پردازش تصویر و QR
│   ├── storage/media/      # محل ذخیره فایل‌های رسانه (غیرقابل دسترس مستقیم از وب)
│   └── cli/                # اسکریپت نگهداری برای Cron Job
├── database/
│   └── install.sql         # فایل ساخت جداول MySQL 8.0 برای Import در phpMyAdmin
├── .htaccess               # مسیریابی Apache، هدرهای امنیتی و مسدودسازی فایل‌های حساس
├── .env.example            # الگوی تنظیمات محیطی
└── INSTALL.md              # همین راهنما
```

---

## ۳. گام اول: ساخت دیتابیس در cPanel و Import کردن `install.sql`

1. وارد **cPanel** شوید و بخش **MySQL Databases** (یا **Manage My Databases**) را باز کنید.
2. در بخش **Create New Database** یک دیتابیس جدید بسازید (مثلاً `h458160_catalog`).
3. در بخش **MySQL Users -> Add New User** یک کاربر دیتابیس با **گذرواژه قوی و تصادفی** بسازید (مثلاً `h458160_cat_user`).
4. در بخش **Add User To Database** این کاربر را به دیتابیس ساخته‌شده متصل کنید و تیک **ALL PRIVILEGES** را بزنید و ذخیره کنید.
5. به صفحه اصلی cPanel برگردید و **phpMyAdmin** را باز کنید.
6. از ستون سمت چپ، **دقیقاً نام دیتابیس جدید را انتخاب کنید** تا وارد آن شوید.
7. از منوی بالا روی تب **Import** کلیک کنید، فایل `deployment/database/install.sql` را انتخاب کنید و دکمه **Import / Go** را بزنید.
8. پس از اتمام، مطمئن شوید ۷ جدول زیر ساخته شده‌اند:  
   `businesses`, `business_settings`, `users`, `media`, `products`, `sessions`, `auth_throttles`.

---

## ۴. گام دوم: آپلود فایل‌ها از طریق File Manager در cPanel

در **cPanel -> File Manager** دو روش استقرار پشتیبانی می‌شود. **روش الف (پیشنهادی امن‌تر)** فایل‌های بک‌اند و تصاویر را کاملاً خارج از پوشه وب (`public_html`) نگه می‌دارد؛ کد سیستم هر دو حالت را به‌صورت خودکار تشخیص می‌دهد.

### روش الف (پیشنهادی): جداسازی کامل کد و رسانه خارج از `public_html`

1. داخل پوشه ریشه هاست (`/home/h458160`) یک پوشه به نام **`digital-catalog-backend`** بسازید.
2. تمام محتویات داخل `deployment/backend/` (شامل `config/`, `src/`, `cli/`, `storage/`, `public/`, `.htaccess`) را در `/home/h458160/digital-catalog-backend/` آپلود کنید.
3. داخل `/home/h458160/public_html/` (یا ریشه دامنه/ساب‌دامنه موردنظر مثل `/home/h458160/public_html/catalog/`):
   - تمام **محتویات داخل `deployment/dist/`** (`index.html`, `404.html`, `_next/`, `admin/`, `c/`, `icons/`) را آپلود کنید (پوشه `dist` را نسازید؛ فایل‌های داخل آن مستقیماً داخل ریشه وب دامنه باشند).
   - فایل **`deployment/.htaccess`** را در ریشه وب دامنه (`.htaccess`) آپلود کنید (در File Manager از **Settings -> Show Hidden Files (dotfiles)** مطمئن شوید که فایل `.htaccess` را می‌بینید).
   - دو فایل ورودی عمومی `index.php` و `setup.php` (از `deployment/backend/public/`) را داخل `backend/public/` (یا مستقیم داخل `backend/`) در ریشه وب دامنه قرار دهید و فایل `deployment/backend/.htaccess` را در `backend/.htaccess` بگذارید (فایل `.htaccess` هر دو ساختار `backend/public/` و `backend/` را به‌طور خودکار پشتیبانی می‌کند).
4. فایل `.env` خود را داخل `/home/h458160/digital-catalog-backend/.env` بسازید (توضیح در گام بعد).  
   _(توصیه برای `MEDIA_STORAGE_PATH`: در `.env` مقدار `./storage/media` بگذارید تا در `/home/h458160/digital-catalog-backend/storage/media` و کاملاً خارج از `public_html` ذخیره شود.)_

### روش ب (ساده): قرارگیری یکپارچه در `public_html`

1. تمام محتویات داخل **`deployment/dist/`** و فایل **`deployment/.htaccess`** را مستقیماً در `/home/h458160/public_html/` آپلود کنید.
2. پوشه **`deployment/backend/`** را کامل در `/home/h458160/public_html/backend/` آپلود کنید.
3. تمام پوشه‌های حساس داخل `backend/` (`config`, `src`, `cli`, `storage`, `storage/media`) و ریشه `.htaccess` دارای قوانین صریح مسدودسازی (`Require all denied` / `RewriteRule`) هستند تا هیچ‌یک از وب قابل خواندن نباشند.

---

## ۵. گام سوم: ساخت و تنظیم فایل `.env`

1. در File Manager، فایل **`deployment/.env.example`** را با نام **`.env`** در پوشه **`backend/`** (یعنی `digital-catalog-backend/.env` در روش الف یا `public_html/backend/.env` در روش ب) ذخیره و با **Edit** ویرایش کنید.
2. مقادیر زیر را دقیقاً جایگزین کنید (هیچ مقدار نمونه یا `REPLACE_WITH_...` را باقی نگذارید):
   - **`APP_URL`**: آدرس کامل سایت با `https://` و بدون `/` انتهایی (مثال: `https://example.ir`)
   - **`DB_HOST`**: معمولاً `localhost`
   - **`DB_PORT`**: `3306`
   - **`DB_NAME`**, **`DB_USER`**, **`DB_PASS`**: اطلاعات دیتابیس ساخته‌شده در گام اول (اگر رمز شما شامل `#` یا کاراکتر خاص است، حتماً داخل `"..."` باشد).
   - **`SESSION_SECRET`**: یک رشته تصادفی بسیار قوی **حداقل ۶۴ کاراکتری** (مثلاً تولیدشده با Password Generator یا `openssl rand -hex 32` روی سیستم شخصی).
   - **`INSTALL_TOKEN`**: یک توکن تصادفی موقت **حداقل ۱۶ تا ۳۲ کاراکتری** برای اجرای یک‌باره صفحه نصب اولیه.
   - **`MEDIA_STORAGE_PATH`**: `./storage/media` (پیش‌فرض امن؛ مسیر پوشه `storage/media` نسبت به ریشه `backend/`).
   - **`TRUST_PROXY`**: اگر از کلودفلر یا ابرآروان پشت هاست استفاده نمی‌کنید روی `"false"` بگذارید.
3. در cPanel بخش **MultiPHP INI Editor** مطمئن شوید:
   - `upload_max_filesize` حداقل `8M`
   - `post_max_size` حداقل `10M`
     تنظیم شده باشد (تا آپلود تصاویر تا سقف ۵ مگابایت بدون خطا انجام شود).

---

## ۶. گام چهارم: راه‌اندازی اولین حساب مدیر (بدون Terminal)

1. در مرورگر خود آدرس زیر را باز کنید:  
   `https://YOUR_DOMAIN/setup.php`
2. موارد زیر را در فرم وارد کنید:
   - **توکن امنیتی نصب (`INSTALL_TOKEN`)** دقیقاً مطابق مقدار داخل `.env`
   - **نام کسب‌وکار** (مثلاً نام مجموعه شما)
   - **شناسه آدرس (`Slug`)** فقط با حروف کوچک انگلیسی، عدد و خط تیره (مثلاً `my-store`)
   - **نام کاربری مدیر** (انگلیسی، حداقل ۳ کاراکتر)
   - **گذرواژه قوی مدیر** (حداقل ۱۰ کاراکتر)
3. پس از ثبت موفق:
   - فایل قفل `backend/storage/.installed.lock` به‌صورت خودکار ایجاد می‌شود و دسترسی مجدد به `/setup.php` برای همیشه بسته می‌گردد.
4. **اقدام امنیتی تکمیلی:** در File Manager فایل `.env` را باز کنید و خط `INSTALL_TOKEN` را پاک کرده یا خالی (`INSTALL_TOKEN=""`) بگذارید، و در صورت تمایل فایل `backend/public/setup.php` را حذف کنید.

---

## ۷. گام پنجم (اختیاری ولی پیشنهادی): تنظیم Cron Job برای پاک‌سازی دوره‌ای

در **cPanel -> Cron Jobs** یک کار روزانه (مثلاً `Once Per Day`) با دستور زیر (متناسب با مسیر روش الف یا ب) اضافه کنید تا نشست‌های منقضی‌شده و فایل‌های بلااستفاده به‌طور خودکار پاک شوند:

- **در روش الف:**
  ```bash
  /usr/local/bin/php /home/h458160/digital-catalog-backend/cli/maintenance-cleanup.php >/dev/null 2>&1
  ```
- **در روش ب:**
  ```bash
  /usr/local/bin/php /home/h458160/public_html/backend/cli/maintenance-cleanup.php >/dev/null 2>&1
  ```

---

## ۸. چک‌لیست تست پس از راه‌اندازی

1. آدرس `https://YOUR_DOMAIN/api/health` را در مرورگر باز کنید: باید `{"data":{"status":"ok","database":"ok"}}` برگرداند.
2. آدرس `https://YOUR_DOMAIN/backend/.env` و `https://YOUR_DOMAIN/backend/src/Shared/Config/AppConfig.php` را تست کنید: باید خطای **403 Forbidden** دریافت کنید.
3. وارد `https://YOUR_DOMAIN/admin/login` شوید و با نام کاربری و گذرواژه مدیر وارد پنل شوید.
4. یک محصول آزمایشی با تصویر بارگذاری کنید، صفحه محصول را ویرایش و Refresh (F5) کنید، و در بخش تنظیمات قالب (`Corporate` / `Friendly` / `Creative`) و چیدمان (`Grid` / `List`) را تغییر دهید.
5. لینک کاتالوگ `/c/YOUR_SLUG` را در موبایل و دسکتاپ باز کنید و تصویر محصول و QR Code را چک کنید.

---

## ۹. تغییر نام کاربری یا گذرواژه مدیر هنگام تحویل به کارفرما (بدون Terminal)

1. روی سیستم شخصی خود با PHP یک هش امن استاندارد تولید کنید (حداقل ۱۰ کاراکتر):
   ```bash
   php -r 'echo password_hash("NEW_STRONG_PASSWORD", PASSWORD_BCRYPT, ["cost" => 12]) . PHP_EOL;'
   ```
2. در **phpMyAdmin** جدول `users` را باز کنید و همان رکورد مدیر فعلی را ویرایش (`Edit`) کنید:
   - ستون `username` را به نام کاربری جدید کارفرما (حروف انگلیسی، اعداد، `_`، `.` یا `-`؛ ۳ تا ۶۴ کاراکتر) تغییر دهید.
   - ستون `passwordHash` را با رشته هش تولیدشده (`$2y$12$...`) جایگزین کنید.
3. در جدول `sessions` تمام ردیف‌های موجود را حذف (`DELETE`) کنید تا تمام نشست‌های قبلی بلافاصله خارج شوند.
