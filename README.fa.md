# Movie Library

سایت عمومی فارسی برای فهرست فیلم‌های سینمایی منتخب؛ احراز هویت با GitHub و مجوزدهی مبتنی بر نقش و مجوز.

## زیرساخت
- Cloudflare Workers
- Cloudflare D1
- Cloudflare R2 (ذخیره فایل تصویر)
- مخزن GitHub: mahdi-jive/movie-library

## معماری احراز هویت و مجوزدهی
- احراز هویت (Authentication) از مجوزدهی (Authorization) مستقل است.
- هویت کاربر با شناسه پایدار حساب GitHub ذخیره می‌شود؛ ایمیل صرفاً برای شناسایی مالک اولیه و نمایش اطلاعات است.
- نشست‌ها به کاربر متصل‌اند و شناسه نشست فقط به‌صورت SHA-256 hash در D1 ذخیره می‌شود؛ کوکی نشست `HttpOnly`, `Secure`, `SameSite=Strict` و با اعتبار ۲۴ ساعت است.
- شروع ورود GitHub برای هر IP حداکثر ۱۰ بار در بازه ۱۵ دقیقه مجاز است؛ پس از آن پاسخ `429` و `Retry-After` برمی‌گردد. کلید محدودسازی فقط هش روزانه IP است و IP خام ذخیره نمی‌شود.
- نقش `Admin` فقط در صورت تطبیق ایمیل اصلی و تأییدشده GitHub با `OWNER_EMAIL` تخصیص داده می‌شود.
- نشست‌های منقضی و رکوردهای قدیمی محدودسازی ورود هنگام ورود موفق پاک‌سازی می‌شوند.
- برای احراز هویت از APIهای داخلی Web Crypto و D1 استفاده شده و وابستگی خارجی/CDN لازم نیست.
- نقش‌ها در `roles`، مجوزها در `permissions`، نگاشت نقش به مجوز در `role_permissions` و انتساب نقش به کاربر در `user_roles` نگهداری می‌شوند.
- در شروع فقط نقش `Admin` ساخته شده و به حساب دارای ایمیل اصلی و تأییدشده مالک تخصیص می‌یابد.
- کاربران GitHub دیگر می‌توانند احراز هویت شوند، اما تا زمان تخصیص نقش هیچ دسترسی مدیریتی ندارند.
- اضافه‌کردن نقش‌هایی مثل `Editor` و `Viewer` با درج نقش و تخصیص مجوزها انجام می‌شود؛ نیازی به تغییر OAuth یا ساختار ورود نیست.
- تغییر نقش و مجوز در هر درخواست بعدی اعمال می‌شود، چون مجوزها از D1 خوانده می‌شوند.

## API مدیریت دسترسی
- `GET /api/me`: وضعیت ورود، نقش‌ها و مجوزهای کاربر جاری.
- `GET /api/users`: فهرست کاربران (نیازمند `users.read`).
- `GET /api/roles`: فهرست نقش‌ها (نیازمند `users.roles.manage`).
- `POST /api/roles`: ایجاد نقش؛ بدنه نمونه: `{"name":"Editor","description":"ویرایشگر محتوا"}`.
- `GET /api/permissions`: فهرست مجوزهای تعریف‌شده.
- `PUT /api/roles/{roleId}/permissions`: جایگزینی مجوزهای یک نقش؛ بدنه نمونه: `{"permissions":["films.create"]}`.
- `PUT /api/users/{userId}/roles`: جایگزینی نقش‌های یک کاربر؛ بدنه نمونه: `{"roles":["Editor"]}`.
- تمام مسیرهای مدیریتی فوق به مجوز مناسب نیاز دارند؛ endpoint عمومی فیلم‌ها بدون ورود قابل خواندن است.

## مجوزهای پایه
- `films.create`, `films.update`, `films.delete`
- `users.read`, `users.roles.manage`, `audit.read`

## مدل اطلاعات فیلم
- ژانرها و بازیگران در جداول مرجع یکتا ذخیره می‌شوند؛ ارتباط فیلم با آن‌ها چندبه‌چند و بدون سقف تعداد است.
- سه ژانر و دو بازیگر، پیشنهاد رابط کاربری هستند نه محدودیت اعتبارسنجی.
- کارگردان در جدول مستقل `directors` نگهداری می‌شود.
- لینک‌های پخش/دریافت در `film_links` با عنوان، کیفیت، نشانی و نوع صوت (زبان اصلی/دوبله) نگهداری می‌شوند.
- فراداده تصاویر در D1 و فایل تصاویر در Cloudflare R2 ذخیره می‌شود؛ binding نام `IMAGES` است.
- امتیاز IMDb در بازه ۷٫۰ تا ۱۰٫۰ با دقت یک رقم اعشار اعتبارسنجی می‌شود.

## قواعد اعتبارسنجی سمت سرور
- امتیاز IMDb بین ۷ تا ۱۰
- فقط فیلم غیرانیمیشنی
- ۱ تا ۳ ژانر و ژانر اول به‌عنوان ژانر اصلی
- ژانر اصلی عاشقانه ممنوع
- حداکثر دو بازیگر اصلی
- یکتایی عنوان اصلی و سال انتشار

## تنظیمات GitHub OAuth
در OAuth App:
- Homepage URL: `https://movie-library.buildordev.workers.dev`
- Authorization callback URL: `https://movie-library.buildordev.workers.dev/auth/github/callback`

در Cloudflare Worker variables:
- `OWNER_EMAIL`: ایمیل اصلی و تأییدشده مالک GitHub
- `GITHUB_REDIRECT_URI`: آدرس callback بالا
- `GITHUB_CLIENT_ID`: Client ID اپلیکیشن OAuth

در Cloudflare Worker secrets:
- `GITHUB_CLIENT_SECRET`: Client Secret اپلیکیشن OAuth

## راه‌اندازی محلی
`npm install -g wrangler`
`wrangler dev`

برای انتشار:
`wrangler deploy`

هیچ فیلمی در migration درج نشده است.
