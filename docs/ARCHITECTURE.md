# سند معماری نرم‌افزار

- سبک معماری: Modular Monolith
- الگوی اصلی: Separation of Concerns + Dependency Rule
- هدف: توسعه‌پذیری همراه با سادگی استقرار و نگهداری

## 1. اصول معماری

1. **یک برنامه قابل استقرار:** در MVP همه ماژول‌ها در یک Next.js application اجرا می‌شوند؛ Microservices ایجاد نمی‌شود.
2. **مرز ماژول روشن:** هر قابلیت، API داخلی و مسئولیت مشخص دارد.
3. **وابستگی یک‌طرفه:** UI و Adapterها به Application/Domain وابسته‌اند؛ Domain به Next.js، React، Prisma یا Provider ذخیره‌سازی وابسته نیست.
4. **Theme فقط Presentation است:** Theme نباید منطق قیمت، محصول، احراز هویت یا دیتابیس داشته باشد.
5. **QR فقط URL می‌شناسد:** ماژول QR نباید از مدل Product یا Theme اطلاع داشته باشد.
6. **Providerها قابل تعویض‌اند:** دیتابیس و ذخیره‌سازی فایل از پشت Adapter استفاده می‌شوند.
7. **یک کسب‌وکار در MVP:** مدل داده می‌تواند `businessId` داشته باشد، اما Multi-Tenant runtime و ثبت‌نام کسب‌وکار ساخته نمی‌شود.
8. **بدون abstraction زودهنگام:** برای قابلیت‌های فرضی، لایه‌های بدون استفاده ساخته نشود.

## 2. نمای سطح بالا

```text
Browser
  |
  v
Next.js App (Public Catalog + Admin UI + Route Handlers)
  |
  v
Application Use Cases
  |---- Authentication
  |---- Products
  |---- Catalog
  |---- Business Settings
  |---- Media
  |---- QR Code
  |---- Themes (presentation registry)
  |
  v
Ports / Interfaces
  |---- Repositories
  |---- Password Hasher
  |---- Session Store
  |---- Media Storage
  |
  v
Infrastructure Adapters
  |---- Prisma + Hosting Database
  |---- Local Persistent Storage / Optional Object Storage
  |---- Sharp
  |---- QR Generator
```

## 3. ساختار پیشنهادی پوشه‌ها

```text
src/
  app/
    page.tsx                  # ریدایرکت ریشه / به مسیر canonical کاتالوگ (/c/{slug})
    (public)/
      c/[slug]/
        page.tsx
    media/[filename]/
      route.ts                # سرو امن فایل‌های رسانه از MEDIA_STORAGE_PATH
    (admin)/
      admin/
        login/
        dashboard/
        products/
        settings/
    api/
      health/route.ts
      public/catalog/[slug]/route.ts
      admin/auth/login/route.ts
      admin/auth/logout/route.ts
      admin/auth/session/route.ts
      admin/products/route.ts
      admin/products/[id]/route.ts
      admin/products/reorder/route.ts
      admin/media/route.ts
      admin/media/[id]/route.ts
      admin/settings/route.ts
      admin/qr-code/route.ts

  modules/
    authentication/
      domain/
      application/
      infrastructure/
      presentation/
      index.ts
    products/
      domain/
      application/
      infrastructure/
      presentation/
      index.ts
    catalog/
      domain/
      application/
      presentation/
      index.ts
    business-settings/
      domain/
      application/
      infrastructure/
      presentation/
      index.ts
    media/
      domain/
      application/
      infrastructure/
      presentation/
      index.ts
    qr-code/
      application/
      infrastructure/
      presentation/
      index.ts
    themes/
      types.ts
      metadata.ts
      registry.ts
      templates/
        corporate/
        friendly/
        creative/
      index.ts

  shared/
    contracts/
    errors/
    validation/
    security/
    utils/

  infrastructure/
    database/
      prisma/
      repositories/
    storage/
    logging/
    config/

prisma/
  schema.prisma
  migrations/
  seed.ts

public/
  icons/
```

این ساختار الگوی پیشنهادی است. در صورت کوچک‌بودن کد، می‌توان از پوشه‌بندی کم‌عمق‌تر شروع کرد؛ اما مرزهای مفهومی ماژول‌ها باید حفظ شوند.

## 4. مسئولیت ماژول‌ها

### Authentication

مسئول:
- اعتبارسنجی ورود مدیر
- هش و بررسی گذرواژه
- ایجاد، اعتبارسنجی و لغو Session
- کنترل دسترسی درخواست‌های مدیریتی
- محدودسازی تلاش‌های ناموفق ورود

نباید:
- محصول را مدیریت کند.
- اطلاعات تم‌ها را نگهداری کند.
- منطق عمومی کاتالوگ را بداند.

### Products

مسئول:
- ایجاد و ویرایش محصول
- حذف محصول
- فعال/غیرفعال‌کردن
- تغییر ترتیب
- اعتبارسنجی قیمت و موجودی
- اتصال محصول به Media و Business

