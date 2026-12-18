# طراحی پایگاه داده

## 1. وضعیت انتخاب دیتابیس

تصمیم محصول: استفاده از دیتابیس **MySQL** ارائه‌شده توسط هاست ابری (و MySQL 8.4 در Docker برای توسعه محلی).

مقدار `provider = "mysql"` در `prisma/schema.prisma` تنظیم شده و migration اولیه زیر مسیر `prisma/migrations/` ایجاد شده است. برای محیط توسعه محلی، اسکریپت `docker/mysql/init.sql` و فایل `docker-compose.yml` دسترسی لازم برای Shadow Database دستور `prisma migrate dev` را فراهم می‌کنند.

## 2. اصول مدل داده

- یک Business برای هر نصب در MVP.
- جداول Product و User دارای ارتباط با Business یا زمینه کسب‌وکار باشند تا توسعه آتی ساده‌تر شود.
- Multi-Tenant فعال، مدیریت چند کسب‌وکار و ثبت‌نام عمومی در MVP پیاده‌سازی نمی‌شود.
- Theme به‌صورت String/ID ذخیره شود، نه Enum دیتابیس؛ این کار افزودن Theme را بدون migration ساده‌تر می‌کند.
- قیمت عددی به‌صورت عدد صحیح 64 بیتی در واحد تومان ذخیره شود؛ API آن را به شکل رشته ارسال کند تا مشکل دقت عددی JavaScript ایجاد نشود.
- وضعیت موجودی از `isActive` مستقل باشد.

## 3. موجودیت‌ها

### 3.1 Business

| فیلد | نوع مفهومی | محدودیت | توضیح |
|---|---|---|---|
| id | String | PK | شناسه |
| name | String | الزامی | نام کسب‌وکار |
| slug | String | Unique, الزامی | شناسه مسیر عمومی |
| isActive | Boolean | default true | وضعیت فعال‌بودن کاتالوگ کسب‌وکار |
| logoMediaId | String? | FK, اختیاری | لوگوی اختیاری (ارجاع به Media با `onDelete: Restrict`) |
| phone | String? | اختیاری | شماره تماس |
| address | String? | اختیاری | نشانی (در MySQL/MariaDB در صورت طولانی‌بودن با `@db.Text`) |
| website | String? | اختیاری | وب‌سایت |
| createdAt | DateTime | الزامی | زمان ایجاد |
| updatedAt | DateTime | الزامی | زمان ویرایش |

قانون: پس از انتشار QR، تغییر slug یک عملیات حساس است. نسخه MVP باید slug را ثابت نگه دارد یا تغییر آن را فقط با فرایند redirect و بررسی QR مجاز بداند. همچنین فیلد `logoMediaId` باید با `onDelete: Restrict` به `Media` متصل شود تا تا زمانی که یک فایل به‌عنوان لوگو استفاده می‌شود، امکان حذف آن (`DELETE /api/admin/media/{id}`) وجود نداشته باشد (حذف لوگو ابتدا با `logoMediaId = null` انجام می‌شود).

### 3.2 User

| فیلد | نوع مفهومی | محدودیت | توضیح |
|---|---|---|---|
| id | String | PK | شناسه |
| businessId | String | FK | کسب‌وکار مربوطه |
| username | String | Unique در محدوده نصب | نام کاربری ورود |
| passwordHash | String | الزامی | هش گذرواژه |
| isActive | Boolean | default true | امکان ورود |
| lastLoginAt | DateTime? | اختیاری | آخرین ورود موفق |
| createdAt | DateTime | الزامی | زمان ایجاد |
| updatedAt | DateTime | الزامی | زمان ویرایش |

در MVP تنها یک مدیر ایجاد می‌شود. جدول User به معنی فعال‌بودن ثبت‌نام عمومی یا پشتیبانی از نقش‌های متعدد نیست.

### 3.3 Product

