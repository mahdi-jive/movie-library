import { json } from "../lib/http.js";

const fail=(message,status=400)=>json({error:message},status);
const makeSlug=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,"0")).join("");

async function collectionDetails(db,collection){
  const rows=await db.prepare(`
    SELECT f.*,d.name AS director,cf.sort_order,cf.added_at
    FROM user_collection_films cf
    JOIN films f ON f.id=cf.film_id
    LEFT JOIN directors d ON d.id=f.director_id
    WHERE cf.collection_id=?
    ORDER BY cf.sort_order,cf.added_at,cf.film_id
    LIMIT 500
  `).bind(collection.id).all();
  const films=rows.results||[];
  if(films.length){
    const ids=films.map(x=>x.id),marks=ids.map(()=>"?").join(",");
    const [genres,actors,images]=await Promise.all([
      db.prepare("SELECT fg.film_id,g.name FROM film_genres fg JOIN genres g ON g.id=fg.genre_id WHERE fg.film_id IN ("+marks+") ORDER BY fg.is_primary DESC,g.name").bind(...ids).all(),
      db.prepare("SELECT fa.film_id,a.name FROM film_actors fa JOIN actors a ON a.id=fa.actor_id WHERE fa.film_id IN ("+marks+") ORDER BY fa.position").bind(...ids).all(),
      db.prepare("SELECT film_id,'/media/v2/'||object_key AS url FROM film_images WHERE film_id IN ("+marks+") ORDER BY is_primary DESC,sort_order,id").bind(...ids).all()
    ]);
    const group=(rows,key)=>{const map=new Map();for(const row of rows.results||[]){if(!map.has(row.film_id))map.set(row.film_id,[]);map.get(row.film_id).push(row[key]);}return map;};
    const gm=group(genres,"name"),am=group(actors,"name"),im=new Map();
    for(const row of images.results||[])if(!im.has(row.film_id))im.set(row.film_id,row.url);
    for(const film of films){film.genres=gm.get(film.id)||[];film.actors=am.get(film.id)||[];film.primary_image_url=im.get(film.id)||null;}
  }
  return {...collection,films};
}

