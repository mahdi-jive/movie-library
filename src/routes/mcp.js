import { json } from "../lib/http.js";
import { authenticatedUser, can, hash, randomToken } from "../services/auth.js";
import { tmdbRequest } from "../services/tmdb.js";
import { CONTENT_TOOL_DEFINITIONS, callContentTool } from "../services/mcp-content.js";

const PROTOCOL_VERSION = "2025-03-26";
const TOOL_DEFINITIONS = [
  ...CONTENT_TOOL_DEFINITIONS,
  { name:"search_tmdb_movies", description:"Search TMDB movies by title. Returns TMDB metadata; its score is not IMDb.", inputSchema:{type:"object",properties:{query:{type:"string",minLength:1,maxLength:200},language:{type:"string",default:"fa-IR"},year:{type:"integer",minimum:1870,maximum:2100},page:{type:"integer",minimum:1,maximum:500}},required:["query"],additionalProperties:false} },
  { name:"discover_tmdb_movies", description:"Discover movies using year, genres, vote score/count and sort filters.", inputSchema:{type:"object",properties:{year:{type:"integer",minimum:1870,maximum:2100},with_genres:{type:"string",maxLength:100},vote_average_gte:{type:"number",minimum:0,maximum:10},vote_count_gte:{type:"integer",minimum:0},sort_by:{type:"string",enum:["popularity.desc","vote_average.desc","primary_release_date.desc","revenue.desc"]},language:{type:"string",default:"fa-IR"},page:{type:"integer",minimum:1,maximum:500}},additionalProperties:false} },
  { name:"find_tmdb_movie_by_imdb_id", description:"Find a TMDB movie using its IMDb title ID (tt...).", inputSchema:{type:"object",properties:{imdb_id:{type:"string",pattern:"^tt[0-9]{5,12}$"},language:{type:"string",default:"fa-IR"}},required:["imdb_id"],additionalProperties:false} },
  { name:"get_tmdb_movie_genres", description:"Get the TMDB movie genre catalogue in the requested language.", inputSchema:{type:"object",properties:{language:{type:"string",default:"fa-IR"}},additionalProperties:false} },
  { name:"get_tmdb_movie", description:"Get TMDB movie details and external identifiers.", inputSchema:{type:"object",properties:{movie_id:{type:"integer",minimum:1},language:{type:"string",default:"fa-IR"}},required:["movie_id"],additionalProperties:false} },
  { name:"get_tmdb_movie_credits", description:"Get cast and crew for a TMDB movie.", inputSchema:{type:"object",properties:{movie_id:{type:"integer",minimum:1},language:{type:"string",default:"en-US"}},required:["movie_id"],additionalProperties:false} },
  { name:"get_tmdb_movie_images", description:"Get poster, backdrop and still image paths for a TMDB movie.", inputSchema:{type:"object",properties:{movie_id:{type:"integer",minimum:1}},required:["movie_id"],additionalProperties:false} },
  { name:"get_tmdb_recommendations", description:"Get TMDB movie recommendations for a movie.", inputSchema:{type:"object",properties:{movie_id:{type:"integer",minimum:1},language:{type:"string",default:"fa-IR"},page:{type:"integer",minimum:1,maximum:500}},required:["movie_id"],additionalProperties:false} },
  { name:"get_tmdb_similar_movies", description:"Get movies similar to a TMDB movie.", inputSchema:{type:"object",properties:{movie_id:{type:"integer",minimum:1},language:{type:"string",default:"fa-IR"},page:{type:"integer",minimum:1,maximum:500}},required:["movie_id"],additionalProperties:false} },
  { name:"get_trending_tmdb_movies", description:"Get trending TMDB movies for today or this week.", inputSchema:{type:"object",properties:{time_window:{type:"string",enum:["day","week"],default:"week"},language:{type:"string",default:"fa-IR"},page:{type:"integer",minimum:1,maximum:500}},additionalProperties:false} },
  { name:"search_movie_library", description:"Search the public Movie Library database. Returns locally curated records and IMDb ratings.", inputSchema:{type:"object",properties:{query:{type:"string",minLength:1,maxLength:200},page:{type:"integer",minimum:1,maximum:10000},page_size:{type:"integer",minimum:1,maximum:50}},required:["query"],additionalProperties:false} }
];