| فیلد | نوع مفهومی | محدودیت | توضیح |
|---|---|---|---|
| id | String | PK | شناسه |
| businessId | String | FK, Index | مالک محصول |
| name | String | الزامی | نام |
| description | Text? | اختیاری | توضیحات |
| priceType | String/Enum | FIXED/CUSTOM | نوع قیمت |
| priceAmount | BigInt? | nullable | مبلغ صحیح به تومان |
| priceText | String? | nullable | متن قیمت دلخواه |
| imageId | String | FK | تصویر اصلی محصول |
| stockStatus | String/Enum | سه مقدار مشخص | وضعیت موجودی |
| isActive | Boolean | default true | نمایش یا عدم نمایش |
| sortOrder | Int | default 0 | ترتیب نمایش |
| createdAt | DateTime | الزامی | زمان ایجاد |
| updatedAt | DateTime | الزامی | زمان ویرایش |

قواعد invariant:
- اگر `priceType = FIXED`، `priceAmount` باید مقدار داشته باشد و `priceText` تهی باشد.
- اگر `priceType = CUSTOM`، `priceText` باید مقدار داشته باشد و `priceAmount` تهی باشد.
- `stockStatus` یکی از `AVAILABLE`, `OUT_OF_STOCK`, `COMING_SOON` است.
- فقط محصولات فعال در کاتالوگ عمومی نمایش داده می‌شوند.
- `imageId` باید به فایل تصویری معتبر متعلق به همین Business اشاره کند.
- **نکته MySQL/MariaDB:** در Prisma نوع پیش‌فرض `String` روی MySQL/MariaDB به `VARCHAR(191)` نگاشت می‌شود؛ بنابراین `Product.description` (و در صورت نیاز `Business.address`) حتماً باید با `@db.Text` تعریف شود تا محدودیت ۱۹۱ کاراکتر خطا ایجاد نکند.

### 3.4 BusinessSettings

| فیلد | نوع مفهومی | محدودیت | توضیح |
|---|---|---|---|
| id | String | PK | شناسه |
| businessId | String | Unique, FK | یک تنظیمات برای هر کسب‌وکار |
| themeId | String | default `corporate` | شناسه Theme از Registry |
| productLayout | String | default `grid` | چیدمان نمایش کارت محصولات (`grid` / `list`) |
| updatedAt | DateTime | الزامی | زمان ویرایش |

Theme ID باید در زمان ذخیره با Registry تطبیق داده شود. دیتابیس عمداً به فهرست Themeها وابستگی Enum ندارد.

### 3.5 Media

| فیلد | نوع مفهومی | محدودیت | توضیح |
|---|---|---|---|
| id | String | PK | شناسه |
| businessId | String | FK, Index | کسب‌وکار مالک رسانه |
| storageKey | String | Unique | شناسه/مسیر داخلی فایل |
| provider | String | الزامی | مانند `local` یا Provider بعدی |
| mimeType | String | الزامی | نوع فایل نهایی |
| sizeBytes | Int/BigInt | الزامی | حجم خروجی |
| width | Int | الزامی | عرض تصویر |
| height | Int | الزامی | ارتفاع تصویر |
| createdAt | DateTime | الزامی | زمان ایجاد |

فایل فیزیکی و metadata دو بخش یک عملیات هستند. اگر ثبت metadata شکست خورد، فایل موقت/ذخیره‌شده باید پاک‌سازی شود.

### 3.6 Session

| فیلد | نوع مفهومی | محدودیت | توضیح |
|---|---|---|---|
| id | String | PK | شناسه |
| userId | String | FK, Index | مالک نشست |
| tokenHash | String | Unique | هش توکن تصادفی |
| expiresAt | DateTime | Index | زمان انقضا |
| createdAt | DateTime | الزامی | زمان ایجاد |
| lastSeenAt | DateTime? | اختیاری | آخرین استفاده |

توکن خام فقط در Cookie مرورگر نگهداری می‌شود؛ در دیتابیس فقط هش کلیددار آن با `HMAC-SHA256(SESSION_SECRET, rawToken)` ذخیره می‌گردد.

