# قرارداد API

## 1. قواعد عمومی

- Base path برای APIهای JSON و مدیریتی: `/api` (مسیر سرو عمومی تصاویر پردازش‌شده `/media/{filename}` خارج از `/api` قرار دارد).
- فرمت بدنه: JSON؛ به‌جز آپلود فایل (`POST /api/admin/media`) که ورودی `multipart/form-data` دارد و خروجی QR (`GET /api/admin/qr-code`) که تصویر باینری/SVG برمی‌گرداند.
- تمام زمان‌ها در پاسخ API به ISO 8601 و UTC ارسال شوند.
- قیمت ثابت در API به‌صورت رشته عددی متعارف (ارقام انگلیسی منطبق بر الگوی `^(0|[1-9]\d{0,17})$`) بر حسب تومان ارسال شود؛ برای مثال `"1250000"` یا `"0"` برای کالای رایگان. رابط کاربری باید پیش از ارسال، ارقام فارسی/عربی را به انگلیسی تبدیل و جداکننده‌های هزارگان را حذف کند.
- شناسه‌ها opaque هستند و کلاینت نباید ساختار داخلی آن‌ها را فرض کند.
- تمام endpointهای `/admin/*` به‌جز login نیازمند Session معتبر هستند.
- endpoint عمومی فقط داده‌های مجاز برای بازدیدکننده را برگرداند.

## 2. قالب پاسخ

موفق:

```json
{
  "data": {},
  "meta": {}
}
```