function rpc(id, result) { return json({jsonrpc:"2.0",id,result}); }
function rpcError(id, code, message) { return json({jsonrpc:"2.0",id,error:{code,message}}); }
function textResult(data) { return {content:[{type:"text",text:JSON.stringify(data)}],structuredContent:data}; }
function validInt(value,min,max) { return Number.isInteger(value)&&value>=min&&value<=max; }
function toolAvailable(name,scopes) {
  const read=["get_content_overview","list_library_films","get_library_film","find_library_duplicates","search_movie_library"];
  if(read.includes(name)) return scopes.includes("library.read");
  if(name==="create_library_film"||name==="update_library_film") return scopes.includes("content.write");
  if(name==="delete_library_film") return scopes.includes("content.delete");
  return scopes.includes("tmdb.read");
}

async function authenticateMcp(request, env) {
  const match=(request.headers.get("Authorization")||"").match(/^Bearer\s+(mcp_[A-Za-z0-9_-]{40,100})$/);
  if(!match) return null;
  const tokenHash=await hash(match[1]), now=Math.floor(Date.now()/1000);
  const row=await env.DB.prepare("SELECT id,scopes,expires_at,revoked_at,rate_window_started_at,rate_requests FROM mcp_access_tokens WHERE token_hash=?").bind(tokenHash).first();
  if(!row||row.revoked_at||row.expires_at<=now) return null;
  const updated=await env.DB.prepare("UPDATE mcp_access_tokens SET last_used_at=?,rate_window_started_at=CASE WHEN rate_window_started_at<=? THEN ? ELSE rate_window_started_at END,rate_requests=CASE WHEN rate_window_started_at<=? THEN 1 ELSE rate_requests+1 END WHERE id=? AND (rate_window_started_at<=? OR rate_requests<60) RETURNING id")
    .bind(now,now-60,now,now-60,row.id,now-60).first();
  if(!updated) return {rateLimited:true};
  return {id:row.id,scopes:JSON.parse(row.scopes||"[]")};
}

async function callTool(name,args,env,scopes) {
  if (CONTENT_TOOL_DEFINITIONS.some(tool => tool.name === name)) return callContentTool(name,args,env,scopes);
  const language=typeof args.language==="string"?args.language.slice(0,20):"fa-IR";
  let result;
  if(name==="search_movie_library") {
    if(!scopes.includes("library.read")) throw new Error("این توکن مجوز library.read ندارد.");
    const q=String(args.query||"").trim().slice(0,200);
    if(!q) throw new Error("عبارت جستجو الزامی است.");
    const page=validInt(args.page,1,10000)?args.page:1, pageSize=validInt(args.page_size,1,50)?args.page_size:20, offset=(page-1)*pageSize;
    const like="%"+q.replace(/[\\%_]/g,"\\$&")+"%";
    const rows=await env.DB.prepare("SELECT f.id,f.title_fa,f.title_original,f.release_year,f.imdb_rating,f.tmdb_id,f.tmdb_vote_average,f.tmdb_vote_count,f.country,f.synopsis,d.name AS director,f.dubbed_fa FROM films f LEFT JOIN directors d ON d.id=f.director_id WHERE f.title_fa LIKE ? ESCAPE '\\' OR f.title_original LIKE ? ESCAPE '\\' OR COALESCE(d.name,'') LIKE ? ESCAPE '\\' ORDER BY f.release_year DESC,f.id DESC LIMIT ? OFFSET ?").bind(like,like,like,pageSize,offset).all();
    const ids=rows.results.map(x=>x.id);
    let extras=[];
    if(ids.length){const p=ids.map(()=>"?").join(",");const [genres,actors]=await Promise.all([
      env.DB.prepare("SELECT fg.film_id,g.name FROM film_genres fg JOIN genres g ON g.id=fg.genre_id WHERE fg.film_id IN ("+p+") ORDER BY fg.is_primary DESC,g.name").bind(...ids).all(),
      env.DB.prepare("SELECT fa.film_id,a.name FROM film_actors fa JOIN actors a ON a.id=fa.actor_id WHERE fa.film_id IN ("+p+") ORDER BY fa.position").bind(...ids).all()
    ]); extras=rows.results.map(f=>({...f,genres:genres.results.filter(x=>x.film_id===f.id).map(x=>x.name),actors:actors.results.filter(x=>x.film_id===f.id).map(x=>x.name)}));}
    return {page,page_size:pageSize,results:extras};
  }
  if(!scopes.includes("tmdb.read")) throw new Error("این توکن مجوز tmdb.read ندارد.");
  const id=args.movie_id;
  switch(name) {
    case "find_tmdb_movie_by_imdb_id":
      if(typeof args.imdb_id!=="string"||!/^tt[0-9]{5,12}$/.test(args.imdb_id)) throw new Error("imdb_id معتبر نیست.");
      result=await tmdbRequest(env,"/find/"+args.imdb_id,{external_source:"imdb_id",language}); break;
    case "get_tmdb_movie_genres":
      result=await tmdbRequest(env,"/genre/movie/list",{language}); break;
    case "search_tmdb_movies":
      if(typeof args.query!=="string"||!args.query.trim()) throw new Error("عبارت جستجو الزامی است.");
      result=await tmdbRequest(env,"/search/movie",{query:args.query.trim().slice(0,200),language,year:args.year,page:validInt(args.page,1,500)?args.page:1,include_adult:false}); break;
    case "discover_tmdb_movies":
      result=await tmdbRequest(env,"/discover/movie",{language,primary_release_year:args.year,with_genres:args.with_genres,"vote_average.gte":args.vote_average_gte,"vote_count.gte":args.vote_count_gte,sort_by:args.sort_by||"popularity.desc",page:validInt(args.page,1,500)?args.page:1,include_adult:false}); break;
    case "get_tmdb_movie":
      if(!validInt(id,1,2147483647)) throw new Error("movie_id معتبر نیست.");
      result=await tmdbRequest(env,"/movie/"+id,{language,append_to_response:"credits,external_ids,release_dates,translations,images",include_image_language:"fa,null,en"}); break;
    case "get_tmdb_movie_credits":
      if(!validInt(id,1,2147483647)) throw new Error("movie_id معتبر نیست.");
      result=await tmdbRequest(env,"/movie/"+id+"/credits",{language:args.language||"en-US"}); break;
    case "get_tmdb_movie_images":
      if(!validInt(id,1,2147483647)) throw new Error("movie_id معتبر نیست.");
      result=await tmdbRequest(env,"/movie/"+id+"/images",{}); break;
    case "get_tmdb_recommendations":
      if(!validInt(id,1,2147483647)) throw new Error("movie_id معتبر نیست.");
      result=await tmdbRequest(env,"/movie/"+id+"/recommendations",{language,page:validInt(args.page,1,500)?args.page:1}); break;
    case "get_tmdb_similar_movies":
      if(!validInt(id,1,2147483647)) throw new Error("movie_id معتبر نیست.");
      result=await tmdbRequest(env,"/movie/"+id+"/similar",{language,page:validInt(args.page,1,500)?args.page:1}); break;
    case "get_trending_tmdb_movies":
      result=await tmdbRequest(env,"/trending/movie/"+(args.time_window==="day"?"day":"week"),{language,page:validInt(args.page,1,500)?args.page:1}); break;
    default: throw new Error("ابزار شناخته‌شده نیست.");
  }
  if(!result.ok) throw new Error(result.error||"درخواست TMDB ناموفق بود.");
  return result.data;
}

