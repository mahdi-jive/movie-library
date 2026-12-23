import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { collectionRoutes } from "../src/services/collections.js";

class FakeD1 {
  constructor({ collections = [], films = [], memberships = [], countOverride = null } = {}) {
    this.collections = structuredClone(collections);
    this.films = structuredClone(films);
    this.memberships = structuredClone(memberships);
    this.countOverride = countOverride;
    this.nextCollectionId = Math.max(0, ...this.collections.map(x => x.id || 0)) + 1;
  }
  prepare(sql) {
    const db = this;
    let args = [];
    return {
      bind(...values) { args = values; return this; },
      async first() {
        if (sql.includes("FROM user_collections WHERE slug=? AND is_public=1")) {
          return db.collections.find(x => x.slug === args[0] && x.is_public === 1) || null;
        }
        if (sql.includes("FROM user_collections WHERE id=? AND user_id=?")) {
          return db.collections.find(x => x.id === Number(args[0]) && x.user_id === Number(args[1])) || null;
        }
        if (sql.includes("FROM user_collections WHERE id=?")) {
          return db.collections.find(x => x.id === Number(args[0])) || null;
        }
        if (sql.includes("FROM user_collections WHERE slug=?")) {
          return db.collections.find(x => x.slug === args[0]) || null;
        }
        if (sql.includes("FROM films WHERE id=?")) {
          return db.films.find(x => x.id === Number(args[0])) || null;
        }
        if (sql.includes("COUNT(*) AS total FROM user_collection_films")) {
          return { total: db.countOverride ?? db.memberships.filter(x => x.collection_id === Number(args[0])).length };
        }
        return null;
      },
      async all() {
        if (sql.includes("FROM user_collection_films WHERE collection_id=? ORDER BY sort_order")) {
          return { results: db.memberships.filter(x => x.collection_id === Number(args[0])).sort((a,b) => a.sort_order-b.sort_order).map(x => ({ film_id: x.film_id })) };
        }
        if (sql.includes("SELECT f.*,d.name AS director")) {
          const ids = db.memberships.filter(x => x.collection_id === Number(args[0])).sort((a,b) => a.sort_order-b.sort_order).map(x => x.film_id);
          return { results: ids.map(id => db.films.find(f => f.id === id)).filter(Boolean).map(f => ({ ...f })) };
        }
        if (sql.includes("SELECT c.*,COUNT(cf.film_id)")) {
          return { results: db.collections.filter(x => x.user_id === Number(args[0])).map(c => ({ ...c, film_count: db.memberships.filter(x => x.collection_id === c.id).length })) };
        }
        return { results: [] };
      },
      async run() {
        if (sql.startsWith("INSERT INTO user_collections")) {
          const [user_id,title,description,is_public,slug] = args;
          const item = { id: db.nextCollectionId++, user_id, title, description, is_public, slug };
          db.collections.push(item);
          return { meta: { last_row_id: item.id, changes: 1 } };
        }
        if (sql.startsWith("UPDATE user_collections SET title=")) {
          const [title,description,is_public,id,userId] = args;
          const item = db.collections.find(x => x.id === Number(id) && x.user_id === Number(userId));
          if (item) Object.assign(item,{title,description,is_public});
          return { meta: { changes: item ? 1 : 0 } };
        }
        if (sql.startsWith("DELETE FROM user_collections")) {
          const id=Number(args[0]),userId=Number(args[1]);
          db.collections=db.collections.filter(x => !(x.id===id && x.user_id===userId));
          db.memberships=db.memberships.filter(x => x.collection_id!==id);
          return { meta: { changes: 1 } };
        }
        if (sql.startsWith("INSERT INTO user_collection_films")) {
          const [collection_id,film_id,sort_order]=args;
          if(db.memberships.some(x=>x.collection_id===collection_id&&x.film_id===film_id)) throw new Error("UNIQUE constraint failed");
          if(db.memberships.filter(x=>x.collection_id===collection_id).length>=500)return {meta:{changes:0}};
          db.memberships.push({collection_id,film_id,sort_order});
          return { meta: { changes: 1 } };
        }
        if (sql.startsWith("DELETE FROM user_collection_films")) {
          const [collection_id,film_id]=args;
          db.memberships=db.memberships.filter(x=>!(x.collection_id===collection_id&&x.film_id===film_id));
          return { meta: { changes: 1 } };
        }
        if (sql.startsWith("UPDATE user_collection_films SET sort_order=")) {
          const [sort_order,collection_id,film_id]=args;
          const item=db.memberships.find(x=>x.collection_id===collection_id&&x.film_id===film_id);
          if(item)item.sort_order=sort_order;
          return { meta: { changes: item?1:0 } };
        }
        return { meta: { changes: 1 } };
      }
    };
  }
  async batch(statements) { return Promise.all(statements.map(x => x.run())); }
}