نباید:
- از Theme یا رنگ‌ها اطلاع داشته باشد.
- خودش HTML یا JSX کاتالوگ تولید کند.
- QR Code بسازد.

### Catalog

مسئول:
- تهیه View Model کاتالوگ عمومی
- دریافت کسب‌وکار و محصولات فعال
- اعمال ترتیب نمایش
- حذف داده‌های مدیریتی از پاسخ عمومی

نباید:
- عملیات نوشتن محصول را انجام دهد.
- از جزئیات کامپوننت‌های Theme آگاه باشد.

### Themes

مسئول:
- تعریف قرارداد Theme
- ارائه Theme Registry
- فراهم کردن Themeهای قابل انتخاب و Preview
- انتخاب Theme امن با fallback

Theme فقط داده آماده‌شده از Catalog را دریافت می‌کند. Theme نباید Repository، Prisma Client، API یا Authentication را فراخوانی کند.

### Business Settings

مسئول:
- نام، slug، لوگو و اطلاعات تماس کسب‌وکار
- ذخیره Theme منتخب
- اعتبارسنجی تغییرات تنظیمات

در MVP فقط یک Business فعال وجود دارد. تمام queryهای نوشتن/خواندن همچنان باید در صورت نیاز با `businessId` محدود شوند.

### Media

مسئول:
- اعتبارسنجی فایل
- پردازش و بهینه‌سازی تصویر
- ذخیره و حذف فایل
- ایجاد metadata رسانه
- فراهم‌کردن URL یا مسیر عمومی امن

قرارداد Storage باید مستقل از نوع ذخیره‌سازی باشد.

### QR Code

مسئول:
- ساخت QR از URL canonical کاتالوگ
- ارائه خروجی SVG/PNG در صورت نیاز

این ماژول فقط URL را دریافت می‌کند. نباید داده محصولات را query کند.

## 5. قوانین وابستگی

قواعد الزامی:

- `domain` به هیچ ماژول فنی یا فریم‌ورکی وابسته نباشد.
- `application` فقط از Domain و Interfaceها استفاده کند.
- `infrastructure` Interfaceهای تعریف‌شده در ماژول را پیاده‌سازی کند.
- `presentation` درخواست را parse و به Use Case هدایت کند؛ منطق کسب‌وکار در Route Handler یا Component انباشته نشود.
- `products` به `themes` وابسته نشود.
- `themes` به `products` implementation یا ORM وابسته نشود؛ فقط قرارداد View Model عمومی را دریافت کند.
- `qr-code` به `products` و `themes` وابسته نشود.
- ماژول‌ها برای دسترسی به قابلیت یکدیگر از public exports استفاده کنند، نه import از فایل‌های داخلی.
- هیچ ماژولی مستقیماً از ماژول دیگر به Prisma Client دسترسی پیدا نکند.

## 6. قرارداد Theme Registry

نمونه پیشنهادی:

```ts
export type BuiltInCatalogThemeId = 'corporate' | 'friendly' | 'creative';
export type CatalogThemeId = BuiltInCatalogThemeId | (string & {});

export interface CatalogThemeProps {
  catalog: PublicCatalogViewModel;
}

export interface CatalogThemeMeta {
  id: CatalogThemeId;
  name: string;
  description: string;
}

export interface CatalogThemeDefinition extends CatalogThemeMeta {
  Preview: React.ComponentType;
  Component: React.ComponentType<CatalogThemeProps>;
}

export const themeRegistry: CatalogThemeDefinition[] = [
  corporateTheme,
  friendlyTheme,
  creativeTheme,
];

export function getTheme(id: string) {
  return themeRegistry.find((theme) => theme.id === id)
    ?? corporateTheme;
}
```

نکات اجرایی:
- ثبت Theme جدید با افزودن یک پوشه/ماژول و یک ورودی در Registry انجام می‌شود.
- Discovery خودکار فایل‌ها الزامی نیست.
- **مرز RSC/Client در Next.js App Router:** متادیتای قابل سریال‌سازی (`CatalogThemeMeta` در `metadata.ts`) باید از کامپوننت‌های React (`Preview` و `Component`) جدا نگه داشته شود تا API تنظیمات (`/api/admin/settings`) و Client Componentها بدون تلاش برای سریال‌سازی توابع، فهرست تم‌ها را دریافت کنند.
- گزینه‌های Theme در پنل از `metadata` / Registry استخراج شود و `Component` و `Preview` کاملاً Presentational باشند.
- هنگام ذخیره Theme، سرور فقط ID موجود در Registry را بپذیرد.
- داده محصول و قرارداد API نباید برای یک Theme خاص تغییر کند.

## 7. جریان‌های اصلی

### نمایش کاتالوگ