async function handleRpc(message,env,auth) {
  const id=message.id??null, method=message.method;
  if(typeof method!=="string") return rpcError(id,-32600,"Invalid Request");
  if(method==="notifications/initialized"||method==="notifications/cancelled") return new Response(null,{status:202});
  if(method==="ping") return rpc(id,{});
  if(method==="initialize") return rpc(id,{protocolVersion:PROTOCOL_VERSION,capabilities:{tools:{listChanged:false}},serverInfo:{name:"movie-library-tmdb",version:"1.0.0"},instructions:"Tools for TMDB research and editorial management of the Movie Library. Library writes require the content.write scope; permanent deletion requires content.delete. TMDB vote_average is not IMDb rating. Editorial selection rules are not database validation rules."});
  if(method==="tools/list") return rpc(id,{tools:TOOL_DEFINITIONS.filter(tool=>toolAvailable(tool.name,auth.scopes))});
  if(method==="tools/call") {
    const params=message.params||{},name=params.name,args=params.arguments||{};
    if(!TOOL_DEFINITIONS.some(t=>t.name===name) || !toolAvailable(name,auth.scopes)) return rpcError(id,-32602,"Unknown tool or insufficient scope");
    try {
      const data=await callTool(name,args,env,auth.scopes);
      return rpc(id,textResult(data));
    } catch(error) {
      return rpc(id,{...textResult({error:error.message}),isError:true});
    }
  }
  return rpcError(id,-32601,"Method not found");
}

