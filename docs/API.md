# Movie Library API

نشانی پایه: `https://movie-library.buildordev.workers.dev`

مشخصات OpenAPI: `GET /openapi.json`

## ورود و امنیت نشست
- ورود کاربران از مسیر `/auth/github` با OAuth انجام می‌شود؛ Callback باید دقیقاً روی `/auth/github/callback` تنظیم شده باشد.
- مالک فقط وقتی نقش `Admin` می‌گیرد که ایمیل اصلی GitHub تأییدشده باشد و با `OWNER_EMAIL` تطبیق کند.
- شروع ورود برای هر IP حداکثر ۱۰ بار در ۱۵ دقیقه مجاز است؛ درخواست اضافه با وضعیت `429` و هدر `Retry-After` رد می‌شود.
- نشست مرورگر ۲۴ ساعت اعتبار دارد؛ شناسه نشست خام در D1 ذخیره نمی‌شود و کوکی آن `HttpOnly`, `Secure`, `SameSite=Strict` است.
- خروج از حساب، نشست جاری را از D1 حذف می‌کند.

## احراز هویت برنامه‌ای
- خواندن فهرست و جزئیات فیلم عمومی است.
- ثبت، ویرایش و حذف فیلم با `Authorization: Bearer <token>` انجام می‌شود.
- توکن را یک‌بار با ورود مدیر از GitHub بسازید؛ در کنسول مرورگر سایت اجرا کنید:

```js
const r = await fetch('/api/tokens', {
  method: 'POST',
  headers: {'Content-Type': 'application/json'},
  body: JSON.stringify({name: 'Postman', expiresInDays: 90})
});
const result = await r.json();
console.log(result.token); // فقط همین بار نمایش داده می‌شود
```

- ایجاد، فهرست و لغو توکن نیازمند نشست مدیر و مجوز `users.roles.manage` است.
- توکن‌ها به‌صورت SHA-256 hash ذخیره می‌شوند؛ مقدار خام فقط هنگام ساخت نمایش داده می‌شود.
- مجوزهای توکن در هر درخواست از نقش‌های فعلی کاربر خوانده می‌شوند.
- اعتبار پیش‌فرض ۹۰ روز و حداکثر ۳۶۵ روز است؛ لغو توکن بلافاصله اثر می‌کند.
- توکن را در کد عمومی، مخزن Git یا لاگ‌ها قرار ندهید.

## نمایش، صفحه‌بندی و پیوندهای قابل اشتراک
صفحه عمومی از API صفحه‌بندی‌شده استفاده می‌کند. پارامترهای URL سایت:
- `q`: جستجوی کلی در تمام اطلاعات فیلم؛ شامل عنوان‌ها، کارگردان، بازیگران، ژانرها، کشور، خلاصه داستان، امتیاز، لینک IMDb، لینک‌های فیلم، جوایز و توضیحات تصاویر
- `year`، `genre`، `dubbed`: فیلترهای عمومی
- فیلترهای پیشرفته: `titleFa`، `titleOriginal`، `director`، `actor`، `country`، `synopsis`، `award`، `link`، `imdbUrl`، `yearFrom`، `yearTo`، `ratingMin`، `ratingMax`، `runtimeMin` و `runtimeMax`
- `sort`: مرتب‌سازی
- `page`: شماره صفحه
- `pageSize`: تعداد در صفحه (۱۰، ۲۰، ۵۰ یا ۱۰۰ در رابط سایت؛ API حداکثر ۱۰۰)
- `film`: شناسه فیلم برای نمایش صفحه جزئیات

نمونه لینک فهرست قابل اشتراک: `/?year=2020&genre=Drama&dubbed=yes&sort=imdb_rating_desc&page=2&pageSize=50`

نمونه صفحه فیلم: `/?film=123`

وضعیت فیلترها، صفحه و اندازه صفحه در URL نگهداری می‌شود؛ باز کردن مستقیم لینک یا دکمه بازگشت مرورگر همان وضعیت را بازیابی می‌کند. URLهای پنل مدیریت نیز با `view=admin` و پارامترهای `apage`، `apageSize` و فیلترهای `aq`، `ayear`، `agenre`، `adub` و `asort` قابل بازیابی هستند و همچنان نیازمند ورود و مجوز مدیریتی‌اند.