const owner={id:7}, other={id:8};
const seed=()=>new FakeD1({
  collections:[{id:12,user_id:7,title:"منتخب من",description:null,is_public:0,slug:"0123456789abcdef01234567"}],
  films:[{id:1,title_fa:"فیلم یک",title_original:"Film One",release_year:2020,imdb_rating:7.5},{id:2,title_fa:"فیلم دو",title_original:"Film Two",release_year:2021,imdb_rating:8}],
  memberships:[]
});
const call=(db,path,method="GET",user=owner,body)=> {
  const request=new Request("https://movie-library.test"+path,{method,headers:body===undefined?{}:{"content-type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});
  return collectionRoutes(request,{DB:db},new URL(request.url),user);
};

test("collection listing requires authentication and is owner-scoped",async()=>{
  const db=seed();
  assert.equal((await call(db,"/api/collections","GET",null)).status,401);
  db.collections.push({id:13,user_id:8,title:"Other",is_public:0,slug:"aaaaaaaaaaaaaaaaaaaaaaaa"});
  const response=await call(db,"/api/collections");
  assert.deepEqual((await response.json()).items.map(x=>x.id),[12]);
});

test("collection creation validates fields and persists a private collection by default",async()=>{
  const db=seed();
  assert.equal((await call(db,"/api/collections","POST",owner,{title:"  ",is_public:false})).status,400);
  assert.equal((await call(db,"/api/collections","POST",owner,{title:"x".repeat(101)})).status,400);
  assert.equal((await call(db,"/api/collections","POST",owner,{title:"valid",description:"x".repeat(1001)})).status,400);
  const response=await call(db,"/api/collections","POST",owner,{title:"  فیلم‌های منتخب  "});
  assert.equal(response.status,201);
  const item=(await response.json()).collection;
  assert.equal(item.title,"فیلم‌های منتخب");
  assert.equal(item.is_public,0);
  assert.equal(item.user_id,7);
  assert.equal(item.slug.length,24);
});

test("collection read and update are restricted to the owner",async()=>{
  const db=seed();
  assert.equal((await call(db,"/api/collections/12","GET",other)).status,404);
  assert.equal((await call(db,"/api/collections/12","PATCH",other,{title:"changed"})).status,404);
  const update=await call(db,"/api/collections/12","PATCH",owner,{title:"تغییر عنوان",is_public:true});
  assert.equal(update.status,200);
  assert.equal(db.collections[0].title,"تغییر عنوان");
  assert.equal(db.collections[0].is_public,1);
});

test("public endpoint exposes only published collections",async()=>{
  const db=seed();
  const slug=db.collections[0].slug;
  assert.equal((await call(db,"/api/public/collections/"+slug,"GET",null)).status,404);
  db.collections[0].is_public=1;
  const response=await call(db,"/api/public/collections/"+slug,"GET",null);
  assert.equal(response.status,200);
  assert.equal((await response.json()).collection.title,"منتخب من");
});

test("adding films validates IDs, existence, duplicates, and the 500-film cap",async()=>{
  const db=seed();
  assert.equal((await call(db,"/api/collections/12/films","POST",owner,{film_id:0})).status,400);
  assert.equal((await call(db,"/api/collections/12/films","POST",owner,{film_id:999})).status,404);
  assert.equal((await call(db,"/api/collections/12/films","POST",owner,{film_id:1})).status,201);
  assert.equal((await call(db,"/api/collections/12/films","POST",owner,{film_id:1})).status,409);
  db.memberships=Array.from({length:500},(_,i)=>({collection_id:12,film_id:i+1,sort_order:i}));
  assert.equal((await call(db,"/api/collections/12/films","POST",owner,{film_id:2})).status,409);
});

test("the 500-film limit is enforced by the insert even if a concurrent request changes the count",async()=>{
  const db=seed();
  db.memberships=Array.from({length:500},(_,i)=>({collection_id:12,film_id:i+1,sort_order:i}));
  db.countOverride=499;
  const response=await call(db,"/api/collections/12/films","POST",owner,{film_id:2});
  assert.equal(response.status,409);
  assert.equal(db.memberships.length,500);
});

test("reorder requires exactly the existing unique film IDs and persists order",async()=>{
  const db=seed();
  db.memberships=[{collection_id:12,film_id:1,sort_order:0},{collection_id:12,film_id:2,sort_order:1}];
  assert.equal((await call(db,"/api/collections/12/reorder","PATCH",owner,{film_ids:[1,1]})).status,400);
  assert.equal((await call(db,"/api/collections/12/reorder","PATCH",owner,{film_ids:[1]})).status,409);
  const response=await call(db,"/api/collections/12/reorder","PATCH",owner,{film_ids:[2,1]});
  assert.equal(response.status,200);
  assert.deepEqual(db.memberships.sort((a,b)=>a.sort_order-b.sort_order).map(x=>x.film_id),[2,1]);
});

test("film and collection deletion remove their memberships",async()=>{
  const db=seed();
  db.memberships=[{collection_id:12,film_id:1,sort_order:0}];
  assert.equal((await call(db,"/api/collections/12/films/1","DELETE",owner)).status,200);
  assert.equal(db.memberships.length,0);
  db.memberships=[{collection_id:12,film_id:1,sort_order:0}];
  assert.equal(db.collections.length,1,"deleting a film must not delete its parent collection");
  const deleteCollection=await call(db,"/api/collections/12","DELETE",owner);
  assert.equal(deleteCollection.status,200,await deleteCollection.text());
  assert.equal(db.collections.length,0);
  assert.equal(db.memberships.length,0);
});

test("anonymous users cannot distinguish private collection IDs from missing IDs",async()=>{
  const db=seed();
  assert.equal((await call(db,"/api/collections/12","GET",null)).status,404);
  assert.equal((await call(db,"/api/collections/999","GET",null)).status,404);
});

test("a shared collection deep link serves the app shell",async()=>{
  let assetUrl="";
  const assets={async fetch(request){assetUrl=new URL(request.url).pathname;return new Response("<!doctype html><html><body><main id=\"shared-collection-view\"></main></body></html>",{headers:{"content-type":"text/html; charset=utf-8"}})}};
  const request=new Request("https://movie-library.test/collections/0123456789abcdef01234567");
  const response=await worker.fetch(request,{ASSETS:assets});
  assert.equal(response.status,200);
  assert.equal(assetUrl,"/");
  assert.match(response.headers.get("content-type"),/text\/html/);
  assert.match(await response.text(),/shared-collection-view/);
});
