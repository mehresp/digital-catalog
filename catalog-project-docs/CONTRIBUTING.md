# راهنمای مشارکت

از مشارکت در توسعه این پروژه استقبال می‌شود. تمام تغییرات باید با اهداف MVP و قواعد معماری پروژه هماهنگ باشند.

## 1. پیش از شروع

- ابتدا `README.md`، `PRD.md` و `ARCHITECTURE.md` را بخوانید.
- برای تغییرات مرتبط با داده، `DATABASE.md` را بررسی کنید.
- برای APIهای جدید، قراردادها را در `API.md` به‌روزرسانی کنید.
- برای قابلیت خارج از MVP ابتدا Issue باز کنید و محدوده آن را مشخص کنید.

## 2. قواعد معماری

- منطق کسب‌وکار در Route Handler یا React Component نوشته نشود.
- Domain نباید به Next.js، Prisma یا Browser API وابسته باشد.
- دسترسی دیتابیس فقط از طریق Repository/Infrastructure انجام شود.
- ماژول‌ها از public exports یکدیگر استفاده کنند.
- Products نباید به Themes وابسته شود.
- Themes نباید به دیتابیس، Authentication یا منطق قیمت دسترسی داشته باشد.
- QR فقط URL کاتالوگ را دریافت کند.
- برای قابلیت ساده، Microservice جدید ایجاد نکنید.

## 3. استاندارد کدنویسی

- TypeScript strict فعال باشد.
- از `any` فقط با دلیل موجه و توضیح استفاده شود.
- ورودی‌های API در سمت سرور validate شوند.
- خطاها با کدهای مشخص و قابل مدیریت برگردند.
- نام‌گذاری کد و فایل‌ها به انگلیسی باشد؛ متن UI می‌تواند فارسی باشد.
- از کپی‌کردن منطق validation در چند نقطه خودداری شود.
- کامپوننت‌های UI تا حد ممکن کوچک و مسئولیت‌محور باشند.
- از افزودن dependency جدید بدون توضیح دلیل خودداری کنید.

## 4. Branch و Commit

نام‌گذاری پیشنهادی Branch:
- `feature/product-reordering`
- `fix/session-expiration`
- `docs/deployment-guide`
- `refactor/theme-registry`

فرمت Commit پیشنهادی:

```text
feat(products): add product status management
fix(auth): revoke expired sessions
refactor(themes): isolate registry contract
docs(readme): clarify deployment requirements
test(products): cover custom price validation
```

## 5. تست و کیفیت

قبل از Pull Request، فرمان‌های موجود در پروژه را اجرا کنید. نام و نسخه ابزارها باید از `package.json` خوانده شود؛ در صورت تغییر اسکریپت‌ها README را نیز اصلاح کنید.

حداقل بررسی‌ها:
- Lint
- Type Check
- Unit Tests مرتبط
- Integration/E2E Tests در صورت تغییر جریان کامل
- Build Production

هیچ PR نباید تستی را صرفاً برای سبزشدن CI حذف یا دور بزند.

## 6. تغییر Schema و Migration

- تغییر Prisma Schema باید همراه migration باشد.
- migration تولیدشده را بازبینی کنید.
- migrationهای موجود را پس از انتشار بازنویسی نکنید.
- داده موجود را بدون migration امن حذف/تغییر ندهید.
- Provider دیتابیس هدف را در توضیحات PR مشخص کنید.
- migration باید روی دیتابیس خالی و دیتابیس دارای داده قبلی بررسی شود.

## 7. Theme جدید

برای افزودن Theme:
1. پوشه Theme جدید ایجاد کنید.
2. متادیتای قابل سریال‌سازی (`CatalogThemeMeta`) را از کامپوننت‌های React جدا نگه دارید (سازگاری با مرز RSC/Client در Next.js) و قرارداد `CatalogThemeDefinition` را پیاده‌سازی کنید.
3. از `PublicCatalogViewModel` استفاده کنید.
4. هیچ منطق دیتابیس یا تجاری داخل Theme ننویسید.
5. Preview و نام و توضیح مناسب اضافه کنید.
6. Theme را در Registry ثبت کنید.
7. تست انتخاب، fallback و نمایش RTL/موبایل را اضافه کنید.

## 8. امنیت و حریم خصوصی

- هیچ رمز، Token، کلید API، فایل `.env` یا داده واقعی مشتری/کسب‌وکار در Commit قرار ندهید.
- آسیب‌پذیری امنیتی را در Issue عمومی با جزئیات exploit منتشر نکنید؛ ابتدا از مسیر خصوصی مورد توافق Maintainer گزارش دهید.
- فایل آپلودی را هرگز صرفاً بر اساس پسوند معتبر فرض نکنید.
- پیام خطا نباید اطلاعات حساس زیرساخت را افشا کند.

## 9. Pull Request

هر PR باید شامل موارد زیر باشد:
- هدف و مسئله‌ای که حل می‌کند
- خلاصه تغییرات
- ماژول‌های متأثر
- تست‌های اجراشده
- تغییرات احتمالی Schema/API/ENV
- تصویر یا توضیح UI در صورت تغییر رابط
- اثر بر امنیت و سازگاری عقب‌رو

PRهای بزرگ بهتر است به چند تغییر کوچک و قابل بازبینی تقسیم شوند.

## 10. مجوز

تا زمانی که فایل `LICENSE` اضافه نشده، مجوز استفاده و بازنشر پروژه را فرض نکنید. Maintainer باید پیش از انتشار عمومی، مجوز پروژه را مشخص کند.