## اطلاعات تکمیلی فیلم
- ژانرها و بازیگران آرایه‌های بدون محدودیت تعداد هستند؛ نام‌ها با مقایسه بدون حساسیت به بزرگی حروف و فاصله ابتدا/انتها، در جدول مرجع یکتا نگهداری می‌شوند.
- برای پیشنهاد هنگام ورود اطلاعات: `GET /api/v1/suggestions?type=genre|actor|director|award&q=...`؛ این مسیر به یکی از مجوزهای `films.create` یا `films.update` نیاز دارد.
- سه ژانر و دو بازیگر فقط پیشنهاد رابط کاربری هستند؛ محدودیت اجباری نیست.
- کارگردان در جدول مستقل `directors` ذخیره می‌شود و نام جدید در زمان ثبت فیلم ایجاد می‌شود.
- امتیاز IMDb باید بین ۷٫۰ و ۱۰٫۰ و مضرب ۰٫۱ باشد؛ مقدارهایی مثل ۸٫۴ معتبر و ۸٫۴۵ نامعتبرند.
- لینک‌ها در فرم مستقل و با APIهای `GET/PUT /api/films/{id}/links` مدیریت می‌شوند. هر لینک شامل `title`، `quality`، `url` و `audio_type` با مقدار `original` یا `dubbed` است. در API ویرایش فیلم، اگر فیلد `links` ارسال نشود، لینک‌های قبلی حفظ می‌شوند.
- خلاصه داستان در فیلد `synopsis` ذخیره و در جزئیات فیلم نمایش داده می‌شود.
- جوایز به‌صورت نرمال‌شده نگهداری می‌شوند: `awards` برای نام یکتای رویداد، `award_categories` برای بخش‌های هر رویداد و `film_awards` برای ارتباط فیلم، بخش و سال. بنابراین نام رویداد و عنوان بخش بین فیلم‌ها تکرار فیزیکی نمی‌شوند. هر رکورد شامل `name`، `year` و `category` است.
- جوایز از فرم مستقل و APIهای `GET/PUT /api/films/{id}/awards` مدیریت می‌شوند. در جزئیات عمومی فیلم نیز جوایز نمایش داده می‌شوند.
- تصاویر از مسیر `POST /api/films/{id}/images` با `multipart/form-data` و فیلد `file` بارگذاری می‌شوند. فرمت‌های JPG، PNG و WebP تا ۸ مگابایت پذیرفته می‌شوند.
- حذف تصویر: `DELETE /api/films/{id}/images/{imageId}`؛ انتخاب تصویر اصلی: `PUT /api/films/{id}/images/{imageId}/primary`.
- تصویر عمومی از مسیر `/media/{objectKey}` ارائه می‌شود. فایل‌ها در Cloudflare R2 ذخیره می‌شوند، نه در دیتابیس.

## فعال‌سازی فضای تصویر
برای فعال شدن بارگذاری تصویر، در Cloudflare Dashboard بخش R2 را یک‌بار فعال کنید. سپس bucket با نام `movie-library-images` ساخته و به Worker با binding به نام `IMAGES` متصل می‌شود. R2 دارای سهمیه رایگان ماهانه است؛ مصرف مازاد تابع تعرفه Cloudflare خواهد بود.

## نمونه‌ها

```bash
curl 'https://movie-library.buildordev.workers.dev/api/v1/films?page=1&pageSize=20&sort=imdb_rating_desc'
```

```bash
curl -X POST 'https://movie-library.buildordev.workers.dev/api/v1/films' \
  -H 'Authorization: Bearer YOUR_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{
    "title_fa": "عنوان فارسی",
    "title_original": "Original Title",
    "release_year": 2020,
    "imdb_rating": 7.5,
    "genres": ["Drama", "Thriller"],
    "primary_genre": "Drama",
    "actors": ["Actor One"],
    "dubbed_fa": "unknown"
  }'
```

## Endpointها

| متد | مسیر | دسترسی |
|---|---|---|
| GET | `/api/v1/films` | عمومی؛ صفحه‌بندی، جستجو، فیلتر و مرتب‌سازی |
| GET | `/api/v1/films/{id}` | عمومی |
| GET | `/api/v1/suggestions` | `films.create` یا `films.update` |
| GET/PUT | `/api/films/{id}/awards` | `films.create` یا `films.update` |
| GET/PUT | `/api/films/{id}/links` | `films.create` یا `films.update` |
| POST | `/api/films/{id}/images` | `films.create` یا `films.update` |
| DELETE | `/api/films/{id}/images/{imageId}` | `films.update` |
| PUT | `/api/films/{id}/images/{imageId}/primary` | `films.update` |
| POST | `/api/v1/films` | `films.create` |
| PUT | `/api/v1/films/{id}` | `films.update` |
| DELETE | `/api/v1/films/{id}` | `films.delete` |
| GET | `/api/me` | نشست یا Bearer Token |
| GET/POST | `/api/tokens` | نشست مدیر با `users.roles.manage` |
| DELETE | `/api/tokens/{id}` | نشست مدیر با `users.roles.manage` |
| GET | `/openapi.json` | عمومی |