### 3.7 AuthThrottle (پیشنهادی)

برای محدودسازی تلاش ورود، در صورت عدم وجود Rate Limit پایدار در زیرساخت:

| فیلد | نوع مفهومی | محدودیت | توضیح |
|---|---|---|---|
| id | String | PK | شناسه |
| keyHash | String | Unique | هش کلید ترکیبی IP/نام کاربری |
| attempts | Int | الزامی | تعداد تلاش |
| windowStartedAt | DateTime | الزامی | شروع بازه |
| blockedUntil | DateTime? | اختیاری | پایان مسدودی |
| updatedAt | DateTime | الزامی | زمان تغییر |

IP خام در صورت عدم نیاز نباید برای همیشه نگهداری شود. کلید throttle باید با `HMAC-SHA256(SESSION_SECRET, ...)` هش شود تا هم حریم خصوصی IP/نام کاربری حفظ شود و هم در برابر دستکاری/تست آفلاین مقاوم باشد؛ همچنین رکوردهای منقضی‌شده باید به‌صورت دوره‌ای پاک‌سازی شوند.

## 4. روابط

```text
Business 1 ---- N User
Business 1 ---- N Product
Business 1 ---- N Media (assets)
Business 1 ---- 1 BusinessSettings
Business 1 ---- 0..1 Media (logo)
Product  N ---- 1 Media (image)
User     1 ---- N Session
```

## 5. ایندکس‌ها و قیود پیشنهادی

- `Business.slug` unique.
- `BusinessSettings.businessId` unique.
- `User.username` unique در محدوده نصب؛ چون MVP تک‌کسب‌وکاری است unique سراسری کافی است.
- `User.businessId` index (برای سازگاری و کارایی در تمام موتورها به‌ویژه PostgreSQL).
- `Media.businessId` index و `Media.storageKey` unique.
- `Product.businessId` index و `Product.imageId` index.
- `Business.logoMediaId` index.
- `Product(businessId, isActive, sortOrder, createdAt)` composite index برای مرتب‌سازی قطعی و بدون filesort در کاتالوگ عمومی.
- `Session.tokenHash` unique.
- `Session(userId, expiresAt)` index و `Session.expiresAt` index (برای پاک‌سازی دوره‌ای نشست‌های منقضی).
- `AuthThrottle.keyHash` unique.

## 6. سیاست حذف

- حذف Product باید رکورد محصول را حذف کند و سپس در صورتی که هیچ رکورد `Product.imageId` یا `Business.logoMediaId` دیگری به آن Media اشاره نکند، پاک‌سازی best-effort رکورد Media و فایل فیزیکی آن انجام شود.
- هنگام جایگزینی تصویر یک محصول (`PATCH` روی `imageId`) یا تغییر/پاک‌کردن لوگوی کسب‌وکار (`logoMediaId`) نیز اگر Media قبلی دیگر هیچ ارجاعی در `Product` یا `Business` نداشته باشد، پاک‌سازی best-effort آن انجام شود.
- حذف Business در MVP از طریق UI ارائه نمی‌شود.
- حذف User یا غیرفعال‌کردن آن باید Sessionهای فعال او را نیز باطل کند.
- فایل‌های orphan (مانند آپلودهایی که به محصولی متصل نشده و رها شده‌اند) می‌توانند با Job مدیریتی یا اسکریپت CLI دستی پاک‌سازی شوند.

## 7. Migration و Seed

- Provider دیتابیس را پس از تأیید موتور هاست انتخاب کنید.
- migrationها را در Git commit کنید.
- در محیط production از `prisma migrate deploy` استفاده شود؛ اجرای `migrate dev` روی production ممنوع است.
- Seed اولیه Business، BusinessSettings و مدیر اولیه را ایجاد کند.
- گذرواژه اولیه باید از متغیر محیطی یا فرایند تعاملی امن گرفته شود؛ هرگز در کد یا Git قرار نگیرد.
- Seed باید idempotent باشد یا در صورت وجود داده اولیه، رفتار مشخص و امن داشته باشد.