async function mcpHandler(request,env) {
  if(request.method!=="POST") return new Response("Method Not Allowed",{status:405,headers:{allow:"POST","cache-control":"no-store"}});
  const auth=await authenticateMcp(request,env);
  if(!auth) return new Response("Unauthorized",{status:401,headers:{"www-authenticate":'Bearer realm="movie-library-mcp"',"cache-control":"no-store"}});
  if(auth.rateLimited) return new Response("Too Many Requests",{status:429,headers:{"retry-after":"60","cache-control":"no-store"}});
  const contentType=request.headers.get("content-type")||"";
  if(!contentType.includes("application/json")) return new Response("Unsupported Media Type",{status:415});
  const body=await request.json().catch(()=>null);
  const messages=Array.isArray(body)?body:[body];
  if(!messages.length||messages.length>10||messages.some(x=>!x||x.jsonrpc!=="2.0")) return rpcError(null,-32600,"Invalid Request");
  if(messages.length===1) return handleRpc(messages[0],env,auth);
  const responses=[];
  for(const item of messages){const response=await handleRpc(item,env,auth);if(response.status!==202)responses.push(await response.json());}
  return new Response(JSON.stringify(responses),{headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
}

async function integrationTokensHandler(request,env) {
  const path=new URL(request.url).pathname;
  const revokeMatch=path.match(new RegExp("^/api/admin/integrations/tokens/([0-9]+)$"));
  if(!["GET","POST","DELETE"].includes(request.method)) return json({error:"روش درخواست پشتیبانی نمی‌شود."},405,{allow:"GET, POST, DELETE","cache-control":"no-store"});
  if(request.method!=="GET"&&request.headers.get("Origin")!==new URL(request.url).origin) return json({error:"درخواست نامعتبر است."},403,{"cache-control":"no-store"});
  const user=await authenticatedUser(request,env);
  if(!can(user,"users.roles.manage")) return json({error:"دسترسی مدیر لازم است."},403,{"cache-control":"no-store"});
  const now=Math.floor(Date.now()/1000);
  if(request.method==="GET") {
    const rows=await env.DB.prepare("SELECT id,name,scopes,expires_at,revoked_at,last_used_at,created_at FROM mcp_access_tokens ORDER BY id DESC LIMIT 50").all();
    return json({tokens:rows.results.map(x=>({...x,scopes:JSON.parse(x.scopes||"[]")}))},200,{"cache-control":"no-store"});
  }
  if(request.method==="POST") {
    if(!(request.headers.get("content-type")||"").includes("application/json")) return json({error:"نوع محتوای درخواست باید JSON باشد."},415,{"cache-control":"no-store"});
    const body=await request.json().catch(()=>null),name=String(body?.name||"").trim().slice(0,80);
    const days=Number(body?.expiresInDays??90);
    if(name.length<2||!Number.isInteger(days)||days<1||days>365) return json({error:"نام یا مدت اعتبار معتبر نیست."},400,{"cache-control":"no-store"});
    const requestedScopes=Array.isArray(body?.scopes)?body.scopes:["tmdb.read","library.read","content.write"];
    const allowedScopes=["tmdb.read","library.read","content.write","content.delete"];
    const scopes=[...new Set(requestedScopes)];
    if(!scopes.length||scopes.some(scope=>!allowedScopes.includes(scope))) return json({error:"مجوزهای اتصال معتبر نیستند."},400,{"cache-control":"no-store"});
    const token="mcp_"+randomToken()+randomToken();
    const created=await env.DB.prepare("INSERT INTO mcp_access_tokens(name,token_hash,scopes,expires_at,created_at) VALUES(?,?,?,?,?)").bind(name,await hash(token),JSON.stringify(scopes),now+days*86400,now).run();
    await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("mcp_token_created:"+created.meta.last_row_id).run();
    return json({id:created.meta.last_row_id,name,token,scopes,expires_at:now+days*86400,warning:"این توکن فقط یک‌بار نمایش داده می‌شود."},201,{"cache-control":"no-store"});
  }
  if(request.method==="DELETE"&&revokeMatch) {
    const id=Number(revokeMatch[1]);
    if(!Number.isSafeInteger(id)||id<=0) return json({error:"شناسه اتصال معتبر نیست."},400,{"cache-control":"no-store"});
    const result=await env.DB.prepare("UPDATE mcp_access_tokens SET revoked_at=? WHERE id=? AND revoked_at IS NULL").bind(now,id).run();
    if(result.meta.changes) await env.DB.prepare("INSERT INTO audit_log(film_id,action) VALUES(NULL,?)").bind("mcp_token_revoked:"+id).run();
    return json({ok:true,revoked:!!result.meta.changes},200,{"cache-control":"no-store"});
  }
  return json({error:"مسیر اتصال پیدا نشد."},404,{"cache-control":"no-store"});
}

export { mcpHandler, integrationTokensHandler };