1. اگر کاربر مسیر ریشه `/` را باز کند، در MVP تک‌کسب‌وکاری به‌صورت `302`/`307` به `/c/{slug}` ریدایرکت می‌شود.
2. مرورگر `/c/{slug}` را درخواست می‌کند.
3. صفحه Public اطلاعات کاتالوگ را از Catalog Use Case می‌گیرد.
4. Catalog اطلاعات Business و محصولات فعال را از Repository دریافت می‌کند.
5. Theme ID از تنظیمات خوانده می‌شود.
6. Theme از Registry انتخاب می‌شود؛ در صورت ID نامعتبر، Theme پیش‌فرض استفاده می‌شود.
7. صفحه Server-render شده به بازدیدکننده تحویل داده می‌شود.

> **قانون تازگی داده (Cache/Freshness):** صفحه `/c/[slug]/page.tsx` در Next.js باید به‌صورت پویا (`export const dynamic = 'force-dynamic'`) رندر شود یا پس از هر تغییر محصول/تنظیمات، `revalidatePath('/c/' + slug)` را فراخوانی کند تا تغییر قیمت، موجودی یا قالب بلافاصله در اسکن بعدی دیده شود.

### ایجاد محصول

1. مدیر وارد پنل می‌شود.
2. Route Handler نشست را بررسی می‌کند.
3. ورودی با Schema اعتبارسنجی می‌شود.
4. Products Use Case قوانین قیمت و وضعیت را بررسی می‌کند.
5. Repository رکورد را ثبت می‌کند.
6. کاتالوگ در درخواست بعدی داده تازه را نشان می‌دهد.

### آپلود تصویر

1. درخواست فقط برای مدیر احراز هویت‌شده پذیرفته می‌شود.
2. فایل از نظر حجم، MIME و امضای واقعی بررسی می‌شود.
3. Sharp با محافظ `limitInputPixels` تصویر را decode کرده، جهت EXIF را با `.rotate()` اصلاح و متادیتای EXIF را حذف می‌کند، سپس با حفظ نسبت ابعاد (`fit: 'inside'`، `withoutEnlargement: true`، سقف `1200×1200`) خروجی WebP بهینه تولید می‌کند.
4. Storage Adapter فایل را در فضای دائمی (`MEDIA_STORAGE_PATH`) ذخیره می‌کند.
5. Media Repository رکورد metadata را همراه با `businessId` ثبت می‌کند.
6. محصول به Media ID اشاره می‌کند.

### سرو کردن تصویر (`/media/[filename]`)

1. Route Handler `GET /media/[filename]` نام فایل را با regex سخت‌گیرانه (بدون `..` و کاراکترهای مسیر) بررسی می‌کند.
2. فایل از `MEDIA_STORAGE_PATH` (خارج از `public/`) خوانده می‌شود تا در Build/Restart از بین نرود.
3. پاسخ با هدرهای `Content-Type: image/webp`، `X-Content-Type-Options: nosniff` و `Cache-Control` مناسب برگردانده می‌شود (در استقرارهای VPS پرترافیک می‌توان این مسیر را مستقیماً به Nginx/Reverse Proxy سپرد).

### تولید QR

1. Business Settings مقدار slug را می‌دهد.
2. URL از `APP_URL` + مسیر canonical ساخته می‌شود.
3. QR Generator همان URL را encode می‌کند.
4. تصویر QR بدون وابستگی به داده محصولات ارائه می‌شود.

## 8. دیتابیس و Repository

- دسترسی ORM فقط در لایه Infrastructure باشد.
- Use Caseها Repository Interface دریافت کنند.
- تراکنش‌ها در سطح Use Case تعریف شوند، نه در React Component.
- Provider دیتابیس Prisma باید پس از مشخص‌شدن موتور واقعی هاست انتخاب شود.
- تغییر Provider نباید باعث ورود کد دیتابیس به Domain شود.

## 9. استقرار چند نمونه مستقل

برای اجرای یک نمونه دیگر روی دامنه دوم:
- یک App Instance جدا
- `APP_URL` جدا
- دیتابیس یا حداقل Database/Schema مستقل با دسترسی مستقل
- فضای رسانه مستقل
- نشست‌ها و Secretهای مستقل

این روش Multi-Tenant نیست؛ دو نصب مستقل از یک سورس هستند. افزودن دامنه دوم در پنل هاست به‌تنهایی تضمین نمی‌کند برنامه دوم ایزوله اجرا شود؛ تنظیم Document Root، Node App یا Deployment مجزا لازم است.

## 10. تصمیم‌های آگاهانه درباره عدم استفاده از Microservices

در MVP، Microservices باعث هزینه اضافی در شبکه، استقرار، مشاهده‌پذیری و هماهنگی داده می‌شوند بدون اینکه ارزش متناسبی ایجاد کنند. مرزبندی ماژولار داخل یک برنامه امکان استخراج یک ماژول در آینده را حفظ می‌کند، اما این استخراج فقط در صورت نیاز واقعی انجام می‌شود.