خطا:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "اطلاعات واردشده معتبر نیست.",
    "details": []
  }
}
```

کدهای HTTP متداول:
- `200`: موفق
- `201`: ایجاد موفق
- `204`: موفق بدون بدنه
- `400`: درخواست با ساختار نحوی نامعتبر (مانند JSON خراب یا نبود boundary در multipart)
- `401`: احراز هویت لازم است
- `403`: دسترسی مجاز نیست یا خطای CSRF/Origin
- `404`: منبع پیدا نشد
- `409`: تعارض داده
- `413`: فایل بیش از حد مجاز
- `415`: نوع رسانه پشتیبانی نمی‌شود
- `422`: خطای اعتبارسنجی Schema یا قواعد دامنه
- `429`: درخواست بیش از حد مجاز
- `500`: خطای داخلی بدون افشای جزئیات

کدهای استاندارد `error.code`:
`BAD_REQUEST`، `VALIDATION_ERROR`، `UNAUTHORIZED`، `FORBIDDEN`، `CSRF_INVALID`، `NOT_FOUND`، `CONFLICT`، `PAYLOAD_TOO_LARGE`، `UNSUPPORTED_MEDIA_TYPE`، `RATE_LIMITED`، `INTERNAL_ERROR`.

پیام خطای عمومی نباید Stack Trace یا اطلاعات دیتابیس را افشا کند.

## 3. مدل‌های API

### Public Product

```json
{
  "id": "prod_xxx",
  "name": "نام محصول",
  "description": "توضیحات محصول",
  "image": {
    "url": "/media/xxx.webp",
    "width": 1200,
    "height": 900
  },
  "price": {
    "type": "FIXED",
    "amount": "1250000",
    "currencyLabel": "تومان",
    "text": null
  },
  "stockStatus": "AVAILABLE"
}
```

در حالت CUSTOM:

```json
{
  "price": {
    "type": "CUSTOM",
    "amount": null,
    "currencyLabel": null,
    "text": "برای استعلام قیمت تماس بگیرید"
  }
}
```

فیلدهای `isActive`, `businessId`, `createdAt` و اطلاعات مدیریتی نباید در پاسخ عمومی محصول درج شوند مگر نیاز مشخص و تأییدشده‌ای ایجاد شود. مقادیر `width` و `height` تصویر، ابعاد واقعی فایل پردازش‌شده با حفظ نسبت ابعاد اصلی (`fit: 'inside'` تا سقف `1200×1200` و بدون برش مربعی اجباری) هستند که با نمایش `object-fit: contain` در کادر مربعی UI هماهنگ است.

## 4. Endpointهای عمومی

### GET `/public/catalog/{slug}`

دریافت اطلاعات عمومی کاتالوگ.

پاسخ نمونه:

```json
{
  "data": {
    "business": {
      "name": "نام کسب‌وکار",
      "slug": "company-a",
      "logoUrl": "/media/logo.webp",
      "phone": "02100000000",
      "address": "نشانی کسب‌وکار",
      "website": "https://example.com"
    },
    "themeId": "corporate",
    "productLayout": "grid",
    "products": []
  }
}
```

رفتار:
- فقط Business فعال (`isActive = true`) و مطابق slug پیدا شود؛ در صورت نبود لوگو مقدار `logoUrl` برابر `null` است.
- فقط محصولات فعال بازگردانده شوند.
- ترتیب بر اساس `sortOrder ASC`، سپس `createdAt ASC` و در نهایت `id ASC` باشد.
- در صورت نبود کاتالوگ، پاسخ 404.
- هیچ داده خصوصی مانند hash گذرواژه یا Session در خروجی نباشد.

### GET `/media/{filename}` *(خارج از `/api`)*

سرو امن فایل‌های تصویری پردازش‌شده از مسیر دائمی `MEDIA_STORAGE_PATH`.

رفتار:
- نام فایل (`filename`) به‌صورت سخت‌گیرانه اعتبارسنجی شود (فقط حروف انگلیسی، ارقام، `-` و `_` با پسوند `.webp`؛ هرگونه `..` یا جداکننده مسیر رد شود).
- هدرهای پاسخ: `Content-Type: image/webp`، `X-Content-Type-Options: nosniff` و `Cache-Control: public, max-age=31536000, immutable`.
- در صورت نبود فایل روی دیسک، پاسخ `404`.

### GET `/health` *(مسیر `/api/health`)*

بررسی سلامت و آماده به‌کار بودن سرویس.

- پاسخ موفق `200`:

```json
{
  "data": {
    "status": "ok"
  }
}
```

- بدون افشای جزئیات اتصال دیتابیس، Stack Trace یا Secretها.

## 5. احراز هویت مدیریت

### POST `/admin/auth/login`

ورودی:

```json
{
  "username": "admin",
  "password": "password-from-user"
}
```

رفتار:
- تلاش ورود Rate Limit شود؛ در صورت عبور از آستانه مجاز، پاسخ `429` (`RATE_LIMITED`) همراه با هدر `Retry-After` برگردانده شود.
- username و password اعتبارسنجی شوند.
- در موفقیت، Session تصادفی ساخته و token خام در Cookie امن تنظیم شود.
- در دیتابیس فقط هش کلیددار توکن با `HMAC-SHA256(SESSION_SECRET, rawToken)` ثبت شود.
- در صورت نامعتبر بودن اطلاعات ورود، پاسخ `401` با پیام یکسان برگردانده شود و نباید مشخص کند username وجود دارد یا صرفاً password اشتباه است.

پاسخ (`200 OK`):

```json
{
  "data": {
    "user": {
      "id": "user_xxx",
      "username": "admin"
    },
    "csrfToken": "hmac-bound-csrf-token"
  }
}
```

### POST `/admin/auth/logout`

- نیازمند محافظت CSRF/Origin (بخش ۱۰) برای جلوگیری از Logout CSRF.
- نشست جاری در دیتابیس باطل شود.
- Cookie پاک شود.
- پاسخ `204`.

### GET `/admin/auth/session`

- نشست جاری را بررسی کند؛ اعتبارسنجی نشست باید هم `session.expiresAt > now` و هم `user.isActive === true` را کنترل کند.
- در حالت معتبر (`200 OK`) اطلاعات حداقلی User و `csrfToken` را برگرداند:

```json
{
  "data": {
    "user": {
      "id": "user_xxx",
      "username": "admin"
    },
    "csrfToken": "hmac-bound-csrf-token"
  }
}
```

- در غیر این صورت `401`.

## 6. مدیریت محصولات

### GET `/admin/products`

- فهرست محصولات شامل غیرفعال‌ها را در `data` برمی‌گرداند.
- مرتب‌سازی و صفحه‌بندی مدیریتی در صورت نیاز پشتیبانی شود؛ پاسخ شامل `meta: { page, pageSize, total }` باشد.
- پارامترهای پیشنهادی: `page`, `pageSize`, `sort`.

### POST `/admin/products`

ورودی:

```json
{
  "name": "محصول جدید",
  "description": "توضیحات",
  "priceType": "FIXED",
  "priceAmount": "1250000",
  "priceText": null,
  "imageId": "media_xxx",
  "stockStatus": "AVAILABLE",
  "isActive": true,
  "sortOrder": 10
}
```

قواعد:
- در موفقیت، پاسخ `201 Created` همراه با اطلاعات محصول ایجادشده برگردانده شود.
- `name` الزامی و دارای طول محدود.
- `imageId` باید به Media متعلق به همین Business اشاره کند.
- ترکیب فیلدهای قیمت مطابق `DATABASE.md` اعتبارسنجی شود.
- `stockStatus` فقط یکی از سه مقدار مجاز.
- `sortOrder` عدد صحیح.

### GET `/admin/products/{id}`

دریافت جزئیات یک محصول برای پنل.

### PATCH `/admin/products/{id}`

ویرایش بخشی یا تمام فیلدهای قابل ویرایش محصول. `businessId`, `id`, `createdAt` و `updatedAt` توسط کلاینت قابل تغییر نیستند.
- سرور قواعد invariant قیمت را روی وضعیت ادغام‌شده (رکورد فعلی + فیلدهای ارسالی Patch) اعتبارسنجی می‌کند؛ هنگام تغییر `priceType`، کلاینت باید مقدار جدید موردنیاز را بفرستد و فیلد مقابل را صراحتاً برابر `null` قرار دهد (در غیر این صورت پاسخ `422 VALIDATION_ERROR`).
- در صورت تغییر `imageId`، پس از ثبت موفق، پاک‌سازی best-effort تصویر قبلی (در صورت نبود ارجاع دیگر) انجام شود.

### DELETE `/admin/products/{id}`

حذف محصول (در موفقیت `204 No Content`). عملیات باید احراز هویت شود و UI قبل از ارسال درخواست تأیید بگیرد. تصویر فقط طبق سیاست reference cleanup حذف شود.

### PATCH `/admin/products/reorder`

ورودی پیشنهادی:

```json
{
  "items": [
    { "id": "prod_a", "sortOrder": 0 },
    { "id": "prod_b", "sortOrder": 1 }
  ]
}
```

قواعد:
- آرایه `items` نباید خالی باشد، شناسه‌های محصول باید یکتا باشند و `sortOrder` عدد صحیح بزرگ‌تر یا مساوی صفر باشد.
- تمام شناسه‌ها باید متعلق به Business جاری باشند؛ در غیر این صورت کل تراکنش با پاسخ `404` یا `422` رد شود.
- به‌روزرسانی ترتیب در یک Transaction انجام شود.

## 7. مدیریت رسانه

### POST `/admin/media`

- نوع محتوا: `multipart/form-data`
- فیلد فایل: `file`
- فقط مدیر مجاز است و رکورد `Media` با `businessId` کسب‌وکار جاری ثبت می‌شود.
- حداکثر حجم پیش‌فرض: 5 MB و قابل پیکربندی.
- فرمت‌های مجاز اولیه: JPG، PNG و WebP.
- بررسی MIME به‌تنهایی کافی نیست؛ امضای فایل و decode واقعی تصویر بررسی شود.
- پردازش با Sharp شامل محدودسازی پیکسل ورودی (`limitInputPixels`)، اصلاح خودکار جهت EXIF (`.rotate()`)، حذف متادیتای EXIF و تغییر اندازه با حفظ نسبت ابعاد (`fit: 'inside'`، `withoutEnlargement: true`، سقف `1200×1200`) و تبدیل به WebP انجام شود.
- خروجی پس از پردازش ذخیره و پاسخ `201 Created` با Media ID برگردانده شود.

پاسخ نمونه (`201 Created`):

```json
{
  "data": {
    "id": "media_xxx",
    "url": "/media/xxx.webp",
    "mimeType": "image/webp",
    "width": 1200,
    "height": 900,
    "sizeBytes": 184200
  }
}
```

### DELETE `/admin/media/{id}`

- مالکیت `Media.businessId` نسبت به Business جاری بررسی شود (در نبود یا عدم مالکیت پاسخ `404`).
- فقط برای Media بدون reference مجاز است؛ اگر Media به محصول یا `Business.logoMediaId` متصل است، پاسخ `409` (`CONFLICT`) برگردد.
- در موفقیت، رکورد و فایل فیزیکی حذف شده و پاسخ `204 No Content` برگردانده شود.

## 8. تنظیمات کسب‌وکار

### GET `/admin/settings`

دریافت اطلاعات کسب‌وکار، Theme فعلی و فهرست Themeهای مجاز از Registry.

پاسخ نمونه (`200 OK`):

```json
{
  "data": {
    "business": {
      "name": "نام کسب‌وکار",
      "slug": "company-a",
      "catalogUrl": "https://example.com/c/company-a",
      "phone": "02100000000",
      "address": "نشانی",
      "website": "https://example.com",
      "logo": {
        "id": "media_logo",
        "url": "/media/logo.webp"
      }
    },
    "themeId": "corporate",
    "productLayout": "grid",
    "availableThemes": [
      {
        "id": "corporate",
        "name": "رسمی",
        "description": "مناسب برای برندهای رسمی و سازمانی"
      }
    ],
    "availableProductLayouts": [
      {
        "id": "grid",
        "name": "نمایش شبکه‌ای (کارت‌های عمودی)",
        "englishLabel": "Grid View (Vertical Cards)",
        "description": "تصویر در بالای کارت، توضیحات در وسط و قیمت در پایین کارت"
      },
      {
        "id": "list",
        "name": "نمایش لیستی (کارت‌های افقی)",
        "englishLabel": "List View (Horizontal Cards)",
        "description": "تصویر در سمت راست و اطلاعات و قیمت محصول در سمت چپ با ارتفاع جمع‌وجور"
      }
    ]
  }
}
```

### PATCH `/admin/settings`

ورودی نمونه:

```json
{
  "name": "نام کسب‌وکار",
  "phone": "02100000000",
  "address": "نشانی",
  "website": "https://example.com",
  "logoMediaId": "media_logo",
  "themeId": "friendly",
  "productLayout": "list"
}
```

قواعد:
- `themeId` باید در Theme Registry وجود داشته باشد.
- `productLayout` باید یکی از دو مقدار `grid` (پیش‌فرض) یا `list` باشد.
- `slug` از endpoint عادی تنظیمات قابل تغییر نیست (فقط‌خواندنی).
- در صورت ارسال `logoMediaId` غیرتهی، باید به Media متعلق به Business جاری اشاره کند (کنترل IDOR)؛ ارسال `logoMediaId: null` لوگو را حذف می‌کند و در صورت نبود ارجاع دیگر، پاک‌سازی best-effort رسانه قبلی انجام می‌شود.
- URL وب‌سایت فقط با پروتکل `http://` یا `https://` مجاز است (یا `null` برای پاک‌کردن مقدار).
- ورودی‌ها trim و طول آن‌ها محدود شود.

