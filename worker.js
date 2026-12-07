const OPENAPI = {"openapi":"3.1.0","info":{"title":"Movie Library API","version":"1.0.0","description":"API مستقل کتابخانه فیلم؛ فهرست عمومی و عملیات مدیریتی مبتنی بر مجوز."},"servers":[{"url":"https://movie-library.buildordev.workers.dev"}],"components":{"securitySchemes":{"BearerAuth":{"type":"http","scheme":"bearer","bearerFormat":"MovieLibrary API Token"},"BrowserSession":{"type":"apiKey","in":"cookie","name":"ml_session"}},"schemas":{"Film":{"type":"object","properties":{"id":{"type":"integer"},"title_fa":{"type":"string"},"title_original":{"type":"string"},"release_year":{"type":"integer"},"imdb_rating":{"type":"number","minimum":1,"maximum":10,"multipleOf":0.1},"imdb_url":{"type":["string","null"]},"director":{"type":["string","null"]},"country":{"type":["string","null"]},"dubbed_fa":{"type":"string","enum":["yes","no","unknown"]},"genres":{"type":"array","items":{"type":"string"}},"actors":{"type":"array","items":{"type":"string"}}}},"FilmInput":{"type":"object","required":["title_fa","title_original","release_year","imdb_rating","genres","primary_genre"],"properties":{"title_fa":{"type":"string"},"title_original":{"type":"string"},"release_year":{"type":"integer","minimum":1895,"maximum":2100,"description":"Four-digit year; future years are rejected."},"imdb_rating":{"type":"number","minimum":1,"maximum":10,"multipleOf":0.1},"imdb_url":{"type":"string","maxLength":300},"director":{"type":"string","maxLength":160},"country":{"type":"string","maxLength":100},"synopsis":{"type":"string","maxLength":5000},"runtime_minutes":{"type":"integer","minimum":1,"maximum":600},"genres":{"type":"array","minItems":1,"items":{"type":"string","maxLength":80}},"primary_genre":{"type":"string"},"actors":{"type":"array","items":{"type":"string","maxLength":120}},"dubbed_fa":{"type":"string","enum":["yes","no","unknown"]},"links":{"type":"array","items":{"type":"object"}},"awards":{"type":"array","items":{"type":"object"}}}}}},"paths":{"/openapi.json":{"get":{"summary":"دریافت مشخصات OpenAPI","responses":{"200":{"description":"OpenAPI document"}}}},"/api/v1/films":{"get":{"summary":"فهرست صفحه‌بندی‌شده فیلم‌ها","parameters":[{"name":"page","in":"query","schema":{"type":"integer","default":1}},{"name":"pageSize","in":"query","schema":{"type":"integer","minimum":1,"maximum":100,"default":20}},{"name":"q","in":"query","schema":{"type":"string"}},{"name":"year","in":"query","schema":{"type":"integer"}},{"name":"genre","in":"query","schema":{"type":"string"}},{"name":"dubbed","in":"query","schema":{"type":"string","enum":["yes","no","unknown"]}},{"name":"sort","in":"query","schema":{"type":"string","enum":["release_year_desc","release_year_asc","imdb_rating_desc","imdb_rating_asc","title_asc"]}},{"name":"admin","in":"query","schema":{"type":"string","enum":["1"]}}],"responses":{"200":{"description":"صفحه فیلم‌ها"},"403":{"description":"نیازمند مجوز films.create در حالت admin"}}},"post":{"summary":"ثبت فیلم","security":[{"BearerAuth":[]}],"requestBody":{"required":true,"content":{"application/json":{"schema":{"$ref":"#/components/schemas/FilmInput"}}}},"responses":{"201":{"description":"فیلم ثبت شد"},"401":{"description":"توکن نامعتبر"},"403":{"description":"مجوز films.create لازم است"}}}},"/api/v1/films/{id}":{"parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"integer"}}],"get":{"summary":"جزئیات فیلم","responses":{"200":{"description":"جزئیات فیلم"},"404":{"description":"یافت نشد"}}},"put":{"summary":"ویرایش فیلم","security":[{"BearerAuth":[]}],"requestBody":{"required":true,"content":{"application/json":{"schema":{"$ref":"#/components/schemas/FilmInput"}}}},"responses":{"200":{"description":"ویرایش شد"},"403":{"description":"مجوز films.update لازم است"}}},"delete":{"summary":"حذف فیلم","security":[{"BearerAuth":[]}],"responses":{"200":{"description":"حذف شد"},"403":{"description":"مجوز films.delete لازم است"}}}},"/api/tokens":{"get":{"summary":"فهرست توکن‌های کاربر جاری","security":[{"BrowserSession":[]}],"responses":{"200":{"description":"فهرست توکن‌ها"}}},"post":{"summary":"ساخت توکن API","security":[{"BrowserSession":[]}],"requestBody":{"required":true,"content":{"application/json":{"schema":{"type":"object","required":["name"],"properties":{"name":{"type":"string","maxLength":80},"expiresInDays":{"type":"integer","minimum":1,"maximum":365,"default":90}}}}}},"responses":{"201":{"description":"توکن؛ فقط در این پاسخ نمایش داده می‌شود"}}}},"/api/tokens/{id}":{"delete":{"summary":"لغو توکن API","security":[{"BrowserSession":[]}],"parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"integer"}}],"responses":{"200":{"description":"توکن لغو شد"}}}}}};
OPENAPI.components.schemas.FilmInput.properties.imdb_rating.multipleOf=0.1;
delete OPENAPI.components.schemas.FilmInput.properties.genres.maxItems;
delete OPENAPI.components.schemas.FilmInput.properties.actors.maxItems;
OPENAPI.components.schemas.FilmInput.properties.links={type:"array",items:{type:"object",required:["title","quality","url","audio_type"],properties:{title:{type:"string"},quality:{type:"string"},url:{type:"string",format:"uri"},audio_type:{type:"string",enum:["original","dubbed"]}}}};
OPENAPI.components.schemas.Film.properties.links={type:"array",items:{"$ref":"#/components/schemas/FilmLink"}};
OPENAPI.components.schemas.FilmLink={type:"object",properties:{id:{type:"integer"},title:{type:"string"},quality:{type:"string"},url:{type:"string",format:"uri"},audio_type:{type:"string",enum:["original","dubbed"]}}};
OPENAPI.components.schemas.Film.properties.images={type:"array",items:{type:"object",properties:{id:{type:"integer"},url:{type:"string",format:"uri"},is_primary:{type:"boolean"}}}};
OPENAPI.paths["/api/v1/suggestions"]={get:{summary:"پیشنهاد ژانر، بازیگر و کارگردان موجود",security:[{BrowserSession:[]},{BearerAuth:[]}],parameters:[{name:"type",in:"query",required:true,schema:{type:"string",enum:["genre","actor","director","award"]}},{name:"q",in:"query",schema:{type:"string"}}],responses:{"200":{description:"پیشنهادها"}}}};
OPENAPI.components.schemas.FilmInput.properties.synopsis={type:"string"};
OPENAPI.components.schemas.FilmInput.properties.awards={type:"array",items:{type:"object",required:["name","year"],properties:{name:{type:"string"},year:{type:"integer",minimum:1800,maximum:2100},category:{type:"string"}}}};
OPENAPI.components.schemas.Film.properties.synopsis={type:["string","null"]};
OPENAPI.components.schemas.Film.properties.awards={type:"array",items:{type:"object",properties:{name:{type:"string"},year:{type:"integer"},category:{type:"string"}}}};
OPENAPI.paths["/api/films/{id}/awards"]={get:{summary:"دریافت جوایز فیلم",security:[{BrowserSession:[]},{BearerAuth:[]}],responses:{"200":{description:"جوایز فیلم"}}},put:{summary:"جایگزینی جوایز فیلم",security:[{BrowserSession:[]},{BearerAuth:[]}],requestBody:{required:true,content:{"application/json":{schema:{type:"object",required:["awards"],properties:{awards:{type:"array",items:{"$ref":"#/components/schemas/FilmAward"}}}}}}},responses:{"200":{description:"جوایز ذخیره شدند"}}}};
OPENAPI.components.schemas.FilmAward={type:"object",required:["name","year"],properties:{name:{type:"string"},year:{type:"integer"},category:{type:"string"}}};
OPENAPI.paths["/api/films/{id}/links"]={get:{summary:"دریافت لینک‌های فیلم",security:[{BrowserSession:[]},{BearerAuth:[]}],responses:{"200":{description:"لینک‌های فیلم"}}},put:{summary:"جایگزینی لینک‌های فیلم",security:[{BrowserSession:[]},{BearerAuth:[]}],requestBody:{required:true,content:{"application/json":{schema:{type:"object",required:["links"],properties:{links:{type:"array",items:{"$ref":"#/components/schemas/FilmLink"}}}}}}},responses:{"200":{description:"لینک‌ها ذخیره شدند"}}}};
OPENAPI.paths["/api/films/{id}/images"]={post:{summary:"بارگذاری تصویر فیلم",security:[{BrowserSession:[]},{BearerAuth:[]}],requestBody:{required:true,content:{"multipart/form-data":{schema:{type:"object",required:["file"],properties:{file:{type:"string",format:"binary"},alt_text:{type:"string"}}}}}},responses:{"201":{description:"تصویر بارگذاری شد"}}}};
OPENAPI.paths["/api/films/{id}/images/{imageId}"]={delete:{summary:"حذف تصویر فیلم",security:[{BrowserSession:[]},{BearerAuth:[]}],responses:{"200":{description:"تصویر حذف شد"}}},put:{summary:"انتخاب تصویر اصلی",security:[{BrowserSession:[]},{BearerAuth:[]}],responses:{"200":{description:"تصویر اصلی تغییر کرد"}}}};
const HTML = String.raw`<!doctype html>
<html lang="fa" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#111a2b"><title>بانک فیلم | CineVault</title>
<style>
:root{--bg:#f4f6fb;--paper:#fff;--ink:#172033;--muted:#758097;--line:#e5e9f1;--brand:#5868e8;--navy:#111a2b;--soft:#eef0ff;--green:#16865b;--red:#c34454;--shadow:0 12px 35px #1c2b4d0b}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.7 Tahoma,Arial,sans-serif}button,input,select{font:inherit}button{cursor:pointer}.top{background:linear-gradient(115deg,#101827,#243456);color:white}.topin{max-width:1220px;margin:auto;padding:17px 22px;display:flex;align-items:center;justify-content:space-between;gap:16px}.brand{display:flex;align-items:center;gap:12px}.logo{width:44px;height:44px;border-radius:14px;background:linear-gradient(145deg,#8390ff,#4e5cdb);display:grid;place-items:center;font-size:23px}.brand h1{font-size:19px;margin:0}.brand p{font-size:12px;color:#c0c9db;margin:1px 0 0}.top-actions{display:flex;align-items:center;gap:10px}.user-state{font-size:12px;color:#e3e8f4}.btn{border:0;border-radius:11px;padding:10px 15px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;gap:7px}.primary{background:var(--brand);color:white}.primary:hover{background:#4655d2}.light{background:#fff;color:#34405b}.outline{background:#ffffff16;border:1px solid #ffffff38;color:#fff}.danger{background:#fff0f1;color:var(--red)}.container{max-width:1220px;margin:28px auto;padding:0 22px}.page-head{display:flex;align-items:end;justify-content:space-between;gap:15px;margin-bottom:18px}.page-head h2{margin:0;font-size:23px}.page-head p{margin:4px 0 0;color:var(--muted)}.panel{background:var(--paper);border:1px solid var(--line);border-radius:17px;box-shadow:var(--shadow)}.filters{padding:16px;display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:10px;margin-bottom:15px}.field{width:100%;min-width:0;padding:10px 12px;border:1px solid #dfe4ee;border-radius:10px;background:white;color:var(--ink);outline:none}.field:focus{border-color:#8792f1;box-shadow:0 0 0 3px #5868e81b}.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:15px}.movie-card{padding:17px}.movie-card h3{margin:0;font-size:16px}.original{color:var(--muted);font-size:12px}.meta{font-size:12px;color:var(--muted);margin:8px 0}.rating{color:#a76c16;font-weight:bold}.tags{display:flex;gap:5px;flex-wrap:wrap}.tag{background:var(--soft);color:#4d5bd0;border-radius:7px;padding:3px 8px;font-size:11px}.empty{padding:45px 20px;text-align:center;color:var(--muted);grid-column:1/-1}.empty b{display:block;color:var(--ink);font-size:16px;margin-bottom:4px}.hidden{display:none!important}
.admin-layout{display:grid;grid-template-columns:215px minmax(0,1fr);gap:17px}.side{padding:14px;height:max-content;position:sticky;top:15px}.side-title{font-size:11px;color:var(--muted);padding:8px 10px}.navitem{width:100%;text-align:right;background:transparent;border:0;border-radius:10px;padding:10px;color:#4f5a70;font-weight:600}.navitem.active,.navitem:hover{background:var(--soft);color:#4e5ddd}.admin-main{min-width:0}.admin-title{padding:19px 21px;display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px}.admin-title h2{font-size:19px;margin:0}.admin-title p{color:var(--muted);margin:2px 0 0;font-size:12px}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:14px}.stat{padding:15px}.stat small{color:var(--muted)}.stat strong{display:block;font-size:23px;margin-top:3px}.toolbar{padding:14px;display:flex;gap:9px;align-items:center;justify-content:space-between;margin-bottom:12px;flex-wrap:wrap}.toolbar .search{flex:1;min-width:180px}.toolbar .selects{display:flex;gap:8px}.tablewrap{overflow:auto}.table{width:100%;border-collapse:collapse;min-width:750px}.table th,.table td{padding:12px 13px;text-align:right;border-bottom:1px solid var(--line);white-space:nowrap}.table th{font-size:11px;color:#69758c;background:#fafbfe}.table td{font-size:12px}.table tr:last-child td{border-bottom:0}.table tbody tr:hover{background:#fafbff}.rowtitle{font-weight:700;color:var(--ink)}.subline{font-size:11px;color:var(--muted)}.rowactions{display:flex;gap:6px}.smallbtn{border:0;border-radius:8px;padding:6px 9px;font-size:11px;font-weight:bold}.pagination{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:13px 15px;color:var(--muted);font-size:12px}.pages{display:flex;gap:5px}.pagebtn{border:1px solid var(--line);background:#fff;border-radius:8px;padding:6px 10px;color:#45516b}.pagebtn.active{background:var(--soft);border-color:#cfd4ff;color:#4f5ddd}.modal{border:0;border-radius:19px;padding:0;width:min(720px,calc(100% - 24px));max-height:90vh;overflow:auto;box-shadow:0 25px 90px #0e193955}.modal::backdrop{background:#101827a8;backdrop-filter:blur(4px)}.modalhead{padding:17px 20px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between}.modalhead h3{margin:0;font-size:17px}.modalbody{padding:20px}.formgrid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.formfield label{display:block;font-size:12px;font-weight:bold;margin-bottom:5px}.wide{grid-column:1/-1}.modalfoot{display:flex;gap:8px;justify-content:flex-start;padding:15px 20px;border-top:1px solid var(--line)}.close{border:0;background:#f0f2f7;border-radius:9px;width:32px;height:32px;font-size:19px;color:#68738a}.status{font-size:12px;color:var(--muted);margin-right:auto}.loginbox{padding:25px}.loginbox h2{margin:12px 0 3px}.loginbox p{color:var(--muted);font-size:13px}.loginbox .btn{width:100%;margin-top:10px}.badge{display:inline-flex;background:#e8f7ef;color:#187b50;border-radius:20px;padding:4px 9px;font-size:11px;font-weight:bold}
@media(max-width:1000px){.advanced-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:850px){.filters{grid-template-columns:1fr 1fr}.admin-layout{grid-template-columns:1fr}.side{position:static;display:flex;align-items:center;gap:5px;overflow:auto}.side-title{display:none}.navitem{white-space:nowrap;width:auto}.stats{grid-template-columns:repeat(3,1fr)}}
@media(max-width:560px){.advanced-grid{grid-template-columns:1fr}.topin{padding:13px 14px}.brand h1{font-size:16px}.brand p{display:none}.user-state{display:none}.container{padding:0 13px;margin:19px auto}.page-head{align-items:flex-start;flex-direction:column}.filters{grid-template-columns:1fr 1fr;padding:12px}.filters input{grid-column:1/-1}.stats{gap:7px}.stat{padding:10px}.stat strong{font-size:18px}.admin-title{padding:14px}.toolbar{align-items:stretch}.toolbar .selects{width:100%}.toolbar .selects>*{flex:1;min-width:0}.formgrid{grid-template-columns:1fr}.wide{grid-column:auto}.pagination{align-items:flex-start;flex-direction:column}.top-actions .btn{padding:8px 10px;font-size:12px}}
.tag-editor{border:1px solid #dfe4ee;border-radius:10px;padding:7px;display:flex;flex-wrap:wrap;gap:6px;min-height:44px;background:#fff}.tag-editor:focus-within{border-color:#8792f1;box-shadow:0 0 0 3px #5868e81b}.tag-chip{display:inline-flex;align-items:center;gap:5px;background:#eef0ff;color:#4d5bd0;border-radius:7px;padding:3px 7px;font-size:12px}.tag-chip button{border:0;background:transparent;color:inherit;font-weight:bold;padding:0 2px}.tag-editor input{border:0;outline:0;flex:1;min-width:120px;padding:4px}.hint{font-size:11px;color:var(--muted);font-weight:normal}.link-row{display:grid;grid-template-columns:1.2fr .8fr 1fr 1.5fr auto;gap:7px;margin:8px 0}.link-row .field{padding:8px;font-size:12px}.image-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(95px,1fr));gap:9px;margin-top:10px}.image-item{position:relative;border:1px solid var(--line);border-radius:10px;overflow:hidden;aspect-ratio:2/3;background:#f4f6fb}.image-item img{width:100%;height:100%;object-fit:cover}.image-item button{position:absolute;top:4px;left:4px;border:0;border-radius:6px;background:#fff;color:#b33;padding:3px 7px}.movie-poster{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:11px;margin-bottom:10px;background:#eef0f5}.section-divider{border:0;border-top:1px solid var(--line);margin:18px 0}.section-title{font-size:14px;margin:0 0 5px}.section-help{font-size:11px;color:var(--muted);margin:0 0 10px}
@media(max-width:720px){.link-row{grid-template-columns:1fr 1fr}.link-row input[data-link-url]{grid-column:1/-1}.link-row button{grid-column:1/-1}}
@media(max-width:560px){.advanced-grid{grid-template-columns:1fr}.link-row{grid-template-columns:1fr}.link-row input[data-link-url],.link-row button{grid-column:auto}}
.list-toolbar,.detail-toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:12px 0}.public-pagination{margin-top:16px;flex-wrap:wrap}.page-size-label{display:flex;align-items:center;gap:8px}.page-size-label .field{width:auto;padding:6px 9px}.page-jump{width:72px;padding:6px 8px;text-align:center}.movie-card{display:flex;flex-direction:column;gap:5px}.movie-card h3 a{color:inherit;text-decoration:none}.movie-card .movie-poster{margin:0 0 7px}.movie-card .card-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:auto;padding-top:8px}.dub-icon{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:6px;font-weight:bold;background:#e8f7ef;color:#187b50}.dub-icon.no{background:#fff0f1;color:#bd4352}.dub-icon.unknown{background:#f1f3f7;color:#788196}.detail-panel{padding:20px;margin-top:12px}.detail-header{display:grid;grid-template-columns:minmax(0,1fr) 220px;gap:20px}.advanced-filter{margin-top:10px;padding:12px 16px}.advanced-filter>summary{cursor:pointer;font-weight:700;display:flex;justify-content:space-between;align-items:center;gap:12px}.advanced-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:14px}.advanced-grid label{display:grid;gap:6px;font-size:12px;color:var(--muted)}.advanced-actions{display:flex;align-items:end}.sort-header{border:0;background:transparent;color:inherit;font:inherit;font-weight:700;cursor:pointer;padding:4px;text-decoration:underline;text-decoration-style:dotted;text-underline-offset:4px}.sort-header:hover{color:var(--primary)}.detail-poster{width:100%;max-height:330px;object-fit:cover;border-radius:13px;background:#eef0f5}.detail-gallery{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;align-content:start}.detail-gallery img{width:100%;max-height:170px;aspect-ratio:3/4;object-fit:cover;border-radius:10px;background:#eef0f5}.detail-title{margin:0;font-size:24px}.detail-section{margin-top:18px}.detail-section h3{font-size:15px;margin:0 0 8px}.detail-copy{white-space:pre-line;line-height:2;color:#44506a}.award-list,.detail-links{display:grid;gap:8px}.award-item,.detail-link{padding:10px 12px;border:1px solid var(--line);border-radius:10px}.award-item strong{display:block}.detail-meta{display:flex;flex-wrap:wrap;gap:7px;margin:10px 0}.detail-meta span{background:#f2f4f9;border-radius:8px;padding:5px 9px;font-size:12px}.detail-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
.table{min-width:0;table-layout:fixed}.table th,.table td{white-space:normal;overflow-wrap:anywhere}.table .col-title{width:34%}.table .col-year{width:12%}.table .col-genre{width:17%}.table .col-rating{width:12%}.table .col-dub{width:10%;text-align:center}.table .col-actions{width:15%}
@media(max-width:560px){.advanced-grid{grid-template-columns:1fr}.filters{grid-template-columns:1fr 1fr}.list-toolbar{align-items:flex-start}.detail-header{grid-template-columns:1fr}.detail-poster{max-height:280px}.detail-title{font-size:20px}.public-pagination{gap:8px}.public-pagination .pages{width:100%;justify-content:center}.page-size-label{margin-right:auto}.table .col-genre,.table .subline{display:none!important}.table .col-title{width:42%}.table .col-year{width:13%}.table .col-rating{width:14%}.table .col-dub{width:10%}.table .col-actions{width:21%}.table th,.table td{padding:8px 5px;font-size:11px}.rowactions{flex-direction:column}.rowactions .smallbtn{padding:5px 4px}.tablewrap{overflow:visible}.page-info{max-width:100%}}
</style></head>
<body>
<header class="top"><div class="topin"><div class="brand"><div class="logo">▣</div><div><h1>بانک اطلاعات فیلم</h1><p>کتابخانه منتخب سینمای جهان</p></div></div><div class="top-actions"><span id="user-state" class="user-state"></span><button id="login-open" class="btn outline">♙ ورود</button><button id="admin-open" class="btn light hidden">پنل مدیریت</button><button id="site-open" class="btn outline hidden">مشاهده سایت</button><button id="logout" class="btn outline hidden">خروج</button></div></div></header>
<main class="container">
<section id="public-view"><div class="page-head"><div><h2>کشف فیلم‌های برتر</h2><p>فیلم‌ها را بر اساس عنوان، سال، ژانر و امتیاز پیدا کنید.</p></div></div>
<div class="panel filters"><input id="public-q" class="field" maxlength="200" placeholder="جستجوی کلی در تمام اطلاعات فیلم؛ حتی خلاصه داستان، جوایز و لینک‌ها"><select id="public-year" class="field"><option value="">همه سال‌ها</option></select><select id="public-genre" class="field"><option value="">همه ژانرها</option></select><select id="public-dub" class="field"><option value="">همه وضعیت‌های دوبله</option><option value="yes">دوبله دارد</option><option value="no">بدون دوبله</option><option value="unknown">نامشخص</option></select><select id="public-sort" class="field"><option value="release_year_desc">جدیدترین سال</option><option value="imdb_rating_desc">بالاترین امتیاز</option><option value="title_asc">عنوان</option></select></div>
<details id="advanced-filter" class="panel advanced-filter"><summary>فیلتر پیشرفته <span class="subline">جستجو در فیلدهای مشخص</span></summary><div class="advanced-grid">
<label>عنوان فارسی<input id="filter-title-fa" class="field" maxlength="200" placeholder="عنوان فارسی"></label><label>عنوان اصلی<input id="filter-title-original" class="field" maxlength="200" placeholder="Original title"></label>
<label>کارگردان<input id="filter-director" class="field" maxlength="160" placeholder="نام کارگردان"></label><label>بازیگر<input id="filter-actor" class="field" maxlength="120" placeholder="نام بازیگر"></label>
<label>کشور<input id="filter-country" class="field" maxlength="100" placeholder="کشور سازنده"></label><label>خلاصه داستان<input id="filter-synopsis" class="field" maxlength="200" placeholder="عبارت موجود در خلاصه داستان"></label>
<label>جایزه یا بخش جایزه<input id="filter-award" class="field" maxlength="160" placeholder="نام جایزه یا بخش"></label><label>لینک یا کیفیت<input id="filter-link" class="field" maxlength="200" placeholder="عنوان، کیفیت یا نشانی لینک"></label>
<label>لینک IMDb<input id="filter-imdb-url" class="field" maxlength="300" placeholder="شناسه یا نشانی IMDb"></label><label>حداقل مدت (دقیقه)<input id="filter-runtime-min" class="field" inputmode="numeric" maxlength="3" placeholder="مثلاً 90"></label><label>حداکثر مدت (دقیقه)<input id="filter-runtime-max" class="field" inputmode="numeric" maxlength="3" placeholder="مثلاً 180"></label>
<label>از سال<input id="filter-year-from" class="field" inputmode="numeric" maxlength="4" placeholder="مثلاً 1990"></label><label>تا سال<input id="filter-year-to" class="field" inputmode="numeric" maxlength="4" placeholder="مثلاً 2026"></label>
<label>حداقل IMDb<input id="filter-rating-min" class="field" inputmode="decimal" placeholder="1.0" maxlength="4"></label><label>حداکثر IMDb<input id="filter-rating-max" class="field" inputmode="decimal" placeholder="10.0" maxlength="4"></label>
<div class="advanced-actions"><button id="clear-advanced" class="btn light" type="button">پاک کردن فیلترهای پیشرفته</button></div></div></details>
<div class="list-toolbar"><div id="public-count" class="subline"></div><button id="share-list" class="btn light" type="button">اشتراک‌گذاری فهرست</button></div><section id="public-films" class="cards"></section><div class="panel pagination public-pagination"><span id="public-page-info"></span><div class="pages"><button class="pagebtn" id="public-prev">قبلی</button><input id="public-page-go" class="field page-jump" type="number" min="1" value="1" aria-label="شماره صفحه"><button class="pagebtn" id="public-go">برو</button><button class="pagebtn" id="public-next">بعدی</button></div><label class="page-size-label">تعداد در صفحه <select id="public-page-size" class="field"><option value="10">۱۰</option><option value="20" selected>۲۰</option><option value="50">۵۰</option><option value="100">۱۰۰</option></select></label></div></section>
<section id="film-detail" class="hidden"><div class="detail-toolbar"><button id="detail-back" class="btn light">← بازگشت به فهرست</button><button id="share-film" class="btn primary">اشتراک‌گذاری فیلم</button></div><div id="film-detail-content"></div></section>
<section id="admin-view" class="hidden"><div class="admin-layout"><aside class="panel side"><div class="side-title">مدیریت محتوا</div><button class="navitem active" data-tab="films">▣ مدیریت فیلم‌ها</button><button class="navitem" data-tab="overview">◫ نمای کلی</button></aside><div class="admin-main"><div class="panel admin-title"><div><h2 id="admin-heading">مدیریت فیلم‌ها</h2><p id="admin-caption">ثبت، ویرایش و سازمان‌دهی اطلاعات فیلم‌ها</p></div><button id="new-film" class="btn primary">＋ ثبت فیلم جدید</button></div><div id="overview" class="hidden"><div class="stats"><div class="panel stat"><small>کل فیلم‌ها</small><strong id="stat-total">۰</strong></div><div class="panel stat"><small>میانگین IMDb</small><strong id="stat-rating">—</strong></div><div class="panel stat"><small>آخرین سال انتشار</small><strong id="stat-year">—</strong></div></div></div><div id="film-management"><div class="panel toolbar"><input id="admin-q" class="field search" maxlength="200" placeholder="جستجوی کلی در تمام اطلاعات فیلم؛ حتی خلاصه داستان، جوایز و لینک‌ها"><div class="selects"><select id="admin-year" class="field"><option value="">همه سال‌ها</option></select><select id="admin-genre" class="field"><option value="">همه ژانرها</option></select><select id="admin-dub" class="field"><option value="">همه وضعیت‌های دوبله</option><option value="yes">دارد</option><option value="no">ندارد</option><option value="unknown">نامشخص</option></select><select id="admin-sort" class="field"><option value="release_year_desc">سال ↓</option><option value="release_year_asc">سال ↑</option><option value="imdb_rating_desc">امتیاز ↓</option><option value="imdb_rating_asc">امتیاز ↑</option><option value="title_asc">عنوان الفبایی ↑</option><option value="title_desc">عنوان الفبایی ↓</option></select></div></div><div class="panel tablewrap"><table class="table"><thead><tr><th class="col-title"><button type="button" class="sort-header" data-sort="title">عنوان فیلم ↕</button></th><th class="col-year"><button type="button" class="sort-header" data-sort="year">سال ↕</button></th><th class="col-genre">ژانر اصلی</th><th class="col-rating"><button type="button" class="sort-header" data-sort="rating">IMDb ↕</button></th><th class="col-dub">دوبله</th><th class="col-actions">عملیات</th></tr></thead><tbody id="film-rows"><tr><td colspan="6">در حال بارگذاری...</td></tr></tbody></table><div class="pagination"><span id="page-info"></span><div class="pages" id="page-buttons"></div><label class="page-size-label">تعداد در صفحه <select id="page-size" class="field" style="width:auto;padding:6px 9px"><option value="10">۱۰</option><option value="20" selected>۲۰</option><option value="50">۵۰</option><option value="100">۱۰۰</option></select></label><div class="pages"><input id="admin-page-go" class="field page-jump" type="number" min="1" value="1" aria-label="شماره صفحه"><button class="pagebtn" id="admin-page-go-btn">برو</button></div></div></div></div></div></div></section>
</main>
<dialog id="login-modal" class="modal"><div class="loginbox"><button class="close" id="login-close" style="float:left">×</button><div class="logo">♙</div><h2>ورود به حساب</h2><p>برای دسترسی به امکانات مدیریتی با GitHub وارد شوید.</p><a class="btn primary" href="/auth/github">ورود با GitHub</a><p id="login-error"></p></div></dialog>
<dialog id="film-modal" class="modal"><form id="film-form"><div class="modalhead"><h3 id="film-modal-title">ثبت فیلم جدید</h3><button type="button" class="close" id="film-close">×</button></div><div class="modalbody"><div class="formgrid"><div class="formfield"><label>عنوان فارسی *</label><input class="field" name="title_fa" maxlength="200" required></div><div class="formfield"><label>عنوان اصلی *</label><input class="field" name="title_original" maxlength="200" required></div><div class="formfield"><label>سال انتشار *</label><input class="field" name="release_year" type="text" inputmode="numeric" maxlength="4" minlength="4" pattern="[0-9]{4}" autocomplete="off" placeholder="مثلاً 2024" required></div><div class="formfield"><label>امتیاز IMDb * <span class="hint">(۱٫۰ تا ۱۰٫۰)</span></label><input class="field" name="imdb_rating" type="text" inputmode="decimal" maxlength="4" pattern="(?:[1-9]\.[0-9]|10\.0)" placeholder="مثلاً 8.4" autocomplete="off" required></div><div class="formfield"><label>کارگردان</label><input class="field" name="director" maxlength="160" list="director-suggestions" autocomplete="off"><datalist id="director-suggestions"></datalist></div><div class="formfield"><label>کشور</label><input class="field" name="country" maxlength="100"></div><div class="formfield wide"><label>خلاصه داستان</label><textarea class="field" name="synopsis" rows="4" maxlength="5000" placeholder="خلاصه داستان فیلم..."></textarea></div><div class="formfield wide"><label>ژانرها * <span class="hint">(پیشنهاد: ۳ مورد؛ بدون محدودیت تعداد)</span></label><div class="tag-editor" data-tag-editor="genres"><div class="tag-chips"></div><input maxlength="80" autocomplete="off" placeholder="نام ژانر را بنویسید و Enter بزنید" list="genre-suggestions"><datalist id="genre-suggestions"></datalist></div></div><div class="formfield wide"><label>بازیگران <span class="hint">(پیشنهاد: ۲ بازیگر اصلی؛ تعداد محدود نیست)</span></label><div class="tag-editor" data-tag-editor="actors"><div class="tag-chips"></div><input maxlength="120" autocomplete="off" placeholder="نام بازیگر را بنویسید و Enter بزنید" list="actor-suggestions"><datalist id="actor-suggestions"></datalist></div></div><div class="formfield"><label>وضعیت دوبله فارسی</label><select class="field" name="dubbed_fa"><option value="unknown">نامشخص</option><option value="yes">دارد</option><option value="no">ندارد</option></select></div><div class="formfield"><label>لینک IMDb</label><input class="field" name="imdb_url" type="url" maxlength="300" placeholder="https://www.imdb.com/title/tt..."></div></div><hr class="section-divider"><section class="wide"><h4 class="section-title">لینک‌های فیلم</h4><p class="section-help">لینک‌ها در فرم مستقل مدیریت می‌شوند.</p><button type="button" class="btn light" id="manage-film-links" disabled>مدیریت لینک‌ها</button></section><hr class="section-divider"><section class="wide"><h4 class="section-title">جوایز فیلم</h4><p class="section-help">نام رویداد جایزه، سال و بخش مربوطه؛ موارد تکراری ثبت نمی‌شوند.</p><button type="button" class="btn light" id="manage-film-awards" disabled>مدیریت جوایز</button></section><hr class="section-divider"><section class="wide"><h4 class="section-title">تصاویر فیلم</h4><p class="section-help">تصاویر JPG، PNG یا WebP تا ۸ مگابایت؛ برای هر فیلم چند تصویر قابل ثبت است.</p><input id="film-images" class="field" type="file" accept="image/jpeg,image/png,image/webp" multiple><div id="film-image-gallery" class="image-grid"></div><div id="film-image-status" class="hint"></div></section></div><div class="modalfoot"><button class="btn primary" type="submit" id="film-save">ثبت فیلم</button><button class="btn light" type="button" id="film-cancel">انصراف</button><span id="film-status" class="status"></span></div></form></dialog>
<dialog id="links-modal" class="modal"><form id="links-form"><div class="modalhead"><h3>مدیریت لینک‌های فیلم</h3><button type="button" class="close" id="links-close">×</button></div><div class="modalbody"><p class="section-help">برای هر لینک، عنوان قابل نمایش، کیفیت و زبان صوت را مشخص کنید.</p><div id="film-links"></div><button type="button" class="btn light" id="add-film-link">＋ افزودن لینک</button></div><div class="modalfoot"><button class="btn primary" type="submit" id="links-save">ذخیره لینک‌ها</button><button type="button" class="btn light" id="links-cancel">انصراف</button><span id="links-status" class="status"></span></div></form></dialog>
<dialog id="awards-modal" class="modal"><form id="awards-form"><div class="modalhead"><h3>مدیریت جوایز فیلم</h3><button type="button" class="close" id="awards-close">×</button></div><div class="modalbody"><p class="section-help">نام جایزه از فهرست موجود پیشنهاد می‌شود؛ سال و بخش را وارد کنید.</p><div id="film-awards"></div><datalist id="award-suggestions"></datalist><button type="button" class="btn light" id="add-film-award">＋ افزودن جایزه</button></div><div class="modalfoot"><button class="btn primary" type="submit" id="awards-save">ذخیره جوایز</button><button type="button" class="btn light" id="awards-cancel">انصراف</button><span id="awards-status" class="status"></span></div></form></dialog>
<script>
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let me=null,adminPage=1,editingId=null,tagValues={genres:[],actors:[]},pendingImages=[],filmLinksCache=[],filmAwardsCache=[];
const login=$('#login-modal'),filmModal=$('#film-modal'),linksModal=$('#links-modal'),awardsModal=$('#awards-modal');
$('#login-open').onclick=()=>login.showModal();$('#login-close').onclick=()=>login.close();$('#film-close').onclick=()=>filmModal.close();$('#film-cancel').onclick=()=>filmModal.close();$('#links-close').onclick=()=>linksModal.close();$('#links-cancel').onclick=()=>linksModal.close();$('#awards-close').onclick=()=>awardsModal.close();$('#awards-cancel').onclick=()=>awardsModal.close();
function fa(n){return Number(n||0).toLocaleString('fa-IR')}
function setView(admin){$('#public-view').classList.toggle('hidden',admin);$('#film-detail').classList.add('hidden');$('#admin-view').classList.toggle('hidden',!admin);$('#admin-open').classList.toggle('hidden',!me?.permissions?.includes('films.create'));$('#site-open').classList.toggle('hidden',!admin);$('#login-open').classList.toggle('hidden',!!me?.authenticated);$('#logout').classList.toggle('hidden',!me?.authenticated)}
async function refreshMe(){try{const r=await fetch('/api/me',{cache:'no-store'});me=await r.json();const allowed=me.authenticated&&me.permissions?.includes('films.create');$('#user-state').textContent=me.authenticated?'وارد شده: '+(me.user?.display_name||me.user?.email):'';$('#admin-open').classList.toggle('hidden',!allowed);$('#site-open').classList.add('hidden');$('#logout').classList.toggle('hidden',!me.authenticated);$('#login-open').classList.toggle('hidden',!!me.authenticated);if(allowed){$('#admin-open').textContent='پنل مدیریت';}else if(me.authenticated){$('#user-state').textContent+=' · بدون دسترسی مدیریتی';}return allowed}catch{me={authenticated:false};return false}}
$('#admin-open').onclick=async()=>{if(await refreshMe()){setView(true);adminPage=1;writeAdminUrl(true);await loadAdmin()}};$('#site-open').onclick=()=>{setView(false);clearAdminUrl(true);loadPublic()};
$('#logout').onclick=async()=>{await fetch('/api/logout',{method:'POST'});me={authenticated:false};setView(false);clearAdminUrl(true);$('#user-state').textContent='';await refreshMe();await loadPublic()};
document.querySelectorAll('.navitem').forEach(b=>b.onclick=async()=>{document.querySelectorAll('.navitem').forEach(x=>x.classList.toggle('active',x===b));const overview=b.dataset.tab==='overview';$('#overview').classList.toggle('hidden',!overview);$('#film-management').classList.toggle('hidden',overview);$('#admin-heading').textContent=overview?'نمای کلی':'مدیریت فیلم‌ها';$('#admin-caption').textContent=overview?'آمار کلی کتابخانه':'ثبت، ویرایش و سازمان‌دهی اطلاعات فیلم‌ها';$('#new-film').classList.toggle('hidden',overview);const state=new URLSearchParams(location.search);if(overview)state.set('tab','overview');else state.delete('tab');history.replaceState({},'',location.pathname+'?'+state.toString());if(overview)await loadStats()});
let publicPage=1,publicPageSize=20,publicTotalPages=1;
function currentPublicParams(){
 const p=new URLSearchParams(),fromUrl=new URLSearchParams(location.search),detailMode=fromUrl.has('film');
 const values={q:$('#public-q').value||(detailMode?fromUrl.get('q')||'':''),year:$('#public-year').value||(detailMode?fromUrl.get('year')||'':''),genre:$('#public-genre').value||(detailMode?fromUrl.get('genre')||'':''),dubbed:$('#public-dub').value||(detailMode?fromUrl.get('dubbed')||'':''),sort:$('#public-sort').value||(detailMode?fromUrl.get('sort')||'':'release_year_desc'),titleFa:$('#filter-title-fa').value||(detailMode?fromUrl.get('titleFa')||'':''),imdbUrl:$('#filter-imdb-url').value||(detailMode?fromUrl.get('imdbUrl')||'':''),runtimeMin:$('#filter-runtime-min').value||(detailMode?fromUrl.get('runtimeMin')||'':''),runtimeMax:$('#filter-runtime-max').value||(detailMode?fromUrl.get('runtimeMax')||'':''),titleOriginal:$('#filter-title-original').value||(detailMode?fromUrl.get('titleOriginal')||'':''),director:$('#filter-director').value||(detailMode?fromUrl.get('director')||'':''),actor:$('#filter-actor').value||(detailMode?fromUrl.get('actor')||'':''),country:$('#filter-country').value||(detailMode?fromUrl.get('country')||'':''),synopsis:$('#filter-synopsis').value||(detailMode?fromUrl.get('synopsis')||'':''),award:$('#filter-award').value||(detailMode?fromUrl.get('award')||'':''),link:$('#filter-link').value||(detailMode?fromUrl.get('link')||'':''),yearFrom:$('#filter-year-from').value||(detailMode?fromUrl.get('yearFrom')||'':''),yearTo:$('#filter-year-to').value||(detailMode?fromUrl.get('yearTo')||'':''),ratingMin:$('#filter-rating-min').value||(detailMode?fromUrl.get('ratingMin')||'':''),ratingMax:$('#filter-rating-max').value||(detailMode?fromUrl.get('ratingMax')||'':''),page:String(publicPage),pageSize:String(publicPageSize)};
 for(const [k,v] of Object.entries(values))if(v!==''&&v!==null)p.set(k,v);
 return p;
}
function writePublicUrl(push=false,filmId=null){
 const p=currentPublicParams();if(filmId)p.set('film',String(filmId));
 const next=location.pathname+(p.toString()?'?'+p.toString():'');
 history[push?'pushState':'replaceState']({},'',next);
}
function filmUrl(id){const p=currentPublicParams();p.set('film',String(id));return location.pathname+'?'+p.toString()}
async function shareCurrentUrl(){
 const url=location.href;
 try{if(navigator.share)await navigator.share({title:document.title,url});else{await navigator.clipboard.writeText(url);alert('پیوند کپی شد.')}}catch(e){if(e.name!=='AbortError')try{await navigator.clipboard.writeText(url);alert('پیوند کپی شد.')}catch{prompt('پیوند صفحه:',url)}}
}
function populatePublicFilters(filters,year='',genre=''){
 $('#public-year').innerHTML='<option value="">همه سال‌ها</option>'+(filters.years||[]).map(y=>'<option value="'+y+'">'+fa(y)+'</option>').join('');
 $('#public-genre').innerHTML='<option value="">همه ژانرها</option>'+(filters.genres||[]).map(g=>'<option value="'+esc(g)+'">'+esc(g)+'</option>').join('');
 $('#public-year').value=year;$('#public-genre').value=genre;
}
async function loadPublic(){
 if(!$('#admin-view').classList.contains('hidden'))return;
 const p=new URLSearchParams(location.search),filmId=p.get('film');
 $('#public-q').value=p.get('q')||'';$('#public-year').value=p.get('year')||'';$('#public-genre').value=p.get('genre')||'';$('#public-dub').value=p.get('dubbed')||'';$('#public-sort').value=p.get('sort')||'release_year_desc';
 const advancedMap={titleFa:'filter-title-fa',titleOriginal:'filter-title-original',director:'filter-director',actor:'filter-actor',country:'filter-country',synopsis:'filter-synopsis',award:'filter-award',link:'filter-link',imdbUrl:'filter-imdb-url',runtimeMin:'filter-runtime-min',runtimeMax:'filter-runtime-max',yearFrom:'filter-year-from',yearTo:'filter-year-to',ratingMin:'filter-rating-min',ratingMax:'filter-rating-max'};
 for(const [key,id] of Object.entries(advancedMap))$('#'+id).value=p.get(key)||'';
 $('#advanced-filter').open=Object.keys(advancedMap).some(key=>!!p.get(key));
 publicPage=Math.max(1,Number(p.get('page'))||1);const requestedSize=Number(p.get('pageSize'))||20;publicPageSize=[10,20,50,100].includes(requestedSize)?requestedSize:20;$('#public-page-size').value=String(publicPageSize);
 $('#public-view').classList.toggle('hidden',!!filmId);$('#film-detail').classList.toggle('hidden',!filmId);
 if(filmId){await loadFilmDetail(filmId);return}
 const params=new URLSearchParams({page:String(publicPage),pageSize:String(publicPageSize),sort:$('#public-sort').value});
 for(const key of ['q','year','genre','dubbed','titleFa','titleOriginal','director','actor','country','synopsis','award','link','imdbUrl','runtimeMin','runtimeMax','yearFrom','yearTo','ratingMin','ratingMax']){const value=p.get(key);if(value)params.set(key,value)}
 $('#public-films').innerHTML='<div class="panel empty">در حال دریافت فیلم‌ها...</div>';
 try{
  const r=await fetch('/api/v1/films?'+params);if(!r.ok)throw new Error('دریافت فهرست فیلم‌ها ناموفق بود');
  const data=await r.json();publicTotalPages=data.totalPages||1;populatePublicFilters(data.filters||{},p.get('year')||'',p.get('genre')||'');
  if(publicPage>publicTotalPages){publicPage=publicTotalPages;writePublicUrl(false);return loadPublic()}
  renderPublic(data);
  writePublicUrl(false);
 }catch(e){$('#public-films').innerHTML='<div class="panel empty"><b>دریافت اطلاعات ناموفق بود</b>'+esc(e.message)+'</div>'}
}
function renderPublic(data){
 $('#public-count').textContent=fa(data.total)+' فیلم';
 $('#public-page-info').textContent='صفحه '+fa(data.page)+' از '+fa(data.totalPages)+' · '+fa(data.items.length)+' فیلم در این صفحه';
 $('#public-page-go').value=String(data.page);$('#public-page-go').max=String(data.totalPages);
 $('#public-prev').disabled=data.page<=1;$('#public-next').disabled=data.page>=data.totalPages;
 $('#public-films').innerHTML=data.items.map(f=>{
  const dub=f.dubbed_fa==='yes'?'<span class="dub-icon" title="دوبله فارسی دارد" aria-label="دوبله فارسی دارد">✓</span>':f.dubbed_fa==='no'?'<span class="dub-icon no" title="دوبله فارسی ندارد" aria-label="دوبله فارسی ندارد">×</span>':'<span class="dub-icon unknown" title="وضعیت دوبله نامشخص" aria-label="وضعیت دوبله نامشخص">؟</span>';
  return '<article class="panel movie-card">'+(f.primary_image_url?'<a href="'+esc(filmUrl(f.id))+'" data-open-film="'+f.id+'"><img class="movie-poster" loading="lazy" src="'+esc(f.primary_image_url)+'" alt="'+esc(f.title_fa)+'"></a>':'')+'<h3><a href="'+esc(filmUrl(f.id))+'" data-open-film="'+f.id+'">'+esc(f.title_fa)+'</a></h3><div class="original">'+esc(f.title_original)+' · '+fa(f.release_year)+'</div><div class="meta"><span class="rating">★ '+Number(f.imdb_rating).toFixed(1)+'/10</span> · '+esc(f.genres?.[0]||'بدون ژانر')+'</div><div class="card-foot"><span class="subline">'+esc((f.actors||[]).slice(0,2).join('، '))+'</span>'+dub+'</div></article>'
 }).join('')||'<div class="panel empty"><b>فیلمی برای نمایش وجود ندارد</b>با تغییر جستجو یا فیلترها دوباره تلاش کنید.</div>';
}
async function loadFilmDetail(id){
 $('#film-detail-content').innerHTML='<div class="panel empty">در حال دریافت اطلاعات فیلم...</div>';
 try{
  const r=await fetch('/api/v1/films/'+encodeURIComponent(id));if(!r.ok)throw new Error('فیلم موردنظر پیدا نشد');
  const f=await r.json(),images=f.images||[],awards=f.awards||[];
  const dub=f.dubbed_fa==='yes'?'دوبله فارسی دارد':f.dubbed_fa==='no'?'دوبله فارسی ندارد':'وضعیت دوبله نامشخص';
  $('#film-detail-content').innerHTML='<article class="panel detail-panel"><div class="detail-header"><div><h2 class="detail-title">'+esc(f.title_fa)+'</h2><div class="original">'+esc(f.title_original)+' · '+fa(f.release_year)+'</div><div class="detail-meta"><span>★ IMDb '+Number(f.imdb_rating).toFixed(1)+'/10</span><span>'+esc(f.director||'کارگردان نامشخص')+'</span><span>'+esc(dub)+'</span><span>'+esc(f.country||'کشور نامشخص')+'</span></div><div class="tags">'+(f.genres||[]).map(g=>'<span class="tag">'+esc(g)+'</span>').join('')+'</div><div class="detail-section"><h3>بازیگران</h3><div class="detail-copy">'+esc((f.actors||[]).join('، ')||'اطلاعاتی ثبت نشده است')+'</div></div><div class="detail-actions">'+(f.imdb_url?'<a class="btn light" href="'+esc(f.imdb_url)+'" target="_blank" rel="noopener">مشاهده در IMDb ↗</a>':'')+'</div></div>'+(images.length?'<div class="detail-gallery">'+images.map(x=>'<img loading="lazy" src="'+esc(x.url)+'" alt="'+esc(x.alt_text||f.title_fa)+'">').join('')+'</div>':'')+'</div><section class="detail-section"><h3>خلاصه داستان</h3><div class="detail-copy">'+esc(f.synopsis||'خلاصه داستانی ثبت نشده است.')+'</div></section><section class="detail-section"><h3>جوایز</h3><div class="award-list">'+(awards.length?awards.map(a=>'<div class="award-item"><strong>'+esc(a.name)+' · '+fa(a.year)+'</strong>'+(a.category?'<span class="subline">'+esc(a.category)+'</span>':'')+'</div>').join(''):'<div class="detail-copy">جایزه‌ای ثبت نشده است.</div>')+'</div></section><section class="detail-section"><h3>لینک‌های فیلم</h3><div class="detail-links">'+((f.links||[]).length?f.links.map(l=>'<a class="detail-link" href="'+esc(l.url)+'" target="_blank" rel="noopener">'+esc(l.title)+' · '+esc(l.quality)+' · '+(l.audio_type==='dubbed'?'دوبله':'زبان اصلی')+'</a>').join(''):'<div class="detail-copy">لینکی ثبت نشده است.</div>')+'</div></section></article>';
  $('#share-film').onclick=shareCurrentUrl;
 }catch(e){$('#film-detail-content').innerHTML='<div class="panel empty"><b>نمایش فیلم ممکن نیست</b>'+esc(e.message)+'</div>'}
}
function changePublicPage(page,push=true){publicPage=Math.max(1,Math.min(publicTotalPages,Number(page)||1));writePublicUrl(push);loadPublic()}
$('#public-films').addEventListener('click',e=>{const a=e.target.closest('[data-open-film]');if(!a)return;e.preventDefault();writePublicUrl(true,a.dataset.openFilm);loadPublic()});
$('#detail-back').onclick=()=>{const p=currentPublicParams();const next=location.pathname+(p.toString()?'?'+p.toString():'');history.pushState({},'',next);loadPublic()};
$('#share-list').onclick=()=>{writePublicUrl(false);shareCurrentUrl()};
$('#public-prev').onclick=()=>changePublicPage(publicPage-1);
$('#public-next').onclick=()=>changePublicPage(publicPage+1);
$('#public-go').onclick=()=>changePublicPage($('#public-page-go').value);
$('#public-page-go').addEventListener('keydown',e=>{if(e.key==='Enter')changePublicPage($('#public-page-go').value)});
$('#public-page-size').onchange=()=>{publicPageSize=Number($('#public-page-size').value)||20;publicPage=1;writePublicUrl(true);loadPublic()};
let publicSearchTimer;
$('#public-q').addEventListener('input',()=>{publicPage=1;clearTimeout(publicSearchTimer);publicSearchTimer=setTimeout(()=>{writePublicUrl(false);loadPublic()},300)});
['public-year','public-genre','public-dub','public-sort'].forEach(id=>$('#'+id).addEventListener('change',()=>{publicPage=1;writePublicUrl(true);loadPublic()}));
 const advancedIds=['filter-title-fa','filter-title-original','filter-director','filter-actor','filter-country','filter-synopsis','filter-award','filter-link','filter-imdb-url','filter-runtime-min','filter-runtime-max','filter-year-from','filter-year-to','filter-rating-min','filter-rating-max'];
 advancedIds.forEach(id=>$('#'+id).addEventListener('input',()=>{publicPage=1;clearTimeout(publicSearchTimer);publicSearchTimer=setTimeout(()=>{if(!advancedFiltersValid())return;writePublicUrl(false);loadPublic()},300)}));
 $('#clear-advanced').onclick=()=>{advancedIds.forEach(id=>$('#'+id).value='');$('#advanced-filter').open=false;publicPage=1;writePublicUrl(true);loadPublic()};
window.addEventListener('popstate',async()=>{const p=new URLSearchParams(location.search);if(p.get('view')==='admin'&&await refreshMe()){setView(true);await loadAdmin();const tab=p.get('tab')==='overview'?'overview':'films';if(!document.querySelector('[data-tab="'+tab+'"]').classList.contains('active'))document.querySelector('[data-tab="'+tab+'"]').click()}else{setView(false);await loadPublic()}});
function writeAdminUrl(push=false){
 const p=new URLSearchParams(location.search);p.delete('film');p.set('view','admin');
 const values={apage:String(adminPage),apageSize:$('#page-size').value,aq:$('#admin-q').value,ayear:$('#admin-year').value,agenre:$('#admin-genre').value,adub:$('#admin-dub').value,asort:$('#admin-sort').value};
 for(const [k,v] of Object.entries(values)){if(v)p.set(k,v);else p.delete(k)}
 history[push?'pushState':'replaceState']({},'',location.pathname+'?'+p.toString());
}
function clearAdminUrl(push=false){
 const p=new URLSearchParams(location.search);for(const k of ['view','apage','apageSize','aq','ayear','agenre','adub','asort','tab'])p.delete(k);
 const next=location.pathname+(p.toString()?'?'+p.toString():'');history[push?'pushState':'replaceState']({},'',next);
}
async function loadAdmin(){
 const urlState=new URLSearchParams(location.search);
 if(urlState.get('view')==='admin'){
  $('#admin-q').value=urlState.get('aq')||'';$('#admin-year').value=urlState.get('ayear')||'';$('#admin-genre').value=urlState.get('agenre')||'';$('#admin-dub').value=urlState.get('adub')||'';$('#admin-sort').value=urlState.get('asort')||'release_year_desc';
  $('#page-size').value=['10','20','50','100'].includes(urlState.get('apageSize'))?urlState.get('apageSize'):'20';
  adminPage=Math.max(1,Number(urlState.get('apage'))||1);
 }
 const queryYear=urlState.get('view')==='admin'?(urlState.get('ayear')||''):$('#admin-year').value,queryGenre=urlState.get('view')==='admin'?(urlState.get('agenre')||''):$('#admin-genre').value;
 const p=new URLSearchParams({admin:'1',page:String(adminPage),pageSize:$('#page-size').value,q:$('#admin-q').value,year:queryYear,genre:queryGenre,dubbed:$('#admin-dub').value,sort:$('#admin-sort').value});$('#film-rows').innerHTML='<tr><td colspan="6">در حال دریافت اطلاعات...</td></tr>';try{const r=await fetch('/api/films?'+p);if(!r.ok)throw new Error((await r.json()).error||'دریافت اطلاعات ناموفق بود');const data=await r.json();const years=data.filters.years,genres=data.filters.genres;const y=urlState.get('view')==='admin'?(urlState.get('ayear')||''):$('#admin-year').value,g=urlState.get('view')==='admin'?(urlState.get('agenre')||''):$('#admin-genre').value;if(adminPage>data.totalPages){adminPage=data.totalPages;writeAdminUrl(false);return loadAdmin()}$('#admin-year').innerHTML='<option value="">همه سال‌ها</option>'+years.map(x=>'<option value="'+x+'">'+x+'</option>').join('');$('#admin-genre').innerHTML='<option value="">همه ژانرها</option>'+genres.map(x=>'<option>'+esc(x)+'</option>').join('');$('#admin-year').value=y;$('#admin-genre').value=g;$('#film-rows').innerHTML=data.items.map(f=>'<tr><td class="col-title"><div class="rowtitle">'+esc(f.title_fa)+'</div><div class="subline">'+esc(f.title_original)+'</div></td><td class="col-year">'+fa(f.release_year)+'</td><td class="col-genre">'+esc(f.genres?.[0]||'—')+'</td><td class="col-rating">★ '+Number(f.imdb_rating).toFixed(1)+'</td><td class="col-dub">'+(f.dubbed_fa==='yes'?'<span class="dub-icon" title="دارد" aria-label="دارد">✓</span>':f.dubbed_fa==='no'?'<span class="dub-icon no" title="ندارد" aria-label="ندارد">×</span>':'<span class="dub-icon unknown" title="نامشخص" aria-label="نامشخص">؟</span>')+'</td><td class="col-actions"><div class="rowactions"><button class="smallbtn" style="background:#eef0ff;color:#4d5bd0" data-edit="'+f.id+'">ویرایش</button><button class="smallbtn danger" data-delete="'+f.id+'">حذف</button></div></td></tr>').join('')||'<tr><td colspan="6" style="text-align:center;padding:35px;color:#758097">موردی پیدا نشد.</td></tr>';const sortNow=$('#admin-sort').value;document.querySelectorAll('.sort-header').forEach(h=>{const key=h.dataset.sort,active=key==='year'?sortNow.startsWith('release_year_'):key==='rating'?sortNow.startsWith('imdb_rating_'):sortNow.startsWith('title_'),asc=key==='year'?sortNow==='release_year_asc':key==='rating'?sortNow==='imdb_rating_asc':sortNow==='title_asc';h.textContent=(key==='year'?'سال':key==='rating'?'IMDb':'عنوان فیلم')+(active?(asc?' ↑':' ↓'):' ↕');h.setAttribute('aria-sort',active?(asc?'ascending':'descending'):'none')});$('#page-info').textContent='نمایش '+fa(data.items.length)+' از '+fa(data.total)+' فیلم · صفحه '+fa(data.page)+' از '+fa(data.totalPages);$('#admin-page-go').value=String(data.page);writeAdminUrl(false);const pageStart=Math.max(1,data.page-2),pageEnd=Math.min(data.totalPages,data.page+2);$('#admin-page-go').max=String(data.totalPages);$('#page-buttons').innerHTML=Array.from({length:pageEnd-pageStart+1},(_,i)=>pageStart+i).map(n=>'<button class="pagebtn '+(n===data.page?'active':'')+'" data-page="'+n+'">'+fa(n)+'</button>').join('');}catch(e){$('#film-rows').innerHTML='<tr><td colspan="6">'+esc(e.message)+'</td></tr>'}}
document.querySelector('.table thead').addEventListener('click',e=>{const h=e.target.closest('[data-sort]');if(!h)return;const key=h.dataset.sort,current=$('#admin-sort').value;const next=key==='year'?(current==='release_year_desc'?'release_year_asc':'release_year_desc'):key==='rating'?(current==='imdb_rating_desc'?'imdb_rating_asc':'imdb_rating_desc'):(current==='title_asc'?'title_desc':'title_asc');$('#admin-sort').value=next;adminPage=1;writeAdminUrl(true);loadAdmin()});
$('#film-rows').onclick=async e=>{const edit=e.target.closest('[data-edit]'),del=e.target.closest('[data-delete]');if(edit)await openEdit(Number(edit.dataset.edit));if(del&&confirm('این فیلم حذف شود؟')){const r=await fetch('/api/films/'+del.dataset.delete,{method:'DELETE'});const d=await r.json();if(!r.ok)alert(d.error||'حذف ناموفق بود');else{await loadAdmin();await loadPublic()}}};
$('#page-buttons').onclick=e=>{const b=e.target.closest('[data-page]');if(b){adminPage=Number(b.dataset.page);writeAdminUrl(true);loadAdmin()}};
$('#admin-page-go-btn').onclick=()=>{adminPage=Math.max(1,Number($('#admin-page-go').value)||1);writeAdminUrl(true);loadAdmin()};
$('#admin-page-go').addEventListener('keydown',e=>{if(e.key==='Enter'){adminPage=Math.max(1,Number(e.target.value)||1);writeAdminUrl(true);loadAdmin()}});
let debounce;['admin-q','admin-year','admin-genre','admin-dub','admin-sort','page-size'].forEach(id=>$('#'+id).addEventListener(id==='admin-q'?'input':'change',()=>{adminPage=1;writeAdminUrl(id!=='admin-q');clearTimeout(debounce);debounce=setTimeout(loadAdmin,250)}));
$('#new-film').onclick=()=>openEdit(null);
function renderTagEditor(name){const host=document.querySelector('[data-tag-editor="'+name+'"]');host.querySelector('.tag-chips').innerHTML=tagValues[name].map((v,i)=>'<span class="tag-chip">'+esc(v)+'<button type="button" data-remove-tag="'+i+'" aria-label="حذف">×</button></span>').join('');}
function addTag(name,value){const v=String(value||'').trim().replace(/[,،]/g,''),max=name==='genres'?80:120;if(!v||tagValues[name].some(x=>x.toLocaleLowerCase()===v.toLocaleLowerCase()))return;if(v.length>max){alert('طول این مقدار بیش از حد مجاز است.');return}tagValues[name].push(v);renderTagEditor(name);}
async function suggest(type,q){const r=await fetch('/api/v1/suggestions?'+new URLSearchParams({type,q}));if(!r.ok)return[];return r.json();}
for(const name of ['genres','actors']){const host=document.querySelector('[data-tag-editor="'+name+'"]'),input=host.querySelector('input'),type=name==='genres'?'genre':'actor';input.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===','){e.preventDefault();addTag(name,input.value);input.value=''}});input.addEventListener('change',()=>{addTag(name,input.value);input.value=''});host.addEventListener('click',e=>{const b=e.target.closest('[data-remove-tag]');if(b){tagValues[name].splice(Number(b.dataset.removeTag),1);renderTagEditor(name)}});let timer;input.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(async()=>{const values=await suggest(type,input.value);document.getElementById(type+'-suggestions').innerHTML=values.map(x=>'<option value="'+esc(x)+'">').join('')},180)})}
$('#film-form [name=director]').addEventListener('input',e=>{clearTimeout(window.directorSuggestTimer);window.directorSuggestTimer=setTimeout(async()=>{const a=await suggest('director',e.target.value);$('#director-suggestions').innerHTML=a.map(x=>'<option value="'+esc(x)+'">').join('')},180)});
function addLinkRow(link={}){const row=document.createElement('div');row.className='link-row';row.innerHTML='<input class="field" data-link-title maxlength="120" placeholder="عنوان لینک" value="'+esc(link.title||'')+'"><input class="field" data-link-quality maxlength="40" placeholder="کیفیت (1080p)" value="'+esc(link.quality||'')+'"><select class="field" data-link-audio><option value="original">زبان اصلی</option><option value="dubbed">دوبله</option></select><input class="field" data-link-url type="url" maxlength="2048" placeholder="https://..." value="'+esc(link.url||'')+'"><button type="button" class="smallbtn danger" data-remove-link>حذف</button>';row.querySelector('[data-link-audio]').value=link.audio_type||'original';row.querySelector('[data-remove-link]').onclick=()=>row.remove();row.addEventListener('input',()=>row.querySelectorAll('input').forEach(x=>x.setCustomValidity('')));$('#film-links').append(row)}
$('#add-film-link').onclick=()=>addLinkRow();
$('#manage-film-links').onclick=()=>{if(!editingId)return;$('#film-links').innerHTML='';filmLinksCache.forEach(addLinkRow);$('#links-status').textContent='';linksModal.showModal()};
function collectLinks(){return [...document.querySelectorAll('#film-links .link-row')].map(r=>({title:r.querySelector('[data-link-title]').value.trim(),quality:r.querySelector('[data-link-quality]').value.trim(),audio_type:r.querySelector('[data-link-audio]').value,url:r.querySelector('[data-link-url]').value.trim()})).filter(x=>x.title||x.quality||x.url)}
function addAwardRow(award={}){const row=document.createElement('div');row.className='link-row award-row';row.innerHTML='<input class="field" data-award-name maxlength="120" list="award-suggestions" placeholder="نام جایزه / جشنواره" value="'+esc(award.name||'')+'"><input class="field" data-award-year type="text" inputmode="numeric" maxlength="4" minlength="4" pattern="[0-9]{4}" placeholder="سال" value="'+esc(award.year||'')+'"><input class="field" data-award-category maxlength="160" placeholder="بخش / عنوان جایزه" value="'+esc(award.category||'')+'"><button type="button" class="smallbtn danger" data-remove-award>حذف</button>';row.querySelector('[data-remove-award]').onclick=()=>row.remove();row.querySelector('[data-award-year]').addEventListener('input',e=>{e.target.value=e.target.value.replace(/[^0-9]/g,'').slice(0,4);e.target.setCustomValidity(uiValidAwardYear(e.target.value)?'':'سال جایزه باید چهار رقم و بین ۱۸۰۰ تا سال جاری باشد.')});row.querySelector('[data-award-name]').addEventListener('input',async e=>{const values=await suggest('award',e.target.value);$('#award-suggestions').innerHTML=values.map(x=>'<option value="'+esc(x)+'">').join('')});$('#film-awards').append(row)}
function collectAwards(){return [...document.querySelectorAll('#film-awards .award-row')].map(r=>({name:r.querySelector('[data-award-name]').value.trim(),year:Number(r.querySelector('[data-award-year]').value),category:r.querySelector('[data-award-category]').value.trim()})).filter(x=>x.name||x.year||x.category)}
$('#add-film-award').onclick=()=>addAwardRow();
$('#manage-film-awards').onclick=()=>{if(!editingId)return;$('#film-awards').innerHTML='';filmAwardsCache.forEach(addAwardRow);$('#awards-status').textContent='';awardsModal.showModal()};
function validateAwardRows(){let ok=true;document.querySelectorAll('#film-awards .award-row').forEach(row=>{const name=row.querySelector('[data-award-name]'),year=row.querySelector('[data-award-year]'),category=row.querySelector('[data-award-category]'),used=name.value.trim()||year.value.trim()||category.value.trim();name.setCustomValidity(used&&!name.value.trim()?'نام جایزه الزامی است.':'');year.setCustomValidity(used&&!uiValidAwardYear(year.value)?'سال جایزه باید چهار رقم و بین ۱۸۰۰ تا سال جاری باشد.':'');if(used&&(!name.value.trim()||!uiValidAwardYear(year.value)))ok=false});return ok&&$('#awards-form').reportValidity()}
$('#awards-form').onsubmit=async e=>{e.preventDefault();if(!editingId||!validateAwardRows())return;const awards=collectAwards();$('#awards-save').disabled=true;$('#awards-status').textContent='در حال ذخیره...';try{const r=await fetch('/api/films/'+editingId+'/awards',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({awards})}),d=await r.json();if(!r.ok)throw new Error(d.error||'ذخیره جوایز ناموفق بود');filmAwardsCache=awards;awardsModal.close()}catch(err){$('#awards-status').textContent=err.message}finally{$('#awards-save').disabled=false}};

function renderImageGallery(images=[]){$('#film-image-gallery').innerHTML=images.map(x=>'<div class="image-item"><img src="'+esc(x.url)+'" alt="'+esc(x.alt_text||'تصویر فیلم')+'">'+(x.is_primary?'<button type="button" style="left:auto;right:4px;color:#987000" disabled>اصلی</button>':'<button type="button" style="left:auto;right:4px;color:#987000" data-primary-image="'+x.id+'">★</button>')+'<button type="button" data-delete-image="'+x.id+'">×</button></div>').join('');$('#film-image-gallery').querySelectorAll('[data-delete-image]').forEach(b=>b.onclick=async()=>{if(!confirm('این تصویر حذف شود؟'))return;const r=await fetch('/api/films/'+editingId+'/images/'+b.dataset.deleteImage,{method:'DELETE'});const d=await r.json();if(!r.ok)alert(d.error||'حذف تصویر ناموفق بود');else await reloadFilmImages()});$('#film-image-gallery').querySelectorAll('[data-primary-image]').forEach(b=>b.onclick=async()=>{const r=await fetch('/api/films/'+editingId+'/images/'+b.dataset.primaryImage+'/primary',{method:'PUT'});if(!r.ok)alert('تغییر تصویر اصلی انجام نشد');else await reloadFilmImages()})}
async function reloadFilmImages(){if(!editingId)return;const r=await fetch('/api/films/'+editingId);if(r.ok){const f=await r.json();renderImageGallery(f.images||[])}}
$('#film-images').addEventListener('change',e=>{pendingImages=[...e.target.files];$('#film-image-status').textContent=pendingImages.length+' تصویر برای بارگذاری انتخاب شد.'});
async function openEdit(id){editingId=id;tagValues={genres:[],actors:[]};pendingImages=[];filmAwardsCache=[];$('#film-form').reset();$('#film-links').innerHTML='';$('#film-image-gallery').innerHTML='';$('#film-image-status').textContent='';filmLinksCache=[];$('#manage-film-links').disabled=!id;$('#manage-film-awards').disabled=!id;$('#film-modal-title').textContent=id?'ویرایش فیلم':'ثبت فیلم جدید';$('#film-save').textContent=id?'ذخیره تغییرات':'ثبت فیلم';$('#film-status').textContent='';if(id){const r=await fetch('/api/films/'+id);if(!r.ok){alert('دریافت اطلاعات فیلم ناموفق بود');return}const f=await r.json();for(const [k,v] of Object.entries({title_fa:f.title_fa,title_original:f.title_original,release_year:f.release_year,imdb_rating:f.imdb_rating,director:f.director,country:f.country,synopsis:f.synopsis,dubbed_fa:f.dubbed_fa,imdb_url:f.imdb_url}))if(v!==null&&v!==undefined)$('#film-form').elements[k].value=v;tagValues.genres=f.genres||[];tagValues.actors=f.actors||[];filmLinksCache=f.links||[];filmAwardsCache=f.awards||[];renderImageGallery(f.images||[])}renderTagEditor('genres');renderTagEditor('actors');filmModal.showModal()}
function validateLinkRows(){let ok=true;document.querySelectorAll('#film-links .link-row').forEach(row=>{const title=row.querySelector('[data-link-title]'),quality=row.querySelector('[data-link-quality]'),url=row.querySelector('[data-link-url]'),used=title.value.trim()||quality.value.trim()||url.value.trim();title.setCustomValidity(used&&!title.value.trim()?'عنوان لینک الزامی است.':'');quality.setCustomValidity(used&&!quality.value.trim()?'کیفیت لینک الزامی است.':'');url.setCustomValidity(used&&!url.value.trim()?'نشانی لینک الزامی است.':'');if(used&&(!title.value.trim()||!quality.value.trim()||!url.value.trim()||!url.checkValidity()))ok=false});return ok&&$('#links-form').reportValidity()}
$('#links-form').onsubmit=async e=>{e.preventDefault();if(!editingId||!validateLinkRows())return;const links=collectLinks();$('#links-save').disabled=true;$('#links-status').textContent='در حال ذخیره...';try{const r=await fetch('/api/films/'+editingId+'/links',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({links})}),d=await r.json();if(!r.ok)throw new Error(d.error||'ذخیره لینک‌ها ناموفق بود');filmLinksCache=links;linksModal.close()}catch(err){$('#links-status').textContent=err.message}finally{$('#links-save').disabled=false}};
function uiValidImdbRating(value){const raw=String(value??"").trim(),n=Number(raw);return /^(?:[1-9]\.[0-9]|10\.0)$/.test(raw)&&Number.isFinite(n)&&n>=1&&n<=10;}
function uiValidReleaseYear(value){const raw=String(value??"").trim(),year=Number(raw);return /^\d{4}$/.test(raw)&&year>=1895&&year<=new Date().getUTCFullYear();}
function uiValidAwardYear(value){const raw=String(value??"").trim(),year=Number(raw);return /^\d{4}$/.test(raw)&&year>=1800&&year<=new Date().getUTCFullYear();}
const yearField=$('#film-form [name=release_year]'),ratingField=$('#film-form [name=imdb_rating]');
yearField.addEventListener('input',()=>{yearField.value=yearField.value.replace(/[^0-9]/g,'').slice(0,4);yearField.setCustomValidity(uiValidReleaseYear(yearField.value)?"":"سال باید چهار رقم و بین ۱۸۹۵ تا سال جاری باشد.")});
ratingField.addEventListener('input',()=>{let v=ratingField.value.replace(',','.').replace(/[^0-9.]/g,'');const dot=v.indexOf('.');if(dot>=0)v=v.slice(0,dot+1)+v.slice(dot+1).replace(/\./g,'');if(v.length>4)v=v.slice(0,4);if(Number(v)>10)v='10.0';ratingField.value=v;ratingField.setCustomValidity(uiValidImdbRating(v)?"":"امتیاز باید بین ۱٫۰ تا ۱۰٫۰ و یک رقم اعشار باشد.")});
const advYearInputs=['filter-year-from','filter-year-to'];advYearInputs.forEach(id=>$('#'+id).addEventListener('input',e=>{e.target.value=e.target.value.replace(/[^0-9]/g,'').slice(0,4)}));
const advRuntimeInputs=['filter-runtime-min','filter-runtime-max'];advRuntimeInputs.forEach(id=>$('#'+id).addEventListener('input',e=>{e.target.value=e.target.value.replace(/[^0-9]/g,'').slice(0,3)}));
const advRatingInputs=['filter-rating-min','filter-rating-max'];advRatingInputs.forEach(id=>$('#'+id).addEventListener('input',e=>{let v=e.target.value.replace(',','.').replace(/[^0-9.]/g,'');const dot=v.indexOf('.');if(dot>=0)v=v.slice(0,dot+1)+v.slice(dot+1).replace(/\./g,'');e.target.value=v.slice(0,4)}));
function advancedFiltersValid(){const yf=$('#filter-year-from').value,yt=$('#filter-year-to').value,rf=$('#filter-rating-min').value,rt=$('#filter-rating-max').value,rm=$('#filter-runtime-min').value,rx=$('#filter-runtime-max').value;return (!yf||uiValidReleaseYear(yf))&&(!yt||uiValidReleaseYear(yt))&&(!rf||uiValidImdbRating(rf))&&(!rt||uiValidImdbRating(rt))&&(!rm||(Number.isInteger(Number(rm))&&Number(rm)>=1&&Number(rm)<=600))&&(!rx||(Number.isInteger(Number(rx))&&Number(rx)>=1&&Number(rx)<=600))&&(!yf||!yt||Number(yf)<=Number(yt))&&(!rf||!rt||Number(rf)<=Number(rt))&&(!rm||!rx||Number(rm)<=Number(rx))}
$('#film-form').onsubmit=async e=>{e.preventDefault();yearField.setCustomValidity(uiValidReleaseYear(yearField.value)?"":"سال باید چهار رقم و بین ۱۸۹۵ تا سال جاری باشد.");ratingField.setCustomValidity(uiValidImdbRating(ratingField.value)?"":"امتیاز باید بین ۱٫۰ تا ۱۰٫۰ و یک رقم اعشار باشد.");if(!e.target.reportValidity())return;const f=Object.fromEntries(new FormData(e.target));f.release_year=Number(f.release_year);f.imdb_rating=Number(f.imdb_rating);f.genres=tagValues.genres;f.primary_genre=f.genres[0];f.actors=tagValues.actors;f.awards=filmAwardsCache;f.is_animation=false;const url=editingId?'/api/films/'+editingId:'/api/films';$('#film-save').disabled=true;$('#film-status').textContent='در حال ذخیره...';try{const r=await fetch(url,{method:editingId?'PUT':'POST',headers:{'content-type':'application/json'},body:JSON.stringify(f)}),d=await r.json();if(!r.ok)throw new Error(d.error||'ذخیره انجام نشد');const savedId=editingId||d.id;editingId=savedId;$('#manage-film-links').disabled=false;$('#manage-film-awards').disabled=false;for(const file of pendingImages){const fd=new FormData();fd.append('file',file);const ir=await fetch('/api/films/'+savedId+'/images',{method:'POST',body:fd});const idata=await ir.json();if(!ir.ok)throw new Error(idata.error||'بارگذاری تصویر انجام نشد')}filmModal.close();await loadAdmin();await loadPublic()}catch(err){$('#film-status').textContent=err.message}finally{$('#film-save').disabled=false}};
async function loadStats(){const r=await fetch('/api/films?admin=1&page=1&pageSize=1');if(!r.ok)return;const d=await r.json();$('#stat-total').textContent=fa(d.total);$('#stat-rating').textContent=d.averageRating??'—';$('#stat-year').textContent=d.latestYear??'—'}
async function start(){const authError=new URLSearchParams(location.search).get('auth'),allowed=await refreshMe(),state=new URLSearchParams(location.search),adminView=allowed&&state.get('view')==='admin';setView(adminView);if(adminView){await loadAdmin();if(state.get('tab')==='overview'){document.querySelector('[data-tab="overview"]').click()}}else{await loadPublic()}if(authError){$('#login-error').textContent='ورود با GitHub ناموفق بود؛ دوباره تلاش کنید.';login.showModal();history.replaceState({},'',location.pathname)}}
start();
</script></body></html>`;
const cors = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:cors});
const norm = s => String(s||"").trim().toLowerCase();
async function resolveNamedId(db,table,value){
  const allowed={genres:"genres",actors:"actors",directors:"directors",awards:"awards"};
  const target=allowed[table];if(!target)throw new Error("invalid_entity_table");
  const name=String(value||"").trim();if(!name)return null;
  let row=await db.prepare("SELECT id FROM "+target+" WHERE lower(trim(name))=lower(trim(?)) ORDER BY id LIMIT 1").bind(name).first();
  if(row)return row.id;
  await db.prepare("INSERT OR IGNORE INTO "+target+"(name) VALUES(?)").bind(name).run();
  row=await db.prepare("SELECT id FROM "+target+" WHERE lower(trim(name))=lower(trim(?)) ORDER BY id LIMIT 1").bind(name).first();
  if(!row)throw new Error("entity_insert_failed");
  return row.id;
}
function normalizeLinks(items){
  if(items===undefined)return [];
  if(!Array.isArray(items))return null;
  const result=[];
  for(const item of items){
    const title=String(item?.title||"").trim(),quality=String(item?.quality||"").trim(),url=String(item?.url||"").trim(),audio_type=String(item?.audio_type||"");
    if(!title&&!quality&&!url)continue;
    if(!title||!quality||!url||title.length>120||quality.length>40||url.length>2048||!validText(title,120,true)||!validText(quality,40,true)||!["original","dubbed"].includes(audio_type))return null;
    try{const parsed=new URL(url);if(!["http:","https:"].includes(parsed.protocol)||!parsed.hostname||parsed.username||parsed.password) return null;}catch{return null;}
    result.push({title,quality,url,audio_type});
  }
  return result;
}
async function replaceFilmLinks(db,filmId,links){
  await db.prepare("DELETE FROM film_links WHERE film_id=?").bind(filmId).run();
  for(let i=0;i<links.length;i++){const x=links[i];await db.prepare("INSERT INTO film_links(film_id,title,quality,url,audio_type,sort_order) VALUES(?,?,?,?,?,?)").bind(filmId,x.title,x.quality,x.url,x.audio_type,i).run();}
}
function normalizeAwards(items){
  if(items===undefined)return [];
  if(!Array.isArray(items))return null;
  const seen=new Set(),out=[];
  for(const item of items){
    const name=String(item?.name||"").trim(),year=Number(item?.year),category=String(item?.category||"").trim();
    if(!name&&!item?.year&&!category)continue;
    if(!name||name.length>120||category.length>160||!validText(name,120,true)||!validText(category,160)||!validYearValue(item.year,1800))return null;
    const key=[name.toLocaleLowerCase(),year,category.toLocaleLowerCase()].join("|");
    if(seen.has(key))continue;
    seen.add(key);out.push({name:name.slice(0,120),year,category:category.slice(0,160)});
  }
  return out;
}
async function resolveAwardCategory(db,awardId,name){
  let row=await db.prepare("SELECT id FROM award_categories WHERE award_id=? AND lower(trim(name))=lower(trim(?)) ORDER BY id LIMIT 1").bind(awardId,name).first();
  if(row)return row.id;
  await db.prepare("INSERT OR IGNORE INTO award_categories(award_id,name) VALUES(?,?)").bind(awardId,name).run();
  row=await db.prepare("SELECT id FROM award_categories WHERE award_id=? AND lower(trim(name))=lower(trim(?)) ORDER BY id LIMIT 1").bind(awardId,name).first();
  if(!row)throw new Error("award_category_insert_failed");
  return row.id;
}
async function replaceFilmAwards(db,filmId,items){
  await db.prepare("DELETE FROM film_awards WHERE film_id=?").bind(filmId).run();
  for(const item of items){
    const awardId=await resolveNamedId(db,"awards",item.name);
    const categoryId=await resolveAwardCategory(db,awardId,item.category);
    await db.prepare("INSERT OR IGNORE INTO film_awards(film_id,award_category_id,award_year) VALUES(?,?,?)").bind(filmId,categoryId,item.year).run();
  }
}
function validImdbRating(value){const raw=String(value??"").trim(),n=Number(raw);return /^(?:[1-9](?:\.[0-9])?|10(?:\.0)?)$/.test(raw)&&Number.isFinite(n)&&n>=1&&n<=10&&Math.abs(n*10-Math.round(n*10))<0.000001;}
function validReleaseYear(value){const raw=String(value??"").trim(),year=Number(raw);return /^\d{4}$/.test(raw)&&year>=1895&&year<=new Date().getUTCFullYear();}
function validText(value,max,required=false){return typeof value==="string"&&value.length<=max&&(!required||!!value.trim())&&!/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value);}
function validYearValue(value,min=1800){const raw=String(value??"").trim(),year=Number(raw);return /^\d{4}$/.test(raw)&&year>=min&&year<=new Date().getUTCFullYear();}
function validateFilmFields(b){if(!validText(b.title_fa,200,true)||!validText(b.title_original,200,true))return "عنوان فارسی و اصلی الزامی و حداکثر ۲۰۰ کاراکتر هستند.";if(!validReleaseYear(b.release_year))return "سال انتشار باید دقیقاً چهار رقم، از ۱۸۹۵ تا سال جاری باشد.";if(!validImdbRating(b.imdb_rating))return "امتیاز IMDb باید از ۱٫۰ تا ۱۰٫۰ و دقیقاً با یک رقم اعشار باشد.";if(b.director!=null&&!validText(b.director,160))return "نام کارگردان حداکثر ۱۶۰ کاراکتر است.";if(b.country!=null&&!validText(b.country,100))return "نام کشور حداکثر ۱۰۰ کاراکتر است.";if(b.synopsis!=null&&!validText(b.synopsis,5000))return "خلاصه داستان حداکثر ۵۰۰۰ کاراکتر است.";if(b.imdb_url!=null&&!validText(b.imdb_url,300))return "نشانی IMDb نامعتبر یا بیش از حد طولانی است.";if(b.dubbed_fa!=null&&!["yes","no","unknown"].includes(b.dubbed_fa))return "وضعیت دوبله نامعتبر است.";if(b.runtime_minutes!=null&&(!Number.isInteger(b.runtime_minutes)||b.runtime_minutes<1||b.runtime_minutes>600))return "مدت زمان فیلم باید عدد صحیح بین ۱ تا ۶۰۰ دقیقه باشد.";if(b.is_animation!==undefined&&b.is_animation!==false)return "ثبت فیلم انیمیشنی مجاز نیست.";return null;}
function uniqueNames(values){const seen=new Set(),out=[];for(const value of Array.isArray(values)?values:[]){const name=String(value||"").trim(),key=name.toLocaleLowerCase();if(name&&!seen.has(key)){seen.add(key);out.push(name)}}return out;}
async function hash(value) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
async function currentUser(request, env) {
  const token = cookieValue(request,"ml_session");
  if (!token) return null;
  const tokenHash = await hash(token);
  const row = await env.DB.prepare("SELECT u.id,u.auth_provider,u.provider_user_id,u.email,u.display_name FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.expires_at>?").bind(tokenHash,Math.floor(Date.now()/1000)).first();
  if (!row) return null;
  const roles=await env.DB.prepare("SELECT r.name FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=? ORDER BY r.name").bind(row.id).all();
  const permissions=await env.DB.prepare("SELECT DISTINCT p.name FROM user_roles ur JOIN role_permissions rp ON rp.role_id=ur.role_id JOIN permissions p ON p.id=rp.permission_id WHERE ur.user_id=? ORDER BY p.name").bind(row.id).all();
  return {...row,roles:roles.results.map(x=>x.name),permissions:permissions.results.map(x=>x.name)};
}
async function authenticatedUser(request,env) {
  const auth=request.headers.get("Authorization")||"";
  if(!auth) return currentUser(request,env);
  const match=auth.match(/^Bearer\s+(mlv1_[A-Za-z0-9_-]+)$/i);
  if(!match) return null;
  const tokenHash=await hash(match[1]), now=Math.floor(Date.now()/1000);
  const token=await env.DB.prepare("SELECT user_id FROM api_tokens WHERE token_hash=? AND revoked_at IS NULL AND expires_at>?").bind(tokenHash,now).first();
  if(!token) return null;
  await env.DB.prepare("UPDATE api_tokens SET last_used_at=? WHERE token_hash=?").bind(now,tokenHash).run();
  const row=await env.DB.prepare("SELECT id,auth_provider,provider_user_id,email,display_name FROM users WHERE id=?").bind(token.user_id).first();
  if(!row) return null;
  const roles=await env.DB.prepare("SELECT r.name FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=? ORDER BY r.name").bind(row.id).all();
  const permissions=await env.DB.prepare("SELECT DISTINCT p.name FROM user_roles ur JOIN role_permissions rp ON rp.role_id=ur.role_id JOIN permissions p ON p.id=rp.permission_id WHERE ur.user_id=? ORDER BY p.name").bind(row.id).all();
  return {...row,roles:roles.results.map(x=>x.name),permissions:permissions.results.map(x=>x.name)};
}
const can=(user,permission)=>!!user && user.permissions.includes(permission);
function cookieValue(request, name) {
  return (request.headers.get("Cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith(name+"="))?.slice(name.length+1) || "";
}
function randomToken() {
  const bytes=crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
}
function authFailure(message, status=400, extraHeaders={}) {
  return new Response(message, {status, headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store",...extraHeaders}});
}
async function checkLoginRateLimit(request, env) {
  const now=Math.floor(Date.now()/1000);
  const ip=request.headers.get("CF-Connecting-IP")||"unknown";
  const dailyKey=await hash(ip+":"+Math.floor(now/86400));
  await env.DB.prepare(
    "INSERT INTO auth_rate_limits(key_hash,window_started_at,attempts,blocked_until,updated_at) VALUES(?,?,1,0,?) " +
    "ON CONFLICT(key_hash) DO UPDATE SET " +
    "attempts=CASE WHEN auth_rate_limits.window_started_at<=excluded.window_started_at-900 THEN 1 ELSE MIN(auth_rate_limits.attempts+1,11) END, " +
    "window_started_at=CASE WHEN auth_rate_limits.window_started_at<=excluded.window_started_at-900 THEN excluded.window_started_at ELSE auth_rate_limits.window_started_at END, " +
    "blocked_until=CASE WHEN auth_rate_limits.window_started_at<=excluded.window_started_at-900 THEN 0 WHEN auth_rate_limits.attempts>=10 THEN auth_rate_limits.window_started_at+900 ELSE auth_rate_limits.blocked_until END, " +
    "updated_at=excluded.updated_at"
  ).bind(dailyKey,now,now).run();
  const row=await env.DB.prepare("SELECT blocked_until FROM auth_rate_limits WHERE key_hash=?").bind(dailyKey).first();
  const retryAfter=Math.max(0,Number(row?.blocked_until||0)-now);
  return {allowed:retryAfter===0,retryAfter};
}
async function githubAuth(request, env, url) {
  const redirectUri=env.GITHUB_REDIRECT_URI;
  if(!redirectUri) return authFailure("نشانی بازگشت OAuth تنظیم نشده است.",503);
  const appOrigin=new URL(redirectUri).origin;
  const clearState="gh_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/auth/github; Max-Age=0";
  if(url.pathname==="/auth/github" && request.method==="GET") {
    if(!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return authFailure("تنظیمات ورود GitHub کامل نیست.",503);
    const rate=await checkLoginRateLimit(request,env);
    if(!rate.allowed) return authFailure("تعداد درخواست‌های ورود بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.",429,{"retry-after":String(rate.retryAfter)});
    const state=randomToken();
    const authorize=new URL("https://github.com/login/oauth/authorize");
    authorize.searchParams.set("client_id",env.GITHUB_CLIENT_ID);
    authorize.searchParams.set("redirect_uri",redirectUri);
    authorize.searchParams.set("scope","read:user user:email");
    authorize.searchParams.set("state",state);
    return new Response(null,{status:302,headers:{
      "location":authorize.toString(),
      "cache-control":"no-store",
      "set-cookie":"gh_oauth_state="+state+"; HttpOnly; Secure; SameSite=Lax; Path=/auth/github; Max-Age=600"
    }});
  }
  if(url.pathname==="/auth/github/callback" && request.method==="GET") {
    const expected=cookieValue(request,"gh_oauth_state");
    const received=url.searchParams.get("state")||"";
    if(!expected || !received || expected!==received) return new Response("درخواست ورود معتبر نیست. دوباره تلاش کنید.",{status:400,headers:{"content-type":"text/plain; charset=utf-8","set-cookie":clearState,"cache-control":"no-store"}});
    if(url.searchParams.has("error") || !url.searchParams.get("code")) return new Response("ورود GitHub لغو شد یا مجوز داده نشد.",{status:401,headers:{"content-type":"text/plain; charset=utf-8","set-cookie":clearState,"cache-control":"no-store"}});
    if(!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return new Response("تنظیمات OAuth کامل نیست.",{status:503,headers:{"content-type":"text/plain; charset=utf-8","set-cookie":clearState,"cache-control":"no-store"}});
    try {
      const tokenResponse=await fetch("https://github.com/login/oauth/access_token",{
        method:"POST",
        headers:{"accept":"application/json","content-type":"application/json"},
        body:JSON.stringify({client_id:env.GITHUB_CLIENT_ID,client_secret:env.GITHUB_CLIENT_SECRET,code:url.searchParams.get("code"),redirect_uri:redirectUri})
      });
      const tokenData=await tokenResponse.json();
      if(!tokenResponse.ok || !tokenData.access_token) throw new Error("token_exchange_failed");
      const ghHeaders={"authorization":"Bearer "+tokenData.access_token,"accept":"application/vnd.github+json","x-github-api-version":"2022-11-28","user-agent":"movie-library"};
      const [userResponse,emailResponse]=await Promise.all([
        fetch("https://api.github.com/user",{headers:ghHeaders}),
        fetch("https://api.github.com/user/emails",{headers:ghHeaders})
      ]);
      if(!userResponse.ok || !emailResponse.ok) throw new Error("github_profile_failed");
      const [githubUser,emails]=await Promise.all([userResponse.json(),emailResponse.json()]);
      const primaryEmail=Array.isArray(emails)?emails.find(e=>e.verified===true && e.primary===true):null;
      if(!primaryEmail) throw new Error("verified_primary_email_missing");
      const email=norm(primaryEmail.email);
      const displayName=String(githubUser.name||githubUser.login||"").slice(0,160);
      let account=await env.DB.prepare("SELECT id FROM users WHERE auth_provider='github' AND provider_user_id=?").bind(String(githubUser.id)).first();
      if(account) {
        await env.DB.prepare("UPDATE users SET email=?,display_name=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(email,displayName,account.id).run();
      } else {
        const created=await env.DB.prepare("INSERT INTO users(auth_provider,provider_user_id,email,display_name) VALUES('github',?,?,?)").bind(String(githubUser.id),email,displayName).run();
        account={id:created.meta.last_row_id};
      }
      if(norm(env.OWNER_EMAIL) && email===norm(env.OWNER_EMAIL)) {
        const adminRole=await env.DB.prepare("SELECT id FROM roles WHERE name='Admin'").first();
        if(adminRole) await env.DB.prepare("INSERT OR IGNORE INTO user_roles(user_id,role_id) VALUES(?,?)").bind(account.id,adminRole.id).run();
      }
      const now=Math.floor(Date.now()/1000), sessionToken=randomToken()+randomToken();
      await env.DB.prepare("DELETE FROM sessions WHERE expires_at<=?").bind(now).run();
      await env.DB.prepare("DELETE FROM auth_rate_limits WHERE updated_at<?").bind(now-172800).run();
      await env.DB.prepare("INSERT INTO sessions(id,user_id,expires_at,created_at) VALUES(?,?,?,?)").bind(await hash(sessionToken),account.id,now+86400,now).run();
      await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("github_login:"+String(githubUser.id||"unknown")).run();
      const responseHeaders=new Headers({"location":appOrigin+"/","cache-control":"no-store"});
      responseHeaders.append("set-cookie",clearState);
      responseHeaders.append("set-cookie","ml_session="+sessionToken+"; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400");
      return new Response(null,{status:302,headers:responseHeaders});
    } catch(e) {
      return new Response("احراز هویت GitHub انجام نشد. کمی بعد دوباره تلاش کنید.",{status:502,headers:{"content-type":"text/plain; charset=utf-8","set-cookie":clearState,"cache-control":"no-store"}});
    }
  }
  return null;
}
OPENAPI.paths["/api/v1/films"].get.parameters.find(x=>x.name==="q").description="جستجوی کلی در تمام اطلاعات فیلم، از جمله خلاصه داستان، جوایز و لینک‌ها";
OPENAPI.paths["/api/v1/films"].get.parameters.find(x=>x.name==="sort").schema.enum.push("title_desc");
OPENAPI.paths["/api/v1/films"].get.parameters.push(
 ...["titleFa","titleOriginal","director","actor","country","synopsis","award","link","imdbUrl"].map(name=>({name,in:"query",schema:{type:"string"}})),
 ...["yearFrom","yearTo","runtimeMin","runtimeMax"].map(name=>({name,in:"query",schema:{type:"integer"}})),
 ...["ratingMin","ratingMax"].map(name=>({name,in:"query",schema:{type:"number",minimum:1,maximum:10,multipleOf:0.1}}))
);
OPENAPI.components.schemas.Film.properties.synopsis={type:["string","null"],maxLength:5000};
OPENAPI.components.schemas.Film.properties.runtime_minutes={type:["integer","null"],minimum:1,maximum:600};
OPENAPI.components.schemas.FilmInput.properties.synopsis={type:"string",maxLength:5000};
OPENAPI.components.schemas.FilmInput.properties.awards={type:"array",items:{type:"object",required:["name","year"],properties:{name:{type:"string",maxLength:120},year:{type:"integer",minimum:1800,maximum:2100,description:"Must not be in the future."},category:{type:"string",maxLength:160}}}};
async function api(request, env, url) {
  const bearerHeader=request.headers.get("Authorization")||"";
  const usesBearer=/^Bearer\s+mlv1_[A-Za-z0-9_-]+$/i.test(bearerHeader);
  if (["POST","PUT","PATCH","DELETE"].includes(request.method) && !usesBearer && request.headers.get("Origin") !== new URL(request.url).origin) return json({error:"درخواست نامعتبر است."},403);
  if(request.method==="GET" && url.pathname==="/openapi.json") return json(OPENAPI);
  if(request.method==="GET" && url.pathname==="/api/v1/films") {
    const adminMode=url.searchParams.get("admin")==="1";
    if(adminMode && !can(await authenticatedUser(request,env),"films.create")) return json({error:"دسترسی مدیریتی لازم است."},403);
    const page=Math.max(1,Math.min(100000,Number(url.searchParams.get("page"))||1));
    const pageSize=Math.max(1,Math.min(100,Number(url.searchParams.get("pageSize"))||20));
    const q=(url.searchParams.get("q")||"").trim().slice(0,200);
    const year=Number(url.searchParams.get("year"))||null;
    const yearFromRaw=url.searchParams.get("yearFrom")||"",yearToRaw=url.searchParams.get("yearTo")||"",runtimeMinRaw=url.searchParams.get("runtimeMin")||"",runtimeMaxRaw=url.searchParams.get("runtimeMax")||"";
    const adv={titleFa:(url.searchParams.get("titleFa")||"").trim().slice(0,200),imdbUrl:(url.searchParams.get("imdbUrl")||"").trim().slice(0,300),runtimeMin:runtimeMinRaw===""?null:Number(runtimeMinRaw),runtimeMax:runtimeMaxRaw===""?null:Number(runtimeMaxRaw),titleOriginal:(url.searchParams.get("titleOriginal")||"").trim().slice(0,200),director:(url.searchParams.get("director")||"").trim().slice(0,160),actor:(url.searchParams.get("actor")||"").trim().slice(0,160),country:(url.searchParams.get("country")||"").trim().slice(0,100),synopsis:(url.searchParams.get("synopsis")||"").trim().slice(0,200),award:(url.searchParams.get("award")||"").trim().slice(0,160),link:(url.searchParams.get("link")||"").trim().slice(0,200),yearFrom:yearFromRaw===""?null:Number(yearFromRaw),yearTo:yearToRaw===""?null:Number(yearToRaw),ratingMin:url.searchParams.get("ratingMin")||"",ratingMax:url.searchParams.get("ratingMax")||""};
    if((yearFromRaw&&!validReleaseYear(yearFromRaw))||(yearToRaw&&!validReleaseYear(yearToRaw))||(adv.ratingMin&&!validImdbRating(adv.ratingMin))||(adv.ratingMax&&!validImdbRating(adv.ratingMax))||(runtimeMinRaw&&(!/^\d+$/.test(runtimeMinRaw)||!Number.isInteger(adv.runtimeMin)||adv.runtimeMin<1||adv.runtimeMin>600))||(runtimeMaxRaw&&(!/^\d+$/.test(runtimeMaxRaw)||!Number.isInteger(adv.runtimeMax)||adv.runtimeMax<1||adv.runtimeMax>600)))return json({error:"فیلتر سال، مدت یا امتیاز معتبر نیست."},400);
    if(adv.yearFrom&&adv.yearTo&&adv.yearFrom>adv.yearTo)return json({error:"سال شروع نمی‌تواند از سال پایان بزرگ‌تر باشد."},400);
    if(adv.ratingMin&&adv.ratingMax&&Number(adv.ratingMin)>Number(adv.ratingMax))return json({error:"حداقل امتیاز نمی‌تواند از حداکثر بیشتر باشد."},400);if(adv.runtimeMin&&adv.runtimeMax&&adv.runtimeMin>adv.runtimeMax)return json({error:"حداقل مدت نمی‌تواند از حداکثر بیشتر باشد."},400);
    const genre=(url.searchParams.get("genre")||"").trim().slice(0,80);
    const dubbed=url.searchParams.get("dubbed")||"";
    const sortMap={release_year_desc:"f.release_year DESC,f.id DESC",release_year_asc:"f.release_year ASC,f.id DESC",imdb_rating_desc:"f.imdb_rating DESC,f.release_year DESC",imdb_rating_asc:"f.imdb_rating ASC,f.release_year DESC",title_asc:"f.title_original COLLATE NOCASE ASC",title_desc:"f.title_original COLLATE NOCASE DESC"};
    const order=sortMap[url.searchParams.get("sort")]||sortMap.release_year_desc;
    const globalSearch=["f.title_fa","f.title_original","COALESCE(d.name,'')","COALESCE(f.country,'')","COALESCE(f.synopsis,'')","COALESCE(f.imdb_url,'')","CAST(f.release_year AS TEXT)","CAST(f.imdb_rating AS TEXT)","COALESCE(f.dubbed_fa,'')","CAST(COALESCE(f.runtime_minutes,'') AS TEXT)","EXISTS(SELECT 1 FROM film_actors fa JOIN actors a ON a.id=fa.actor_id WHERE fa.film_id=f.id AND a.name LIKE '%'||?||'%')","EXISTS(SELECT 1 FROM film_genres fg JOIN genres g ON g.id=fg.genre_id WHERE fg.film_id=f.id AND g.name LIKE '%'||?||'%')","EXISTS(SELECT 1 FROM film_links fl WHERE fl.film_id=f.id AND (fl.title LIKE '%'||?||'%' OR fl.quality LIKE '%'||?||'%' OR fl.url LIKE '%'||?||'%' OR fl.audio_type LIKE '%'||?||'%'))","EXISTS(SELECT 1 FROM film_awards fa JOIN award_categories ac ON ac.id=fa.award_category_id JOIN awards aw ON aw.id=ac.award_id WHERE fa.film_id=f.id AND (aw.name LIKE '%'||?||'%' OR ac.name LIKE '%'||?||'%' OR CAST(fa.award_year AS TEXT) LIKE '%'||?||'%'))","EXISTS(SELECT 1 FROM film_images fi WHERE fi.film_id=f.id AND COALESCE(fi.alt_text,'') LIKE '%'||?||'%')"];
    const where=["(?='' OR ("+globalSearch.map(x=>x.startsWith('EXISTS')?x:"("+x+" LIKE '%'||?||'%')").join(" OR ")+"))","(? IS NULL OR f.release_year=?)","(?='' OR EXISTS(SELECT 1 FROM film_genres fg JOIN genres g ON g.id=fg.genre_id WHERE fg.film_id=f.id AND g.name=?))","(?='' OR f.dubbed_fa=?)","(?='' OR f.title_fa LIKE '%'||?||'%')","(?='' OR f.title_original LIKE '%'||?||'%')","(?='' OR COALESCE(d.name,'') LIKE '%'||?||'%')","(?='' OR EXISTS(SELECT 1 FROM film_actors fa JOIN actors a ON a.id=fa.actor_id WHERE fa.film_id=f.id AND a.name LIKE '%'||?||'%'))","(?='' OR COALESCE(f.country,'') LIKE '%'||?||'%')","(?='' OR COALESCE(f.synopsis,'') LIKE '%'||?||'%')","(?='' OR EXISTS(SELECT 1 FROM film_awards fa JOIN award_categories ac ON ac.id=fa.award_category_id JOIN awards aw ON aw.id=ac.award_id WHERE fa.film_id=f.id AND (aw.name LIKE '%'||?||'%' OR ac.name LIKE '%'||?||'%')))","(?='' OR EXISTS(SELECT 1 FROM film_links fl WHERE fl.film_id=f.id AND (fl.title LIKE '%'||?||'%' OR fl.quality LIKE '%'||?||'%' OR fl.url LIKE '%'||?||'%' OR fl.audio_type LIKE '%'||?||'%')))","(?='' OR COALESCE(f.imdb_url,'') LIKE '%'||?||'%')","(? IS NULL OR f.runtime_minutes>=?)","(? IS NULL OR f.runtime_minutes<=?)","(? IS NULL OR f.release_year>=?)","(? IS NULL OR f.release_year<=?)","(?='' OR f.imdb_rating>=?)","(?='' OR f.imdb_rating<=?)"].join(" AND ");
    const globalArgs=[q,...Array(10).fill(q),q,q,...Array(4).fill(q),...Array(3).fill(q),q];
    const args=[...globalArgs,year,year,genre,genre,dubbed,dubbed,adv.titleFa,adv.titleFa,adv.titleOriginal,adv.titleOriginal,adv.director,adv.director,adv.actor,adv.actor,adv.country,adv.country,adv.synopsis,adv.synopsis,adv.award,adv.award,adv.award,adv.link,adv.link,adv.link,adv.link,adv.link,adv.imdbUrl,adv.imdbUrl,adv.runtimeMin,adv.runtimeMin,adv.runtimeMax,adv.runtimeMax,adv.yearFrom,adv.yearFrom,adv.yearTo,adv.yearTo,adv.ratingMin,adv.ratingMin,adv.ratingMax,adv.ratingMax];
    const count=await env.DB.prepare("SELECT COUNT(*) AS total FROM films f LEFT JOIN directors d ON d.id=f.director_id WHERE "+where).bind(...args).first();
    const {results=[]}=await env.DB.prepare("SELECT f.*,d.name AS director FROM films f LEFT JOIN directors d ON d.id=f.director_id WHERE "+where+" ORDER BY "+order+" LIMIT ? OFFSET ?").bind(...args,pageSize,(page-1)*pageSize).all();
    const items=[];
    for(const f of results){
      const g=await env.DB.prepare("SELECT g.name FROM genres g JOIN film_genres fg ON fg.genre_id=g.id WHERE fg.film_id=? ORDER BY fg.is_primary DESC,g.name").bind(f.id).all();
      const a=await env.DB.prepare("SELECT a.name FROM actors a JOIN film_actors fa ON fa.actor_id=a.id WHERE fa.film_id=? ORDER BY fa.position").bind(f.id).all();
      const image=await env.DB.prepare("SELECT '/media/'||object_key AS url FROM film_images WHERE film_id=? ORDER BY is_primary DESC,sort_order,id LIMIT 1").bind(f.id).first();
      items.push({...f,genres:g.results.map(x=>x.name),actors:a.results.map(x=>x.name),primary_image_url:image?.url||null});
    }
    const years=await env.DB.prepare("SELECT DISTINCT release_year FROM films ORDER BY release_year DESC").all();
    const genres=await env.DB.prepare("SELECT DISTINCT name FROM genres ORDER BY name").all();
    const total=Number(count?.total||0);
    return json({items,total,page,totalPages:Math.max(1,Math.ceil(total/pageSize)),pageSize,filters:{years:years.results.map(x=>x.release_year),genres:genres.results.map(x=>x.name)}});
  }
  if (request.method==="GET" && url.pathname==="/api/films") {
    const adminMode=url.searchParams.get("admin")==="1";
    if(adminMode && !can(await authenticatedUser(request,env),"films.create")) return json({error:"دسترسی مدیریتی لازم است."},403);
    if(adminMode) {
      const page=Math.max(1,Math.min(100000,Number(url.searchParams.get("page"))||1));
      const pageSize=Math.max(1,Math.min(100,Number(url.searchParams.get("pageSize"))||20));
      const q=(url.searchParams.get("q")||"").trim().slice(0,200);
      const year=Number(url.searchParams.get("year"))||null;
      const genre=(url.searchParams.get("genre")||"").trim().slice(0,80);
      const dubbed=url.searchParams.get("dubbed")||"";
      const sortMap={release_year_desc:"f.release_year DESC,f.id DESC",release_year_asc:"f.release_year ASC,f.id DESC",imdb_rating_desc:"f.imdb_rating DESC,f.release_year DESC",imdb_rating_asc:"f.imdb_rating ASC,f.release_year DESC",title_asc:"f.title_original COLLATE NOCASE ASC",title_desc:"f.title_original COLLATE NOCASE DESC"};
      const order=sortMap[url.searchParams.get("sort")]||sortMap.release_year_desc;
      const globalFields=["f.title_fa","f.title_original","COALESCE(d.name,'')","COALESCE(f.country,'')","COALESCE(f.synopsis,'')","COALESCE(f.imdb_url,'')","CAST(f.release_year AS TEXT)","CAST(f.imdb_rating AS TEXT)","COALESCE(f.dubbed_fa,'')","CAST(COALESCE(f.runtime_minutes,'') AS TEXT)","EXISTS(SELECT 1 FROM film_actors fa JOIN actors a ON a.id=fa.actor_id WHERE fa.film_id=f.id AND a.name LIKE '%'||?||'%')","EXISTS(SELECT 1 FROM film_genres fg JOIN genres g ON g.id=fg.genre_id WHERE fg.film_id=f.id AND g.name LIKE '%'||?||'%')","EXISTS(SELECT 1 FROM film_links fl WHERE fl.film_id=f.id AND (fl.title LIKE '%'||?||'%' OR fl.quality LIKE '%'||?||'%' OR fl.url LIKE '%'||?||'%' OR fl.audio_type LIKE '%'||?||'%'))","EXISTS(SELECT 1 FROM film_awards fa JOIN award_categories ac ON ac.id=fa.award_category_id JOIN awards aw ON aw.id=ac.award_id WHERE fa.film_id=f.id AND (aw.name LIKE '%'||?||'%' OR ac.name LIKE '%'||?||'%' OR CAST(fa.award_year AS TEXT) LIKE '%'||?||'%'))","EXISTS(SELECT 1 FROM film_images fi WHERE fi.film_id=f.id AND COALESCE(fi.alt_text,'') LIKE '%'||?||'%')"];
      const where=["(?='' OR ("+globalFields.map(x=>x.startsWith('EXISTS')?x:"("+x+" LIKE '%'||?||'%')").join(" OR ")+"))","(? IS NULL OR f.release_year=?)","(?='' OR EXISTS(SELECT 1 FROM film_genres fg JOIN genres g ON g.id=fg.genre_id WHERE fg.film_id=f.id AND g.name=?))","(?='' OR f.dubbed_fa=?)"].join(" AND ");
      const globalArgs=[q,...Array(10).fill(q),q,q,...Array(4).fill(q),...Array(3).fill(q),q];
      const args=[...globalArgs,year,year,genre,genre,dubbed,dubbed];
      const count=await env.DB.prepare("SELECT COUNT(*) AS total FROM films f LEFT JOIN directors d ON d.id=f.director_id WHERE "+where).bind(...args).first();
      const {results=[]}=await env.DB.prepare("SELECT f.*,d.name AS director FROM films f LEFT JOIN directors d ON d.id=f.director_id WHERE "+where+" ORDER BY "+order+" LIMIT ? OFFSET ?").bind(...args,pageSize,(page-1)*pageSize).all();
      const items=[];
      for(const f of results){const g=await env.DB.prepare("SELECT g.name FROM genres g JOIN film_genres fg ON fg.genre_id=g.id WHERE fg.film_id=? ORDER BY fg.is_primary DESC,g.name").bind(f.id).all();const a=await env.DB.prepare("SELECT a.name FROM actors a JOIN film_actors fa ON fa.actor_id=a.id WHERE fa.film_id=? ORDER BY fa.position").bind(f.id).all();const image=await env.DB.prepare("SELECT '/media/'||object_key AS url FROM film_images WHERE film_id=? ORDER BY is_primary DESC,sort_order,id LIMIT 1").bind(f.id).first();
      items.push({...f,genres:g.results.map(x=>x.name),actors:a.results.map(x=>x.name),primary_image_url:image?.url||null});}
      const years=await env.DB.prepare("SELECT DISTINCT release_year FROM films ORDER BY release_year DESC").all();
      const genres=await env.DB.prepare("SELECT DISTINCT name FROM genres ORDER BY name").all();
      const stats=await env.DB.prepare("SELECT ROUND(AVG(imdb_rating),1) AS averageRating,MAX(release_year) AS latestYear FROM films").first();
      const total=Number(count?.total||0);
      return json({items,total,page,totalPages:Math.max(1,Math.ceil(total/pageSize)),pageSize,averageRating:stats?.averageRating,latestYear:stats?.latestYear,filters:{years:years.results.map(x=>x.release_year),genres:genres.results.map(x=>x.name)}});
    }
    const {results=[]}=await env.DB.prepare("SELECT f.*,d.name AS director FROM films f LEFT JOIN directors d ON d.id=f.director_id ORDER BY f.release_year DESC, f.imdb_rating DESC").all();
    const out=[];
    for (const f of results) {
      const g=await env.DB.prepare("SELECT g.name FROM genres g JOIN film_genres fg ON fg.genre_id=g.id WHERE fg.film_id=? ORDER BY fg.is_primary DESC,g.name").bind(f.id).all();
      const a=await env.DB.prepare("SELECT a.name FROM actors a JOIN film_actors fa ON fa.actor_id=a.id WHERE fa.film_id=? ORDER BY fa.position").bind(f.id).all();
      const image=await env.DB.prepare("SELECT '/media/'||object_key AS url FROM film_images WHERE film_id=? ORDER BY is_primary DESC,sort_order,id LIMIT 1").bind(f.id).first();
      const links=await env.DB.prepare("SELECT id,title,quality,url,audio_type FROM film_links WHERE film_id=? ORDER BY sort_order,id").bind(f.id).all();
      out.push({...f,genres:g.results.map(x=>x.name),actors:a.results.map(x=>x.name),links:links.results,primary_image_url:image?.url||null});
    }
    return json(out);
  }
  const filmById=url.pathname.match(/^\/api\/(?:v1\/)?films\/(\d+)$/);
  if(filmById && request.method==="GET"){
    const id=Number(filmById[1]), f=await env.DB.prepare("SELECT f.*,d.name AS director FROM films f LEFT JOIN directors d ON d.id=f.director_id WHERE f.id=?").bind(id).first();
    if(!f)return json({error:"فیلم پیدا نشد."},404);
    const g=await env.DB.prepare("SELECT g.name FROM genres g JOIN film_genres fg ON fg.genre_id=g.id WHERE fg.film_id=? ORDER BY fg.is_primary DESC,g.name").bind(id).all();
    const a=await env.DB.prepare("SELECT a.name FROM actors a JOIN film_actors fa ON fa.actor_id=a.id WHERE fa.film_id=? ORDER BY fa.position").bind(id).all();
    const links=await env.DB.prepare("SELECT id,title,quality,url,audio_type,sort_order FROM film_links WHERE film_id=? ORDER BY sort_order,id").bind(id).all();
    const images=await env.DB.prepare("SELECT id,object_key,mime_type,size_bytes,alt_text,is_primary,sort_order FROM film_images WHERE film_id=? ORDER BY is_primary DESC,sort_order,id").bind(id).all();
    const awards=await env.DB.prepare("SELECT aw.name,fa.award_year AS year,ac.name AS category FROM film_awards fa JOIN award_categories ac ON ac.id=fa.award_category_id JOIN awards aw ON aw.id=ac.award_id WHERE fa.film_id=? ORDER BY fa.award_year DESC,aw.name,ac.name").bind(id).all();
    return json({...f,genres:g.results.map(x=>x.name),actors:a.results.map(x=>x.name),links:links.results,awards:awards.results,images:images.results.map(x=>({...x,url:"/media/"+x.object_key}))});
  }
  if (url.pathname==="/api/logout" && request.method==="POST") {
    const token=cookieValue(request,"ml_session");
    if(token) await env.DB.prepare("DELETE FROM sessions WHERE id=?").bind(await hash(token)).run();
    return new Response("{}",{headers:{...cors,"set-cookie":"ml_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0"}});
  }
  const sessionUser=await currentUser(request,env);
  const user=await authenticatedUser(request,env);
  if(url.pathname==="/api/v1/suggestions" && request.method==="GET"){
    if(!can(user,"films.create")&&!can(user,"films.update"))return json({error:"دسترسی مدیریتی لازم است."},403);
    const type=url.searchParams.get("type"),q=(url.searchParams.get("q")||"").trim().slice(0,80),tables={genre:"genres",actor:"actors",director:"directors",award:"awards"},table=tables[type];
    if(!table)return json({error:"نوع پیشنهاد معتبر نیست."},400);
    const {results=[]}=await env.DB.prepare("SELECT name FROM "+table+" WHERE (?='' OR name LIKE '%'||?||'%') ORDER BY name COLLATE NOCASE LIMIT 15").bind(q,q).all();
    return json(results.map(x=>x.name));
  }
  const filmAwardsPath=url.pathname.match(/^\/api\/films\/(\d+)\/awards$/);
  if(filmAwardsPath && ["GET","PUT"].includes(request.method)){
    const filmId=Number(filmAwardsPath[1]);
    if(!can(user,"films.create")&&!can(user,"films.update"))return json({error:"دسترسی مدیریت فیلم لازم است."},403);
    const film=await env.DB.prepare("SELECT id FROM films WHERE id=?").bind(filmId).first();
    if(!film)return json({error:"فیلم پیدا نشد."},404);
    if(request.method==="GET"){
      const {results=[]}=await env.DB.prepare("SELECT aw.name,fa.award_year AS year,ac.name AS category FROM film_awards fa JOIN award_categories ac ON ac.id=fa.award_category_id JOIN awards aw ON aw.id=ac.award_id WHERE fa.film_id=? ORDER BY fa.award_year DESC,aw.name,ac.name").bind(filmId).all();
      return json(results);
    }
    const body=await request.json().catch(()=>null),awards=normalizeAwards(body?.awards);
    if(awards===null)return json({error:"نام و سال هر جایزه الزامی است."},400);
    try{await replaceFilmAwards(env.DB,filmId,awards);await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(filmId,"awards_updated:by:"+user.id).run();return json({ok:true,count:awards.length});}
    catch{return json({error:"ذخیره جوایز انجام نشد."},400);}
  }
  const filmLinksPath=url.pathname.match(/^\/api\/films\/(\d+)\/links$/);
  if(filmLinksPath && ["GET","PUT"].includes(request.method)){
    const filmId=Number(filmLinksPath[1]);
    if(!can(user,"films.create")&&!can(user,"films.update"))return json({error:"دسترسی مدیریت فیلم لازم است."},403);
    const film=await env.DB.prepare("SELECT id FROM films WHERE id=?").bind(filmId).first();
    if(!film)return json({error:"فیلم پیدا نشد."},404);
    if(request.method==="GET"){
      const {results=[]}=await env.DB.prepare("SELECT id,title,quality,url,audio_type,sort_order FROM film_links WHERE film_id=? ORDER BY sort_order,id").bind(filmId).all();
      return json(results);
    }
    const body=await request.json().catch(()=>null),links=normalizeLinks(body?.links);
    if(links===null)return json({error:"هر لینک باید عنوان، کیفیت، نشانی معتبر و نوع صوت داشته باشد."},400);
    try{await replaceFilmLinks(env.DB,filmId,links);await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(filmId,"links_updated:by:"+user.id).run();return json({ok:true,count:links.length});}
    catch{return json({error:"ذخیره لینک‌ها انجام نشد."},400);}
  }
  const imagePath=url.pathname.match(/^\/api\/films\/(\d+)\/images(?:\/(\d+))?(?:\/(primary))?$/);
  if(imagePath && ["POST","DELETE","PUT"].includes(request.method)){
    const filmId=Number(imagePath[1]),imageId=Number(imagePath[2]||0);
    if(request.method==="POST" ? (!can(user,"films.create")&&!can(user,"films.update")) : !can(user,"films.update"))return json({error:"مجوز ثبت یا ویرایش تصویر فیلم را ندارید."},403);
    const film=await env.DB.prepare("SELECT id FROM films WHERE id=?").bind(filmId).first();
    if(!film)return json({error:"فیلم پیدا نشد."},404);
    if(!env.IMAGES)return json({error:"فضای ذخیره‌سازی تصاویر هنوز فعال نشده است."},503);
    if(request.method==="POST" && !imageId){
      const form=await request.formData().catch(()=>null),file=form?.get("file");
      if(!file || typeof file.arrayBuffer!=="function")return json({error:"فایل تصویر ارسال نشده است."},400);
      if(file.size<1 || file.size>8388608)return json({error:"حجم تصویر باید حداکثر ۸ مگابایت باشد."},400);
      const bytes=new Uint8Array(await file.slice(0,16).arrayBuffer());
      let mime=null,ext=null;
      if(bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff){mime="image/jpeg";ext="jpg";}
      else if(bytes[0]===0x89&&bytes[1]===0x50&&bytes[2]===0x4e&&bytes[3]===0x47){mime="image/png";ext="png";}
      else if(String.fromCharCode(...bytes.slice(0,4))==="RIFF"&&String.fromCharCode(...bytes.slice(8,12))==="WEBP"){mime="image/webp";ext="webp";}
      if(!mime)return json({error:"فرمت تصویر باید JPG، PNG یا WebP باشد."},400);
      const objectKey="films/"+filmId+"/"+randomToken()+"."+ext;
      const current=await env.DB.prepare("SELECT COUNT(*) AS total FROM film_images WHERE film_id=?").bind(filmId).first();
      await env.IMAGES.put(objectKey,file.stream(),{httpMetadata:{contentType:mime,cacheControl:"public, max-age=31536000, immutable"}});
      const ins=await env.DB.prepare("INSERT INTO film_images(film_id,object_key,mime_type,size_bytes,alt_text,is_primary,sort_order) VALUES(?,?,?,?,?,?,?)").bind(filmId,objectKey,mime,file.size,String(form.get("alt_text")||"").slice(0,200),Number(current?.total||0)===0?1:0,Number(current?.total||0)).run();
      return json({id:ins.meta.last_row_id,url:"/media/"+objectKey,is_primary:Number(current?.total||0)===0},201);
    }
    const existingImage=await env.DB.prepare("SELECT id,object_key FROM film_images WHERE id=? AND film_id=?").bind(imageId,filmId).first();
    if(!existingImage)return json({error:"تصویر پیدا نشد."},404);
    if(request.method==="DELETE"){
      await env.IMAGES.delete(existingImage.object_key);
      await env.DB.prepare("DELETE FROM film_images WHERE id=?").bind(imageId).run();
      const primary=await env.DB.prepare("SELECT id FROM film_images WHERE film_id=? ORDER BY sort_order,id LIMIT 1").bind(filmId).first();
      if(primary)await env.DB.prepare("UPDATE film_images SET is_primary=1 WHERE id=?").bind(primary.id).run();
      return json({ok:true});
    }
    if(request.method==="PUT" && imagePath[3]==="primary"){
      await env.DB.prepare("UPDATE film_images SET is_primary=0 WHERE film_id=?").bind(filmId).run();
      await env.DB.prepare("UPDATE film_images SET is_primary=1 WHERE id=? AND film_id=?").bind(imageId,filmId).run();
      return json({ok:true});
    }
  }
  const tokenPath=url.pathname.match(/^\/api\/tokens(?:\/(\d+))?$/);
  if(tokenPath && ["GET","POST","DELETE"].includes(request.method)) {
    if(!sessionUser || !can(sessionUser,"users.roles.manage")) return json({error:"مدیریت توکن‌ها فقط با نشست مدیر مجاز است."},403);
    if(request.method==="GET") {
      const {results=[]}=await env.DB.prepare("SELECT id,name,token_prefix,created_at,expires_at,last_used_at,revoked_at FROM api_tokens WHERE user_id=? ORDER BY id DESC").bind(sessionUser.id).all();
      return json(results);
    }
    if(request.method==="POST") {
      const body=await request.json().catch(()=>null);
      const name=String(body?.name||"").trim().slice(0,80);
      const days=body?.expiresInDays===undefined?90:Number(body.expiresInDays);
      if(!name || !Number.isInteger(days) || days<1 || days>365) return json({error:"نام توکن و مدت اعتبار ۱ تا ۳۶۵ روز الزامی است."},400);
      const rawToken="mlv1_"+randomToken();
      const now=Math.floor(Date.now()/1000), expiresAt=now+days*86400;
      const result=await env.DB.prepare("INSERT INTO api_tokens(user_id,name,token_prefix,token_hash,created_at,expires_at) VALUES(?,?,?,?,?,?)").bind(sessionUser.id,name,rawToken.slice(0,14),await hash(rawToken),now,expiresAt).run();
      await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("api_token_created:"+result.meta.last_row_id+":by:"+sessionUser.id).run();
      return json({id:result.meta.last_row_id,name,token:rawToken,tokenPrefix:rawToken.slice(0,14),expiresAt,warning:"این توکن فقط همین یک‌بار نمایش داده می‌شود؛ آن را محرمانه نگه دارید."},201);
    }
    const tokenId=Number(tokenPath[1]);
    if(!tokenId) return json({error:"شناسه توکن معتبر نیست."},400);
    const existing=await env.DB.prepare("SELECT id FROM api_tokens WHERE id=? AND user_id=?").bind(tokenId,sessionUser.id).first();
    if(!existing) return json({error:"توکن پیدا نشد."},404);
    await env.DB.prepare("UPDATE api_tokens SET revoked_at=? WHERE id=? AND user_id=? AND revoked_at IS NULL").bind(Math.floor(Date.now()/1000),tokenId,sessionUser.id).run();
    await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("api_token_revoked:"+tokenId+":by:"+sessionUser.id).run();
    return json({ok:true});
  }
  if(url.pathname==="/api/me" && request.method==="GET") {
    return json(user?{authenticated:true,user:{id:user.id,email:user.email,display_name:user.display_name},roles:user.roles,permissions:user.permissions}:{authenticated:false,roles:[],permissions:[]});
  }
  if(url.pathname==="/api/users" && request.method==="GET") {
    if(!can(user,"users.read")) return json({error:"دسترسی کافی ندارید."},403);
    const {results=[]}=await env.DB.prepare("SELECT id,email,display_name FROM users ORDER BY id").all();
    const out=[];
    for(const item of results) {
      const assigned=await env.DB.prepare("SELECT r.name FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=? ORDER BY r.name").bind(item.id).all();
      out.push({...item,roles:assigned.results.map(x=>x.name)});
    }
    return json(out);
  }
  if(url.pathname==="/api/roles" && request.method==="GET") {
    if(!can(user,"users.roles.manage")) return json({error:"دسترسی کافی ندارید."},403);
    const {results=[]}=await env.DB.prepare("SELECT id,name,description FROM roles ORDER BY name").all();
    return json(results);
  }
  const roleAssignment=url.pathname.startsWith("/api/users/") && url.pathname.endsWith("/roles") ? url.pathname.slice("/api/users/".length,-"/roles".length) : null;
  if(roleAssignment && /^\d+$/.test(roleAssignment) && request.method==="PUT") {
    if(!can(user,"users.roles.manage")) return json({error:"دسترسی کافی ندارید."},403);
    const targetId=Number(roleAssignment);
    const body=await request.json().catch(()=>null);
    if(!Array.isArray(body?.roles)) return json({error:"فهرست نقش‌ها معتبر نیست."},400);
    const names=[...new Set(body.roles.map(x=>String(x)))];
    if(names.length!==body.roles.length || names.some(x=>!x.trim())) return json({error:"فهرست نقش‌ها معتبر نیست."},400);
    for(const name of names) if(!await env.DB.prepare("SELECT id FROM roles WHERE name=?").bind(name).first()) return json({error:"نقش تعریف نشده است: "+name},400);
    const target=await env.DB.prepare("SELECT id,email FROM users WHERE id=?").bind(targetId).first();
    if(!target) return json({error:"کاربر پیدا نشد."},404);
    if(norm(target.email)===norm(env.OWNER_EMAIL) && !names.includes("Admin")) return json({error:"نقش Admin مالک اصلی قابل حذف نیست."},400);
    await env.DB.prepare("DELETE FROM user_roles WHERE user_id=?").bind(targetId).run();
    for(const name of names) {
      const role=await env.DB.prepare("SELECT id FROM roles WHERE name=?").bind(name).first();
      if(!role) return json({error:"نقش تعریف نشده است: "+name},400);
      await env.DB.prepare("INSERT INTO user_roles(user_id,role_id) VALUES(?,?)").bind(targetId,role.id).run();
    }
    await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("roles_updated:user:"+targetId+":by:"+user.id).run();
    return json({ok:true});
  }
  if(url.pathname.startsWith("/api/") && !user) return json({error:"ابتدا با حساب کاربری وارد شوید."},401);
  if(url.pathname==="/api/permissions" && request.method==="GET") {
    if(!can(user,"users.roles.manage")) return json({error:"دسترسی کافی ندارید."},403);
    const {results=[]}=await env.DB.prepare("SELECT name,description FROM permissions ORDER BY name").all();
    return json(results);
  }
  if(url.pathname==="/api/roles" && request.method==="POST") {
    if(!can(user,"users.roles.manage")) return json({error:"دسترسی کافی ندارید."},403);
    const body=await request.json().catch(()=>null);
    const name=String(body?.name||"").trim();
    if(!/^[A-Za-z][A-Za-z0-9_-]{1,39}$/.test(name) || norm(name)==="admin") return json({error:"نام نقش معتبر نیست."},400);
    try {
      const result=await env.DB.prepare("INSERT INTO roles(name,description) VALUES(?,?)").bind(name,String(body?.description||"").slice(0,250)).run();
      await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("role_created:"+name+":by:"+user.id).run();
      return json({id:result.meta.last_row_id,name},201);
    } catch { return json({error:"این نقش از قبل وجود دارد یا قابل ثبت نیست."},409); }
  }
  const rolePermissionPath=url.pathname.startsWith("/api/roles/") && url.pathname.endsWith("/permissions") ? url.pathname.slice("/api/roles/".length,-"/permissions".length) : null;
  if(rolePermissionPath && /^\d+$/.test(rolePermissionPath) && request.method==="PUT") {
    if(!can(user,"users.roles.manage")) return json({error:"دسترسی کافی ندارید."},403);
    const roleId=Number(rolePermissionPath), body=await request.json().catch(()=>null);
    if(!Array.isArray(body?.permissions)) return json({error:"فهرست مجوزها معتبر نیست."},400);
    const names=[...new Set(body.permissions.map(x=>String(x)))];
    if(names.length!==body.permissions.length) return json({error:"فهرست مجوزها معتبر نیست."},400);
    const role=await env.DB.prepare("SELECT id,name FROM roles WHERE id=?").bind(roleId).first();
    if(!role) return json({error:"نقش پیدا نشد."},404);
    if(role.name==="Admin") return json({error:"مجوزهای نقش پایه Admin قابل تغییر نیست."},400);
    if(names.includes("users.roles.manage")) return json({error:"مجوز مدیریت نقش‌ها فقط برای نقش Admin قابل تخصیص است."},400);
    for(const name of names) if(!await env.DB.prepare("SELECT id FROM permissions WHERE name=?").bind(name).first()) return json({error:"مجوز تعریف نشده است: "+name},400);
    await env.DB.prepare("DELETE FROM role_permissions WHERE role_id=?").bind(roleId).run();
    for(const name of names) await env.DB.prepare("INSERT INTO role_permissions(role_id,permission_id) SELECT ?,id FROM permissions WHERE name=?").bind(roleId,name).run();
    await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("role_permissions_updated:"+role.name+":by:"+user.id).run();
    return json({ok:true});
  }
  if (request.method==="POST" && (url.pathname==="/api/films" || url.pathname==="/api/v1/films")) {
    if(!can(user,"films.create")) return json({error:"مجوز ثبت فیلم را ندارید."},403);
    const b=await request.json().catch(()=>null);
    if(!b) return json({error:"داده نامعتبر است."},400);
    if(!Array.isArray(b.genres)||!b.genres.every(x=>validText(x,80,true))||(b.actors!==undefined&&(!Array.isArray(b.actors)||!b.actors.every(x=>validText(x,120,true)))))return json({error:"ژانرها و بازیگران باید به‌صورت متن معتبر ارسال شوند."},400);
    const genres=uniqueNames(b.genres),actors=uniqueNames(b.actors),primary=String(b.primary_genre||genres[0]||"").trim(),links=normalizeLinks(b.links),awards=normalizeAwards(b.awards);
    const fieldError=validateFilmFields(b);if(fieldError)return json({error:fieldError},400);
    if(b.is_animation===true) return json({error:"ثبت فیلم انیمیشنی مجاز نیست."},400);
    if(!genres.length||norm(genres[0])!==norm(primary)) return json({error:"حداقل یک ژانر لازم است و ژانر اول باید ژانر اصلی باشد."},400);
    if(["romance","romantic","عاشقانه"].includes(norm(primary))) return json({error:"ژانر اصلی عاشقانه قابل قبول نیست."},400);
    if(links===null) return json({error:"هر لینک باید عنوان، کیفیت، نشانی معتبر و نوع صوت داشته باشد."},400);
    if(awards===null)return json({error:"اطلاعات جوایز معتبر نیست؛ نام و سال جایزه الزامی است."},400);
    if(b.imdb_url) { try { const u=new URL(b.imdb_url); if(u.protocol!=="https:"||u.hostname!=="www.imdb.com"||!/^\/title\/tt[0-9]+\/?$/.test(u.pathname)) throw new Error("invalid"); } catch { return json({error:"لینک IMDb معتبر نیست."},400); } }
    try {
      const director=String(b.director||"").trim(),directorId=director?await resolveNamedId(env.DB,"directors",director):null;
      const ins=await env.DB.prepare("INSERT INTO films(title_fa,title_original,release_year,imdb_rating,imdb_url,director_id,country,runtime_minutes,dubbed_fa,synopsis,is_animation) VALUES(?,?,?,?,?,?,?,?,?,?,0)").bind(b.title_fa.trim(),b.title_original.trim(),Number(b.release_year),Number(b.imdb_rating),b.imdb_url||null,directorId,b.country||null,b.runtime_minutes||null,["yes","no","unknown"].includes(b.dubbed_fa)?b.dubbed_fa:"unknown",b.synopsis||null).run();
      const id=ins.meta.last_row_id;
      for(let i=0;i<genres.length;i++){const entityId=await resolveNamedId(env.DB,"genres",genres[i]);await env.DB.prepare("INSERT INTO film_genres(film_id,genre_id,is_primary) VALUES(?,?,?)").bind(id,entityId,norm(genres[i])===norm(primary)?1:0).run();}
      for(let i=0;i<actors.length;i++){const entityId=await resolveNamedId(env.DB,"actors",actors[i]);await env.DB.prepare("INSERT INTO film_actors(film_id,actor_id,position) VALUES(?,?,?)").bind(id,entityId,i+1).run();}
      await replaceFilmLinks(env.DB,id,links);
      await replaceFilmAwards(env.DB,id,awards);
      await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(id,"create").run();
      return json({id},201);
    } catch(e) { return json({error:String(e).includes("UNIQUE")?"این فیلم قبلاً ثبت شده است.":"ثبت فیلم انجام نشد."},400); }
  }
  if(filmById && request.method==="PUT"){
    if(!can(user,"films.update"))return json({error:"مجوز ویرایش فیلم را ندارید."},403);
    const id=Number(filmById[1]),b=await request.json().catch(()=>null);
    if(!b)return json({error:"داده نامعتبر است."},400);
    if(!Array.isArray(b.genres)||!b.genres.every(x=>validText(x,80,true))||(b.actors!==undefined&&(!Array.isArray(b.actors)||!b.actors.every(x=>validText(x,120,true)))))return json({error:"ژانرها و بازیگران باید به‌صورت متن معتبر ارسال شوند."},400);
    const genres=uniqueNames(b.genres),actors=uniqueNames(b.actors),primary=String(b.primary_genre||genres[0]||"").trim(),links=b.links===undefined?undefined:normalizeLinks(b.links),awards=b.awards===undefined?undefined:normalizeAwards(b.awards);
    const fieldError=validateFilmFields(b);if(fieldError)return json({error:fieldError},400);
    if(!genres.length||norm(genres[0])!==norm(primary))return json({error:"حداقل یک ژانر لازم است و ژانر اول باید ژانر اصلی باشد."},400);
    if(["romance","romantic","عاشقانه"].includes(norm(primary)))return json({error:"ژانر اصلی عاشقانه قابل قبول نیست."},400);
    if(awards===null)return json({error:"اطلاعات جوایز معتبر نیست؛ نام و سال جایزه الزامی است."},400);if(links===null)return json({error:"هر لینک باید عنوان، کیفیت، نشانی معتبر و نوع صوت داشته باشد."},400);
    if(b.imdb_url){try{const u=new URL(b.imdb_url);if(u.protocol!=="https:"||u.hostname!=="www.imdb.com"||!/^\/title\/tt[0-9]+\/?$/.test(u.pathname))throw new Error("invalid")}catch{return json({error:"لینک IMDb معتبر نیست."},400)}}
    const existing=await env.DB.prepare("SELECT id FROM films WHERE id=?").bind(id).first();if(!existing)return json({error:"فیلم پیدا نشد."},404);
    try{
      const director=String(b.director||"").trim(),directorId=director?await resolveNamedId(env.DB,"directors",director):null;
      await env.DB.prepare("UPDATE films SET title_fa=?,title_original=?,release_year=?,imdb_rating=?,imdb_url=?,director_id=?,country=?,dubbed_fa=?,synopsis=? WHERE id=?").bind(b.title_fa.trim(),b.title_original.trim(),Number(b.release_year),Number(b.imdb_rating),b.imdb_url||null,directorId,b.country||null,["yes","no","unknown"].includes(b.dubbed_fa)?b.dubbed_fa:"unknown",b.synopsis||null,id).run();
      await env.DB.prepare("DELETE FROM film_genres WHERE film_id=?").bind(id).run();
      await env.DB.prepare("DELETE FROM film_actors WHERE film_id=?").bind(id).run();
      for(let i=0;i<genres.length;i++){const entityId=await resolveNamedId(env.DB,"genres",genres[i]);await env.DB.prepare("INSERT INTO film_genres(film_id,genre_id,is_primary) VALUES(?,?,?)").bind(id,entityId,norm(genres[i])===norm(primary)?1:0).run();}
      for(let i=0;i<actors.length;i++){const entityId=await resolveNamedId(env.DB,"actors",actors[i]);await env.DB.prepare("INSERT INTO film_actors(film_id,actor_id,position) VALUES(?,?,?)").bind(id,entityId,i+1).run();}
      if(links!==undefined)await replaceFilmLinks(env.DB,id,links);
      if(awards!==undefined)await replaceFilmAwards(env.DB,id,awards);
      await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(id,"update").run();return json({ok:true,id});
    }catch{return json({error:"ویرایش فیلم انجام نشد."},400)}
  }
  if(filmById && request.method==="DELETE"){
    if(!can(user,"films.delete"))return json({error:"مجوز حذف فیلم را ندارید."},403);
    const id=Number(filmById[1]),existing=await env.DB.prepare("SELECT id FROM films WHERE id=?").bind(id).first();if(!existing)return json({error:"فیلم پیدا نشد."},404);
    if(env.IMAGES){const imageKeys=await env.DB.prepare("SELECT object_key FROM film_images WHERE film_id=?").bind(id).all();for(const image of imageKeys.results)await env.IMAGES.delete(image.object_key);}
    await env.DB.batch([env.DB.prepare("DELETE FROM film_genres WHERE film_id=?").bind(id),env.DB.prepare("DELETE FROM film_actors WHERE film_id=?").bind(id),env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(?,?)").bind(id,"delete"),env.DB.prepare("DELETE FROM films WHERE id=?").bind(id)]);
    return json({ok:true});
  }
  return json({error:"مسیر پیدا نشد."},404);
}
export default { async fetch(request,env) {
  const url=new URL(request.url);
  if(request.method==="OPTIONS") return new Response(null,{status:204});
  if(url.pathname==="/auth/github" || url.pathname==="/auth/github/callback") { const authResponse=await githubAuth(request,env,url); if(authResponse) return authResponse; }
  if(url.pathname==="/openapi.json" && request.method==="GET") return json(OPENAPI);
  if(url.pathname.startsWith("/media/") && request.method==="GET"){
    if(!env.IMAGES)return new Response("Image storage unavailable",{status:503});
    let key;try{key=decodeURIComponent(url.pathname.slice("/media/".length));}catch{return new Response("Not found",{status:404});}
    if(!key || key.includes("..") || key.startsWith("/"))return new Response("Not found",{status:404});
    const object=await env.IMAGES.get(key);if(!object)return new Response("Not found",{status:404});
    const headers=new Headers();object.writeHttpMetadata(headers);headers.set("etag",object.httpEtag);headers.set("x-content-type-options","nosniff");headers.set("cache-control","public, max-age=31536000, immutable");
    return new Response(object.body,{headers});
  }
  if(url.pathname.startsWith("/api/")) return api(request,env,url);
  if(url.pathname==="/" && request.method==="GET") return new Response(HTML,{headers:{"content-type":"text/html; charset=utf-8","x-content-type-options":"nosniff","referrer-policy":"strict-origin-when-cross-origin","content-security-policy":"default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"}});
  return new Response("Not found",{status:404});
}};