پارامترهای فهرست: `page`, `pageSize` (حداکثر ۱۰۰), `q`, `year`, `genre`, `dubbed`, `sort`.
برای فهرست مدیریتی، `admin=1` را اضافه کنید؛ این حالت به مجوز `films.create` نیاز دارد.
مرتب‌سازی: `release_year_desc`, `release_year_asc`, `imdb_rating_desc`, `imdb_rating_asc`, `title_asc`.

## قواعد ثبت فیلم
- سال انتشار دقیقاً چهار رقم، از ۱۸۹۵ تا سال جاری؛ امتیاز IMDb بین ۱٫۰ تا ۱۰٫۰ با دقت یک رقم اعشار.
- حداقل یک ژانر؛ تعداد ژانرها و بازیگران محدود نیست. ژانر اول باید ژانر اصلی باشد و عاشقانه نباشد.
- لینک IMDb در صورت ارسال باید معتبر باشد.

هیچ فیلمی در migration درج نشده است.


## امتیازدهی و نظرات کاربران
- `GET /api/v1/films/{id}` میانگین امتیاز، تعداد رأی‌ها، رأی کاربر جاری (در صورت ورود) و نظرات تأییدشده را برمی‌گرداند.
- `PUT /api/films/{id}/rating` برای کاربر واردشده؛ بدنه: `{"rating":8}`. هر حساب برای هر فیلم فقط یک رأی دارد و رأی بعدی جایگزین رأی قبلی می‌شود.
- `POST /api/films/{id}/comments` برای کاربر واردشده؛ بدنه: `{"body":"متن نظر"}`. نظر با وضعیت `pending` ثبت می‌شود و تا تأیید مدیر نمایش عمومی ندارد.
- `GET /api/admin/comments?status=pending|approved|rejected|all`، `PATCH /api/admin/comments/{id}` با بدنه `{"status":"approved"}` یا `{"status":"rejected"}` و `DELETE /api/admin/comments/{id}` نیازمند مجوز `comments.manage` هستند.
- هر کاربر حداکثر یک نظر در هر ۳۰ ثانیه می‌تواند ثبت کند.


## اتصال TMDB
- توکن Read Access از نوع Bearer در Secret محیط Worker با نام `TMDB_ACCESS_TOKEN` نگهداری می‌شود؛ در صورت استفاده از کلید v3 می‌توان آن را با نام `TMDB_API_KEY` به‌عنوان Secret تعریف کرد. هیچ‌کدام را در مخزن یا فایل‌های عمومی قرار ندهید.
- تنظیم Secret: `npx wrangler secret put TMDB_ACCESS_TOKEN` و سپس مقدار توکن API Read Access را وارد کنید. برای کلید v3 از `npx wrangler secret put TMDB_API_KEY` استفاده کنید.
- پنل مدیریت، جستجوی فیلم، کشف بر اساس سال/ژانر/امتیاز و دریافت جزئیات، عوامل و شناسه IMDb را از مسیرهای `/api/admin/tmdb/*` ارائه می‌کند.
- داده‌های TMDB به‌عنوان داده خارجی ثبت می‌شوند؛ `tmdb_vote_average` و `tmdb_vote_count` مستقل از `imdb_rating` هستند. فرم ثبت، امتیاز IMDb را از مدیر می‌خواهد و هرگز امتیاز TMDB را به‌جای آن قرار نمی‌دهد.
- شناسه TMDB در `tmdb_id` ذخیره و با ایندکس یکتا از اتصال یک فیلم محلی به چند رکورد TMDB جلوگیری می‌شود.
- پاسخ‌های خواندنی TMDB در Cache API برای ۵ دقیقه cache می‌شوند؛ خطای TMDB نباید صفحات عمومی کتابخانه را از کار بیندازد.
- استفاده از TMDB نیازمند رعایت attribution و شرایط مجوز آن است. در صورت تجاری شدن محصول، وضعیت مجوز باید مستقیماً با TMDB بررسی شود.


## اتصال دستیارها از طریق MCP (گردش‌کار تولید و نگهداری محتوا)

سرور MCP با Streamable HTTP در مسیر `POST /mcp` در دسترس است. نسخه پروتکل فعلی `2025-03-26` است و ابزارها از طریق JSON-RPC `initialize`، `tools/list` و `tools/call` ارائه می‌شوند.