## 9. QR Code

### GET `/admin/qr-code?format=svg`

- نیازمند Session معتبر.
- خروجی QR از URL canonical کاتالوگ تولید شود.
- پارامترهای مجاز:
  - `format`: مقدار `svg` (پیش‌فرض) یا `png`.
  - `download`: در صورت `download=1` هدر `Content-Disposition: attachment; filename="catalog-qr-{slug}.{ext}"` تنظیم شود.
  - `size`: برای فرمت `png` اندازه تصویر در بازه مجاز `256` تا `2048` پیکسل (پیش‌فرض `512`) برای جلوگیری از مصرف بیش‌ازحد حافظه.
- هدرهای پاسخ: `Content-Type: image/svg+xml` یا `image/png` همراه با `Cache-Control: private, no-store`.
- URL مقصد از `APP_URL` و slug ثابت ساخته شود.
- هیچ اطلاعات محصولی داخل QR encode نشود.

## 10. امنیت API

- تمام endpointهای تغییردهنده داده نیازمند Authentication هستند.
- درخواست‌های مبتنی بر Cookie در تمام مسیرهای تغییردهنده وضعیت `/api/admin/*` (`POST`, `PATCH`, `PUT`, `DELETE` شامل `logout`) باید CSRF-safe باشند: بررسی تطابق `Origin` (یا `Referer` در نبود `Origin`) با مبدا `APP_URL`، کوکی `SameSite=Lax` و اعتبارسنجی هدر `X-CSRF-Token` در برابر توکن HMAC مقید به Session (دریافتی از `login` و `GET /api/admin/auth/session`). در صورت مغایرت، پاسخ `403` (`CSRF_INVALID`) برگردانده شود.
- CORS در MVP محدود به Origin خود برنامه باشد؛ wildcard استفاده نشود.
- Rate Limit برای login و endpointهای آپلود اعمال شود.
- همه IDهای دریافتی به Business جاری محدود شوند تا IDOR رخ ندهد.
- خطاهای داخلی در Log ثبت شوند اما اطلاعات حساس به کلاینت ارسال نشود.
