async function resolveNamedId(db,table,value){
  const allowed={genres:"genres",actors:"actors",directors:"directors",awards:"awards"};
  const target=allowed[table];if(!target)throw new Error("invalid_entity_table");
  const name=String(value||"").trim();if(!name)return null;
  let row=await db.prepare("SELECT id FROM "+target+" WHERE lower(trim(name))=lower(trim(?)) ORDER BY id LIMIT 1").bind(name).first();
  if(row)return row.id;
  if(table==="actors"||table==="directors"){
    row=await db.prepare("SELECT entity_id AS id FROM entity_aliases WHERE entity_type=? AND lower(trim(alias))=lower(trim(?)) ORDER BY entity_id LIMIT 1").bind(table,name).first();
    if(row)return row.id;
  }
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
function validImdbRating(value){const raw=String(value??"").trim(),n=Number(raw);return raw!==""&&Number.isFinite(n)&&n>=1&&n<=10;}
function validReleaseYear(value){const raw=String(value??"").trim(),year=Number(raw);return /^\d{4}$/.test(raw)&&year>=1895&&year<=2100;}
function validText(value,max,required=false){return typeof value==="string"&&value.length<=max&&(!required||!!value.trim())&&!/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value);}
function validYearValue(value,min=1800){const raw=String(value??"").trim(),year=Number(raw);return /^\d{4}$/.test(raw)&&year>=min&&year<=new Date().getUTCFullYear();}
function validateFilmFields(b){if(!validText(b.title_fa,200,true)||!validText(b.title_original,200,true))return "عنوان فارسی و اصلی الزامی و حداکثر ۲۰۰ کاراکتر هستند.";if(!validReleaseYear(b.release_year))return "سال انتشار باید عددی چهاررقمی بین ۱۸۹۵ تا ۲۱۰۰ باشد.";if(!validImdbRating(b.imdb_rating))return "امتیاز IMDb باید عددی بین ۱ تا ۱۰ باشد.";if(b.director!=null&&!validText(b.director,160))return "نام کارگردان حداکثر ۱۶۰ کاراکتر است.";if(b.country!=null&&!validText(b.country,100))return "نام کشور حداکثر ۱۰۰ کاراکتر است.";if(b.synopsis!=null&&!validText(b.synopsis,5000))return "خلاصه داستان حداکثر ۵۰۰۰ کاراکتر است.";if(b.imdb_url!=null&&!validText(b.imdb_url,300))return "نشانی IMDb نامعتبر یا بیش از حد طولانی است.";if(b.dubbed_fa!=null&&!["yes","no","unknown"].includes(b.dubbed_fa))return "وضعیت دوبله نامعتبر است.";if(b.runtime_minutes!=null&&(!Number.isInteger(b.runtime_minutes)||b.runtime_minutes<1||b.runtime_minutes>600))return "مدت زمان فیلم باید عدد صحیح بین ۱ تا ۶۰۰ دقیقه باشد.";return null;}
function uniqueNames(values){const seen=new Set(),out=[];for(const value of Array.isArray(values)?values:[]){const name=String(value||"").trim(),key=name.toLocaleLowerCase();if(name&&!seen.has(key)){seen.add(key);out.push(name)}}return out;}

export { resolveNamedId, normalizeLinks, replaceFilmLinks, normalizeAwards, resolveAwardCategory, replaceFilmAwards, validImdbRating, validReleaseYear, validText, validYearValue, validateFilmFields, uniqueNames };