export async function collectionRoutes(request,env,url,user){
  const db=env.DB;
  if(url.pathname==="/api/collections" && request.method==="GET"){
    if(!user)return fail("برای مشاهده مجموعه‌های شخصی وارد حساب کاربری شوید.",401);
    const rows=await db.prepare(`
      SELECT c.*,COUNT(cf.film_id) AS film_count
      FROM user_collections c LEFT JOIN user_collection_films cf ON cf.collection_id=c.id
      WHERE c.user_id=? GROUP BY c.id ORDER BY c.updated_at DESC,c.id DESC LIMIT 100
    `).bind(user.id).all();
    return json({items:rows.results||[]});
  }
  if(url.pathname==="/api/collections" && request.method==="POST"){
    if(!user)return fail("برای ساخت مجموعه وارد حساب کاربری شوید.",401);
    const body=await request.json().catch(()=>null);
    const title=String(body?.title||"").trim(),description=String(body?.description||"").trim();
    if(title.length<1||title.length>100||description.length>1000||![true,false,0,1,"0","1"].includes(body?.is_public??false))return fail("عنوان، توضیح یا وضعیت انتشار معتبر نیست.");
    const slug=makeSlug();
    const result=await db.prepare("INSERT INTO user_collections(user_id,title,description,is_public,slug) VALUES(?,?,?,?,?)").bind(user.id,title,description||null,body?.is_public===true||body?.is_public===1||body?.is_public==="1"?1:0,slug).run();
    const item=await db.prepare("SELECT * FROM user_collections WHERE id=? AND user_id=?").bind(result.meta.last_row_id,user.id).first();
    return json({collection:item},201);
  }
  const filmPath=url.pathname.match(/^\/api\/collections\/(\d+)\/films\/(\d+)$/);
  const match=url.pathname.match(/^\/api\/collections\/(\d+|[A-Za-z0-9_-]{12,32})(?:\/(films|reorder))?$/);
  const publicMatch=url.pathname.match(/^\/api\/public\/collections\/([A-Za-z0-9_-]{12,32})$/);
  if(publicMatch && request.method==="GET"){
    const collection=await db.prepare("SELECT id,title,description,is_public,slug,created_at,updated_at FROM user_collections WHERE slug=? AND is_public=1").bind(publicMatch[1]).first();
    if(!collection)return fail("مجموعه عمومی پیدا نشد.",404);
    return json({collection:await collectionDetails(db,collection)});
  }
  if(!match && !filmPath)return null;
  const key=match?match[1]:filmPath[1],action=match?(match[2]||""):"";
  const collection=await db.prepare("SELECT * FROM user_collections WHERE "+(/^\d+$/.test(key)?"id=?":"slug=?")).bind(/^\d+$/.test(key)?Number(key):key).first();
  if(!collection)return fail("مجموعه پیدا نشد.",404);
  if(!user || collection.user_id!==user.id){
    if(request.method==="GET" && !action && collection.is_public===1)return json({collection:await collectionDetails(db,collection)});
    return fail("مجموعه پیدا نشد.",404);
  }
  if(request.method==="GET" && !action)return json({collection:await collectionDetails(db,collection)});
  if(request.method==="PATCH" && !action){
    const body=await request.json().catch(()=>null);
    if(!body)return fail("اطلاعات مجموعه معتبر نیست.");
    const title=body.title===undefined?collection.title:String(body.title).trim();
    const description=body.description===undefined?collection.description:String(body.description).trim()||null;
    const isPublic=body.is_public===undefined?collection.is_public:(body.is_public===true||body.is_public===1||body.is_public==="1"?1:body.is_public===false||body.is_public===0||body.is_public==="0"?0:-1);
    if(title.length<1||title.length>100||(description&&description.length>1000)||isPublic<0)return fail("عنوان، توضیح یا وضعیت انتشار معتبر نیست.");
    await db.prepare("UPDATE user_collections SET title=?,description=?,is_public=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?").bind(title,description,isPublic,collection.id,user.id).run();
    return json({ok:true});
  }
  if(request.method==="DELETE" && !action && !filmPath){
    await db.prepare("DELETE FROM user_collections WHERE id=? AND user_id=?").bind(collection.id,user.id).run();
    return json({ok:true});
  }
  if(action==="films" && request.method==="POST"){
    const body=await request.json().catch(()=>null),filmId=Number(body?.film_id);
    if(!Number.isSafeInteger(filmId)||filmId<1)return fail("شناسه فیلم معتبر نیست.");
    if(!await db.prepare("SELECT id FROM films WHERE id=?").bind(filmId).first())return fail("فیلم پیدا نشد.",404);
    const count=await db.prepare("SELECT COUNT(*) AS total FROM user_collection_films WHERE collection_id=?").bind(collection.id).first();
    if(Number(count?.total||0)>=500)return fail("هر مجموعه حداکثر می‌تواند ۵۰۰ فیلم داشته باشد.",409);
    try{
      const inserted=await db.prepare("INSERT INTO user_collection_films(collection_id,film_id,sort_order) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM user_collection_films WHERE collection_id=?) < 500").bind(collection.id,filmId,Number(count?.total||0),collection.id,collection.id).run();
      if(!Number(inserted.meta?.changes||0))return fail("هر مجموعه حداکثر می‌تواند ۵۰۰ فیلم داشته باشد.",409);
    }catch(error){
      if(String(error).includes("UNIQUE"))return fail("این فیلم قبلاً به مجموعه اضافه شده است.",409);
      throw error;
    }
    await db.prepare("UPDATE user_collections SET updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(collection.id).run();
    return json({ok:true},201);
  }
  if(filmPath && request.method==="DELETE"){
    await db.prepare("DELETE FROM user_collection_films WHERE collection_id=? AND film_id=?").bind(collection.id,Number(filmPath[2])).run();
    await db.prepare("UPDATE user_collections SET updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(collection.id).run();
    return json({ok:true});
  }
  if(action==="reorder" && request.method==="PATCH"){
    const body=await request.json().catch(()=>null),ids=body?.film_ids;
    if(!Array.isArray(ids)||ids.length>500||ids.some(x=>!Number.isSafeInteger(Number(x))||Number(x)<1)||new Set(ids.map(Number)).size!==ids.length)return fail("ترتیب فیلم‌ها معتبر نیست.");
    const current=await db.prepare("SELECT film_id FROM user_collection_films WHERE collection_id=? ORDER BY sort_order,added_at").bind(collection.id).all();
    const expected=(current.results||[]).map(x=>Number(x.film_id)).sort((a,b)=>a-b),provided=ids.map(Number).sort((a,b)=>a-b);
    if(expected.length!==provided.length||expected.some((x,i)=>x!==provided[i]))return fail("فهرست فیلم‌ها تغییر کرده است؛ صفحه را تازه‌سازی کنید.",409);
    await db.batch(ids.map((id,index)=>db.prepare("UPDATE user_collection_films SET sort_order=? WHERE collection_id=? AND film_id=?").bind(index,collection.id,Number(id))));
    await db.prepare("UPDATE user_collections SET updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(collection.id).run();
    return json({ok:true});
  }
  return fail("عملیات مجموعه پشتیبانی نمی‌شود.",405);
}