### ساخت اعتبارنامه اتصال
مدیر واردشده با مجوز `users.roles.manage` می‌تواند از مسیر `POST /api/admin/integrations/tokens` یک توکن مستقل بسازد. بدنه نمونه: `{"name":"Content assistant","expiresInDays":90}`. توکن فقط در پاسخ ایجاد نمایش داده می‌شود؛ مقدار خام آن ذخیره نمی‌شود. توکن‌ها حداکثر ۳۶۵ روز اعتبار دارند. scopeهای پیش‌فرض توکن جدید `tmdb.read`، `library.read` و `content.write` هستند. برای حذف دائمی باید scope جداگانه `content.delete` را صریحاً در بدنه درخواست ارسال کرد.

- `GET /api/admin/integrations/tokens`: فهرست توکن‌ها بدون مقدار محرمانه.
- `DELETE /api/admin/integrations/tokens/{id}`: لغو فوری توکن.
- `POST /mcp`: درخواست‌های MCP با هدر `Authorization: Bearer mcp_...`.

هر توکن محدودیت ۶۰ درخواست در دقیقه دارد. ابزارهای MCP براساس scope همان توکن در `tools/list` نمایش داده می‌شوند. توکن مستقل MCP به نشست مدیر و API tokenهای موجود دسترسی پیدا نمی‌کند.


### مدیریت از داخل پنل
در بخش «تنظیمات سایت» پنل مدیریت، کارت «اتصال دستیارها (MCP)» برای ساخت و مدیریت اتصال‌ها در دسترس است:
- نام اتصال و مدت اعتبار ۳۰، ۹۰، ۱۸۰ یا ۳۶۵ روز را انتخاب کنید.
- مقدار خام توکن فقط در پاسخ ساخت نمایش داده می‌شود و در همان لحظه امکان کپی دارد؛ پس از بستن صفحه یا بارگذاری مجدد قابل بازیابی نیست.
- فهرست اتصال‌ها وضعیت فعال/منقضی/لغوشده، scopeها، تاریخ ساخت، انقضا و آخرین استفاده را نشان می‌دهد.
- لغو اتصال با تأیید مدیر انجام می‌شود و اثر آن فوری است.
- درخواست‌های تغییردهنده به Origin هم‌دامنه محدود شده‌اند و پاسخ‌های حاوی اطلاعات اتصال با `Cache-Control: no-store` ارسال می‌شوند.

### ابزارهای MCP

- **پژوهش TMDB (`tmdb.read`):** `search_tmdb_movies`, `discover_tmdb_movies`, `get_tmdb_movie`, `get_tmdb_movie_credits`, `get_tmdb_movie_images`, `get_tmdb_recommendations`, `get_tmdb_similar_movies`, `get_trending_tmdb_movies`.
- **خواندن و بررسی کتابخانه (`library.read`):** `search_movie_library`, `get_content_overview`, `list_library_films`, `get_library_film`, `find_library_duplicates`. این ابزارها برای صفحه‌بندی، پیدا کردن فیلدهای ناقص، مرور پوشش سال‌ها و بررسی تکراری‌ها طراحی شده‌اند.
- **تولید و اصلاح محتوا (`content.write`):** `create_library_film` و `update_library_film`. ویرایش فقط فیلدهای ارسالی را تغییر می‌دهد؛ فیلدها و مجموعه‌های ارسال‌نشده حفظ می‌شوند. قبل از ثبت، `find_library_duplicates` را اجرا کن. در صورت برخورد شناسه TMDB یا عنوان اصلی و سال، ابزار به‌جای ثبت تکراری، تعارض و شناسه رکورد موجود را برمی‌گرداند.
- **حذف دائمی (`content.delete`):** `delete_library_film` علاوه بر scope مستقل، شناسه فیلم و عنوان اصلی برای تأیید تطبیق می‌خواهد. این مجوز به‌صورت پیش‌فرض صادر نمی‌شود.

قواعد انتخاب محتوای تحریریه‌ای مانند غیرانیمیشن بودن، غیرهندی بودن، عاشقانه نبودن، حداقل امتیاز ۷ و تعداد محدود بازیگران، محدودیت API یا دیتابیس نیستند؛ این‌ها فقط هنگام تهیه فهرست‌های پیشنهادی اعمال می‌شوند.

امتیازهای TMDB و IMDb در پاسخ‌ها جدا هستند. خروجی TMDB داده خارجی است و وضعیت دوبله فارسی از آن استنباط نمی‌شود. برای استفاده از داده TMDB باید attribution آن رعایت شود.