## 8. نمونه منطق اعتبارسنجی قیمت

```ts
function validatePrice(input: {
  priceType: 'FIXED' | 'CUSTOM';
  priceAmount?: string | null;
  priceText?: string | null;
}) {
  if (input.priceType === 'FIXED') {
    if (!input.priceAmount || !/^(0|[1-9]\d{0,17})$/.test(input.priceAmount)) {
      throw new Error('برای قیمت ثابت، مبلغ صحیح و مجاز به تومان الزامی است.');
    }
    if (input.priceText?.trim()) {
      throw new Error('در حالت قیمت ثابت، متن قیمت باید خالی باشد.');
    }
    return;
  }

  if (!input.priceText?.trim()) {
    throw new Error('برای قیمت متنی، واردکردن متن الزامی است.');
  }
  if (input.priceAmount != null && input.priceAmount !== '') {
    throw new Error('در حالت قیمت متنی، مبلغ عددی باید خالی باشد.');
  }
}
```

در کد واقعی از خطاهای دامنه و Schema Validation مناسب استفاده شود؛ نمونه بالا صرفاً قرارداد منطق را نشان می‌دهد. الگوی `/^(0|[1-9]\d{0,17})$/` عمداً صفرهای ابتدایی اضافه (مانند `"000100"`) را رد می‌کند و طول مبلغ را به حداکثر ۱۸ رقم محدود می‌سازد تا از سرریز `BigInt` ۶۴ بیتی علامت‌دار (`INT64_MAX`) جلوگیری شود (مقدار `"0"` برای کالای رایگان مجاز است).

## 9. نمونه Prisma مفهومی

این قطعه فقط برای نمایش شکل مدل‌هاست و Schema نهایی قابل اجرا نیست؛ Provider و نوع برخی فیلدها باید با موتور دیتابیس انتخابی و نسخه Prisma هماهنگ شوند.

```prisma
model Business {
  id           String   @id @default(cuid())
  name         String
  slug         String   @unique
  isActive     Boolean  @default(true)
  phone        String?
  address      String?  // در MySQL/MariaDB در صورت نیاز از @db.Text استفاده شود
  website      String?
  logoMediaId  String?
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  logoMedia    Media?   @relation("BusinessLogo", fields: [logoMediaId], references: [id], onDelete: Restrict)
  products     Product[]
  media        Media[]
  users        User[]
  settings     BusinessSettings?

  @@index([logoMediaId])
}

model Product {
  id           String   @id @default(cuid())
  businessId   String
  name         String
  description  String?  // در MySQL/MariaDB از @db.Text استفاده شود
  priceType    String
  priceAmount  BigInt?
  priceText    String?
  imageId      String
  stockStatus  String
  isActive     Boolean  @default(true)
  sortOrder    Int      @default(0)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  business     Business @relation(fields: [businessId], references: [id])
  image        Media    @relation("ProductImage", fields: [imageId], references: [id], onDelete: Restrict)

  @@index([imageId])
  @@index([businessId, isActive, sortOrder, createdAt])
}

model Media {
  id           String   @id @default(cuid())
  businessId   String
  storageKey   String   @unique
  provider     String
  mimeType     String
  sizeBytes    Int
  width        Int
  height       Int
  createdAt    DateTime @default(now())

  business     Business  @relation(fields: [businessId], references: [id])
  products     Product[] @relation("ProductImage")
  logoFor      Business[] @relation("BusinessLogo")

  @@index([businessId])
}
```

در schema نهایی باید مدل‌های `User`، `BusinessSettings`، `Session` (با `onDelete: Cascade` از `User`) و `AuthThrottle`، محدودیت‌های referential action، indexها و طول فیلدها به‌طور کامل تعریف شوند. اعتبارسنجی ترکیب priceType و priceAmount/priceText در لایه Domain/Application انجام شود؛ constraint دیتابیس در صورت پشتیبانی Provider نیز می‌تواند اضافه شود.
