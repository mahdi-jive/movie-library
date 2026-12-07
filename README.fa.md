# Movie Library

سایت عمومی فارسی برای فهرست فیلم‌های سینمایی منتخب؛ مدیریت محتوا فقط برای مدیر.

## زیرساخت
- Cloudflare Workers
- Cloudflare D1
- مخزن GitHub: mahdi-jive/movie-library

## قواعد اعتبارسنجی سمت سرور
- امتیاز IMDb بین ۷ تا ۱۰
- فقط فیلم غیرانیمیشنی
- ۱ تا ۳ ژانر و ژانر اول به‌عنوان ژانر اصلی
- ژانر اصلی عاشقانه ممنوع
- حداکثر دو بازیگر اصلی
- یکتایی عنوان اصلی و سال انتشار

## راه‌اندازی محلی
`npm install -g wrangler`
`wrangler dev`

## Secrets لازم
`wrangler secret put ADMIN_PASSWORD`
`wrangler secret put SESSION_SECRET`

برای انتشار:
`wrangler deploy`

هیچ فیلمی در migration درج نشده است.
