import { chooseRecommendation, readRecommendationHistory, recordRecommendation } from './recommendation-history.js';
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let me=null,adminPage=1,editingId=null,tagValues={genres:[],actors:[]},pendingImages=[],pendingImageUrls=[],filmLinksCache=[],filmAwardsCache=[];
const savedWatchlistIds=new Set();
const watchedWatchlistIds=new Set();
const login=$('#login-modal'),registerModal=$('#register-modal'),filmModal=$('#film-modal'),linksModal=$('#links-modal'),awardsModal=$('#awards-modal');

const accountModal=$('#account-modal');
async function openAccount(){
 accountModal.showModal();$('#account-status').textContent='';$('#account-details').textContent='در حال دریافت اطلاعات حساب...';
 try{const r=await fetch('/api/account',{cache:'no-store'}),d=await r.json();if(!r.ok)throw new Error(d.error||'دریافت اطلاعات حساب ناموفق بود');
 $('#account-details').innerHTML='<div><small>نام نمایشی</small><strong>'+esc(d.user.display_name||'—')+'</strong></div><div><small>ایمیل</small><strong>'+esc(d.user.email||'—')+'</strong></div><div><small>روش ورود</small><strong>'+(d.user.provider==='github'?'GitHub':'ایمیل و رمز عبور')+'</strong></div><div><small>نقش</small><strong>'+esc(d.user.roles.join('، '))+'</strong></div>';
 $('#password-form-title').textContent=d.hasPassword?'تغییر رمز عبور':'تعیین رمز عبور';$('#password-help').textContent=d.hasPassword?'برای تغییر رمز، رمز فعلی را نیز وارد کنید.':'برای این حساب هنوز رمزی تعیین نشده است.';$('#current-password-wrap').classList.toggle('hidden',!d.hasPassword);
 }catch(e){$('#account-details').textContent=e.message}
}
$('#account-password-form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,d=Object.fromEntries(new FormData(f));if(d.newPassword!==d.confirmPassword){$('#account-status').textContent='تکرار رمز عبور با رمز جدید یکسان نیست.';return}
 const b=$('#account-password-save');b.disabled=true;$('#account-status').textContent='در حال ذخیره...';
 try{const r=await fetch('/api/account',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(d)}),v=await r.json();if(!r.ok)throw new Error(v.error||'ذخیره رمز ناموفق بود');f.reset();$('#account-status').textContent=v.message;await openAccount()}catch(err){$('#account-status').textContent=err.message}finally{b.disabled=false}
};

$('#email-login-form').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=$('#email-login-submit'),error=$('#login-error');button.disabled=true;error.textContent='در حال ورود...';try{const data=Object.fromEntries(new FormData(form));const r=await fetch('/auth/email',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});const result=await r.json().catch(()=>({}));if(!r.ok)throw new Error(result.error||'ورود ناموفق بود.');form.reset();login.close();await refreshMe();if(me?.authenticated&&me.permissions?.includes('films.create')){setView(true);adminPage=1;writeAdminUrl(true);await loadAdmin()}else{setView(false);await loadPublic();await loadRecommendation();await loadMyWatchlist();await loadMyCollections()}}catch(err){error.textContent=err.message}finally{button.disabled=false}};
$('#register-open').onclick=()=>{login.close();$('#register-status').textContent='';registerModal.showModal()};
$('#register-close').onclick=()=>registerModal.close();
$('#register-form').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=$('#register-submit'),data=Object.fromEntries(new FormData(form));if(data.password!==data.confirmPassword){$('#register-status').textContent='تکرار رمز عبور یکسان نیست.';return}delete data.confirmPassword;button.disabled=true;$('#register-status').textContent='در حال ساخت حساب...';try{const r=await fetch('/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)}),d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'ثبت‌نام ناموفق بود.');form.reset();registerModal.close();await refreshMe();setView(false);await loadPublic();await loadRecommendation();await loadMyWatchlist();await loadMyCollections()}catch(err){$('#register-status').textContent=err.message}finally{button.disabled=false}};
$('#login-open').onclick=()=>login.showModal();$('#account-open').onclick=openAccount;$('#account-close').onclick=()=>accountModal.close();$('#login-close').onclick=()=>login.close();$('#film-close').onclick=()=>filmModal.close();$('#film-cancel').onclick=()=>filmModal.close();$('#links-close').onclick=()=>linksModal.close();$('#links-cancel').onclick=()=>linksModal.close();$('#awards-close').onclick=()=>awardsModal.close();$('#awards-cancel').onclick=()=>awardsModal.close();
function fa(n){return Number(n||0).toLocaleString('fa-IR')}
function yearBadge(n){const year=Number(n);return '<span class="year-badge">'+(Number.isFinite(year)&&year>0?year.toLocaleString('fa-IR',{useGrouping:false,maximumFractionDigits:0}):'—')+'</span>'}
function setView(admin,watchlist=false){$('#public-view').classList.toggle('hidden',admin||watchlist);$('#watchlist-view').classList.toggle('hidden',!watchlist);$('#film-detail').classList.add('hidden');$('#admin-view').classList.toggle('hidden',!admin);$('#admin-open').classList.toggle('hidden',!me?.permissions?.includes('films.create'));$('#site-open').classList.toggle('hidden',!admin);$('#watchlist-open').classList.toggle('hidden',!me?.authenticated);$('#login-open').classList.toggle('hidden',!!me?.authenticated);$('#logout').classList.toggle('hidden',!me?.authenticated);$('#account-open').classList.toggle('hidden',!me?.authenticated||!me?.permissions?.includes('users.roles.manage'));$('#admin-open').classList.toggle('is-current',admin);$('#admin-open').setAttribute('aria-pressed',String(admin));$('#site-open').classList.toggle('is-current',!admin&&!watchlist);}
async function refreshMe(){try{const r=await fetch('/api/me',{cache:'no-store'});me=await r.json();const allowed=me.authenticated&&me.permissions?.includes('films.create');$('#user-state').textContent=me.authenticated?'وارد شده: '+(me.user?.display_name||me.user?.email):'';$('#admin-open').classList.toggle('hidden',!allowed);$('#site-open').classList.add('hidden');$('#logout').classList.toggle('hidden',!me.authenticated);$('#account-open').classList.toggle('hidden',!me.authenticated||!me.permissions?.includes('users.roles.manage'));$('#login-open').classList.toggle('hidden',!!me.authenticated);$('#watchlist-open').classList.toggle('hidden',!me.authenticated);$('#recommendation-panel').classList.toggle('hidden',me.authenticated&&!me.permissions?.includes('recommendations.use'));if(allowed){$('#admin-open').title='پنل مدیریت';$('#admin-open').setAttribute('aria-label','پنل مدیریت');}else if(me.authenticated){$('#user-state').textContent+=' · بدون دسترسی مدیریتی';}return allowed}catch{me={authenticated:false};return false}}
$('#watchlist-open').onclick=async()=>{if(!me?.authenticated){login.showModal();return}setView(false,true);await loadMyWatchlist();await loadMyCollections()};$('#watchlist-back').onclick=()=>{setView(false);loadPublic()};$('#admin-open').onclick=async()=>{if(await refreshMe()){setView(true);adminPage=1;writeAdminUrl(true);await loadAdmin()}};$('#site-open').onclick=()=>{setView(false);clearAdminUrl(true);loadPublic()};
$('#logout').onclick=async()=>{await fetch('/api/logout',{method:'POST'});me={authenticated:false};setView(false);clearAdminUrl(true);$('#user-state').textContent='';await refreshMe();await loadPublic();await loadMyWatchlist();await loadMyCollections()};
const adminTabs=['overview','films','tmdb','comments','data','quality','settings'];
function activateAdminTab(tab,push=false){
 if(!adminTabs.includes(tab))tab='films';
 const layout=document.querySelector('.admin-layout');
 document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x.dataset.tab===tab));
 const filmGroup=document.querySelector('[data-nav-group="films"]');
 if(filmGroup){
  const groupActive=tab==='films'||tab==='tmdb';
  filmGroup.classList.toggle('expanded',groupActive);
  const parent=filmGroup.querySelector('[data-nav-parent="films"]');
  parent?.classList.toggle('active',groupActive);
  parent?.setAttribute('aria-expanded',String(groupActive));
 }
 const dashboard=tab==='overview',films=tab==='films',tmdbTab=tab==='tmdb',comments=tab==='comments',dataTab=tab==='data',qualityTab=tab==='quality',settingsTab=tab==='settings';
 $('#overview').classList.toggle('hidden',!dashboard);$('#film-management').classList.toggle('hidden',!films);$('#comment-management').classList.toggle('hidden',!comments);
 $('#admin-tools').classList.toggle('hidden',!(tmdbTab||dataTab||qualityTab||settingsTab));
 $('#admin-tmdb').classList.toggle('hidden',!tmdbTab);$('#admin-data').classList.toggle('hidden',!dataTab);$('#admin-quality').classList.toggle('hidden',!qualityTab);$('#admin-settings').classList.toggle('hidden',!settingsTab);
 const labels={overview:['داشبورد','نمای کلی و آمار کتابخانه'],films:['مدیریت فیلم‌ها','جستجو، ثبت و سازمان‌دهی فیلم‌ها'],tmdb:['جستجو و ورود از TMDB','دریافت اطلاعات فیلم از پایگاه TMDB'],comments:['نظرات کاربران','بررسی و مدیریت نظرات ثبت‌شده'],data:['مدیریت داده‌ها','ورود و خروجی اطلاعات کتابخانه'],quality:['کنترل کیفیت','بررسی کامل بودن اطلاعات، لینک‌ها و تصاویر'],settings:['تنظیمات سایت','تنظیمات عمومی و اتصال سرویس‌ها']};
 $('#admin-heading').textContent=labels[tab][0];$('#admin-caption').textContent=labels[tab][1];$('#new-film').classList.toggle('hidden',!films);
 const state=new URLSearchParams(location.search);if(tab==='films')state.delete('tab');else state.set('tab',tab);history[push?'pushState':'replaceState']({},'',location.pathname+'?'+state.toString());
 setAdminSidebarOpen(false);if(dashboard)loadStats();if(comments)loadAdminComments();if(dataTab)loadEntities();if(qualityTab)loadQuality();if(settingsTab){loadSiteSettings();loadApiTokens();}
}
document.querySelectorAll('[data-nav-parent]').forEach(b=>b.addEventListener('click',()=>{
 const group=b.closest('[data-nav-group]');
 if(!group)return;
 const expanded=group.classList.toggle('expanded');
 b.setAttribute('aria-expanded',String(expanded));
}));
document.querySelectorAll('[data-tab]:not([data-nav-parent])').forEach(b=>b.addEventListener('click',()=>activateAdminTab(b.dataset.tab,true)));
const adminLayout=document.querySelector('.admin-layout');
function setAdminSidebarOpen(open){adminLayout.classList.toggle('sidebar-open',open);$('#sidebar-open').setAttribute('aria-expanded',String(open));$('#sidebar-backdrop').setAttribute('aria-hidden',String(!open));if(open)$('#admin-sidebar').querySelector('[data-tab]')?.focus();}
$('#sidebar-collapse').onclick=()=>{if(window.matchMedia('(max-width: 850px)').matches){setAdminSidebarOpen(false);}else{adminLayout.classList.toggle('sidebar-collapsed');}};
$('#sidebar-open').setAttribute('aria-expanded','false');
$('#sidebar-open').onclick=()=>setAdminSidebarOpen(true);
$('#sidebar-backdrop').onclick=()=>setAdminSidebarOpen(false);
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&adminLayout.classList.contains('sidebar-open'))setAdminSidebarOpen(false)});
let publicPage=1,publicPageSize=20,publicTotalPages=1;
let publicDisplayMode=(()=>{try{return localStorage.getItem('movie-library-display')==='table'?'table':'cards'}catch{return 'cards'}})();
function applyPublicDisplayMode(){const host=$('#public-films'),button=$('#public-display-toggle');if(!host||!button)return;const tableMode=publicDisplayMode==='table';host.classList.toggle('table-view',tableMode);button.innerHTML=tableMode?'<i data-lucide="layout-grid" aria-hidden="true"></i>':'<i data-lucide="table" aria-hidden="true"></i>';button.title=tableMode?'نمایش کارتی':'نمایش جدولی';button.setAttribute('aria-label',button.title);button.setAttribute('aria-pressed',String(tableMode));}
$('#public-display-toggle').onclick=()=>{publicDisplayMode=publicDisplayMode==='table'?'cards':'table';try{localStorage.setItem('movie-library-display',publicDisplayMode)}catch{};applyPublicDisplayMode();};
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
let currentRecommendation=null;
const recommendationStorageKey='movie-library:recommendation-history';
function getRecommendationHistory(){return readRecommendationHistory(localStorage,recommendationStorageKey)}
function rememberRecommendation(filmId){
 try{localStorage.setItem(recommendationStorageKey,JSON.stringify(recordRecommendation(getRecommendationHistory(),filmId)))}
 catch{}
}
function renderRecommendation(film){
 const host=$('#recommendation-result');
 if(!film){currentRecommendation=null;host.innerHTML='<div class="recommendation-empty">فعلاً پیشنهاد تازه‌ای باقی نمانده است. بعداً دوباره سر بزنید.</div>';return}
 currentRecommendation=film;
 rememberRecommendation(film.id);
 const detailLink='<a class="recommendation-detail-link" href="'+esc(filmUrl(film.id))+'" data-open-film="'+esc(film.id)+'">';
 const image=film.primary_image_url?'<img class="recommendation-poster" src="'+esc(film.primary_image_url)+'" alt="'+esc(film.title_fa)+'">':'<div class="recommendation-poster recommendation-no-image" aria-hidden="true"></div>';
 const meta=['★ '+esc(film.imdb_rating??'—')+'/10',(film.genres||[]).join('، ')].filter(Boolean);
 const facts=[film.director?'کارگردان: '+esc(film.director):'',(film.actors||[]).length?'بازیگران: '+esc((film.actors||[]).join('، ')):'',film.country?'کشور: '+esc(film.country):'',film.runtime_minutes?'مدت زمان: '+fa(film.runtime_minutes)+' دقیقه':''].filter(Boolean);
 host.innerHTML='<div class="recommendation-film"><div class="recommendation-details">'+detailLink+image+'</a><div class="recommendation-info">'+facts.map(x=>'<p class="recommendation-fact">'+x+'</p>').join('')+'</div></div><div class="recommendation-copy"><div class="recommendation-title">'+detailLink+'<strong>'+esc(film.title_fa)+'</strong><span dir="ltr">'+esc(film.title_original)+'</span></a><span class="recommendation-year">'+yearBadge(film.release_year)+'</span></div><p class="recommendation-synopsis">'+esc(film.synopsis||'خلاصه داستانی ثبت نشده است.')+'</p><p class="recommendation-meta">'+meta.join(' · ')+'</p><div class="recommendation-actions" role="group" aria-label="اقدام برای پیشنهاد فیلم"><button class="btn primary recommendation-action-button recommendation-icon-action" id="recommendation-seen" type="button" title="تماشا کرده‌ام" aria-label="تماشا کرده‌ام"><i data-lucide="check-circle" aria-hidden="true"></i></button><button class="btn light recommendation-action-button recommendation-icon-action" id="recommendation-planned" type="button" title="بعداً می‌بینم" aria-label="بعداً می‌بینم"><i data-lucide="bookmark" aria-hidden="true"></i></button><button class="btn danger recommendation-action-button recommendation-icon-action" id="recommendation-never" type="button" title="دیگر پیشنهاد نده" aria-label="دیگر پیشنهاد نده"><i data-lucide="eye-off" aria-hidden="true"></i></button></div></div></div>';
 $('#recommendation-seen').onclick=()=>saveRecommendationState(film.id,'seen');
 $('#recommendation-planned').onclick=()=>saveRecommendationWatchlist(film.id);
 $('#recommendation-never').onclick=()=>saveRecommendationState(film.id,'never');
}
async function loadGuestRecommendation(){
 const host=$('#recommendation-result');
 host.textContent='در حال انتخاب یک فیلم...';
 try{
  const response=await fetch('/api/v1/films?page=1&pageSize=50&sort=imdb_rating_desc&compact=1',{cache:'no-store'});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||'دریافت پیشنهاد فیلم ناموفق بود.');
  const films=data.items||[];
  if(!films.length){renderRecommendation(null);return}
  renderRecommendation(chooseRecommendation(films,getRecommendationHistory()));
 }catch(error){host.textContent=error.message}
}
async function loadRecommendation(){
 const panel=$('#recommendation-panel'),host=$('#recommendation-result');
 panel.classList.remove('hidden');
 if(!me?.authenticated){await loadGuestRecommendation();return}
 if(!me.permissions?.includes('recommendations.use')){
  panel.classList.add('hidden');
  return;
 }
 host.textContent='در حال انتخاب فیلم...';
 try{const r=await fetch('/api/recommendations/next',{cache:'no-store'}),d=await r.json();if(!r.ok)throw new Error(d.error||'دریافت پیشنهاد ناموفق بود.');renderRecommendation(d.film)}catch(e){host.textContent=e.message}
}
async function saveRecommendationWatchlist(filmId){
 if(!me?.authenticated){login.showModal();return}
 const buttons=$('#recommendation-result').querySelectorAll('button');buttons.forEach(b=>b.disabled=true);
 try{const r=await fetch('/api/watchlist/'+encodeURIComponent(filmId),{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({status:'planned'})}),d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'ذخیره در فهرست «بعداً می‌بینم» انجام نشد.');await loadRecommendation()}catch(e){$('#recommendation-result').insertAdjacentHTML('beforeend','<p class="status">'+esc(e.message)+'</p>');buttons.forEach(b=>b.disabled=false)}
}
async function saveRecommendationState(filmId,state){
 if(!me?.authenticated){login.showModal();return}
 if(!me.permissions?.includes('recommendations.use')){return}
 const buttons=$('#recommendation-result').querySelectorAll('button');buttons.forEach(b=>b.disabled=true);
 try{const r=await fetch('/api/recommendations/'+filmId+'/state',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({state})}),d=await r.json();if(!r.ok)throw new Error(d.error||'ذخیره انتخاب انجام نشد.');await loadRecommendation()}catch(e){$('#recommendation-result').insertAdjacentHTML('beforeend','<p class="status">'+esc(e.message)+'</p>');buttons.forEach(b=>b.disabled=false)}
}
$('#recommendation-result').addEventListener('click',event=>{const link=event.target.closest('[data-open-film]');if(!link)return;event.preventDefault();writePublicUrl(true,link.dataset.openFilm);loadPublic()});
$('#recommendation-skip-top').onclick=async()=>{if(currentRecommendation&&me?.authenticated&&me.permissions?.includes('recommendations.use'))await saveRecommendationState(currentRecommendation.id,'skipped');else await loadGuestRecommendation()};

function renderMovieCardActions(f){
 const id=Number(f.id),saved=savedWatchlistIds.has(id),watched=watchedWatchlistIds.has(id);
 return '<div class="movie-card-actions">'+
  '<button class="card-bookmark '+(saved?'is-saved':'')+'" type="button" data-card-bookmark="'+id+'" aria-label="'+(saved?'حذف از فهرست «می‌خواهم ببینم»':'افزودن به فهرست «می‌خواهم ببینم»')+'" title="'+(saved?'در فهرست «می‌خواهم ببینم»':'افزودن به «می‌خواهم ببینم»')+'" aria-pressed="'+saved+'"><i data-lucide="bookmark" aria-hidden="true"></i></button>'+
  '<button class="card-watched '+(watched?'is-watched':'')+'" type="button" data-card-watched="'+id+'" aria-label="'+(watched?'حذف وضعیت تماشا شده':'علامت‌گذاری به‌عنوان تماشا شده')+'" title="'+(watched?'تماشا شده':'تماشا کرده‌ام')+'" aria-pressed="'+watched+'"><i data-lucide="check-circle" aria-hidden="true"></i></button>'+
 '</div>';
}
function renderMovieCard(f){
 const actions=renderMovieCardActions(f);
 const poster=f.primary_image_url?'<a class="movie-poster-link" href="'+esc(filmUrl(f.id))+'" data-open-film="'+f.id+'"><img class="movie-poster" loading="lazy" decoding="async" src="'+esc(f.primary_image_url)+'" alt="پوستر '+esc(f.title_fa)+'"></a>':'<div class="movie-poster movie-poster-placeholder" aria-label="تصویر فیلم موجود نیست"><i data-lucide="clapperboard" aria-hidden="true"></i><span>تصویر موجود نیست</span></div>';
 const dub=f.dubbed_fa==='yes'?'<span class="dub-icon" title="دوبله فارسی دارد" aria-label="دوبله فارسی دارد">✓</span>':f.dubbed_fa==='no'?'<span class="dub-icon no" title="دوبله فارسی ندارد" aria-label="دوبله فارسی ندارد">×</span>':'<span class="dub-icon unknown" title="وضعیت دوبله نامشخص" aria-label="وضعیت دوبله نامشخص">؟</span>';
 return '<article class="panel movie-card">'+actions+poster+'<h3><a href="'+esc(filmUrl(f.id))+'" data-open-film="'+f.id+'">'+esc(f.title_fa)+'</a></h3><div class="original">'+esc(f.title_original)+' · '+yearBadge(f.release_year)+'</div><div class="meta"><span class="rating">★ '+Number(f.imdb_rating).toFixed(1)+'/10</span> · '+esc((f.genres||[]).slice(0,2).join('، ')||'بدون ژانر')+'</div><div class="card-foot"><span class="subline">'+esc((f.actors||[]).slice(0,2).join('، '))+'</span>'+dub+'</div></article>';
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
  const data=await r.json();publicTotalPages=data.totalPages||1;populatePublicFilters(data.filters||{},p.get('year')||'',p.get('genre')||'');updateActiveFilterSummary();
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
 applyPublicDisplayMode();
 if(publicDisplayMode==='table'){
  const rows=data.items.map(f=>'<tr><td class="public-table-title"><a href="'+esc(filmUrl(f.id))+'" data-open-film="'+f.id+'"><strong>'+esc(f.title_fa)+'</strong><span>'+esc(f.title_original)+'</span></a></td><td>'+yearBadge(f.release_year)+'</td><td>'+esc((f.genres||[]).slice(0,2).join('، ')||'—')+'</td><td><span class="rating">★ '+Number(f.imdb_rating).toFixed(1)+'</span></td><td>'+(f.dubbed_fa==='yes'?'✓':f.dubbed_fa==='no'?'×':'؟')+'</td><td><a class="btn light icon-only-action" href="'+esc(filmUrl(f.id))+'" data-open-film="'+f.id+'" title="جزئیات فیلم" aria-label="جزئیات '+esc(f.title_fa)+'"><i data-lucide="arrow-left" aria-hidden="true"></i></a></td></tr>').join('');
  $('#public-films').innerHTML=rows?'<div class="tablewrap public-table-wrap"><table class="table public-table"><thead><tr><th>عنوان فیلم</th><th>سال</th><th>ژانر</th><th>IMDb</th><th>دوبله</th><th>جزئیات</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<div class="panel empty"><b>فیلمی برای نمایش وجود ندارد</b>با تغییر جستجو یا فیلترها دوباره تلاش کنید.</div>';
 }else{
  $('#public-films').innerHTML=data.items.map(renderMovieCard).join('')||'<div class="panel empty"><b>فیلمی برای نمایش وجود ندارد</b>با تغییر جستجو یا فیلترها دوباره تلاش کنید.</div>';
 }
}
let watchlistFilter='all';
async function loadMyWatchlist(filter=watchlistFilter){
 const section=$('#my-watchlist'),host=$('#my-watchlist-items'),status=$('#my-watchlist-status');
 if(!me?.authenticated){return}
 watchlistFilter=filter;
 section.querySelectorAll('[data-watchlist-filter]').forEach(button=>{const active=button.dataset.watchlistFilter===filter;button.classList.toggle('primary',active);button.classList.toggle('light',!active)});
 host.innerHTML='<div class="panel empty">در حال دریافت فهرست شخصی...</div>';status.textContent='';
 try{
  const response=await fetch('/api/watchlist');const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||'دریافت فهرست شخصی ناموفق بود');
  savedWatchlistIds.clear();watchedWatchlistIds.clear();(data.items||[]).forEach(item=>{savedWatchlistIds.add(Number(item.id));if(item.watchlist_status==='watched')watchedWatchlistIds.add(Number(item.id))});
  document.querySelectorAll('[data-card-bookmark]').forEach(button=>paintCardBookmark(button,savedWatchlistIds.has(Number(button.dataset.cardBookmark))));
  document.querySelectorAll('[data-card-watched]').forEach(button=>paintCardWatched(button,watchedWatchlistIds.has(Number(button.dataset.cardWatched))));
  const items=(data.items||[]).filter(item=>filter==='all'||item.watchlist_status===filter);
  host.innerHTML=items.map(item=>'<article class="panel movie-card">'+renderMovieCardActions(item)+(item.primary_image_url?'<a href="'+esc(filmUrl(item.id))+'" data-open-film="'+item.id+'"><img class="movie-poster" loading="lazy" src="'+esc(item.primary_image_url)+'" alt="'+esc(item.title_fa)+'"></a>':'')+'<h3><a href="'+esc(filmUrl(item.id))+'" data-open-film="'+item.id+'">'+esc(item.title_fa)+'</a></h3><div class="original">'+esc(item.title_original)+' · '+yearBadge(item.release_year)+'</div><div class="meta"><span class="rating">★ '+Number(item.imdb_rating).toFixed(1)+'/10</span> · '+esc((item.genres||[]).slice(0,2).join('، ')||'بدون ژانر')+'</div><div class="watchlist-card-status"><span>وضعیت فیلم</span><div class="watch-status-picker" role="group" aria-label="تغییر وضعیت فیلم">'+[['planned','bookmark','می‌خواهم ببینم'],['watched','check-circle','تماشا کرده‌ام'],['never','eye-off','دیگر پیشنهاد نده']].map(([value,icon,label])=>'<button type="button" class="watch-status-option '+(item.watchlist_status===value?'is-active':'')+'" data-watchlist-status="'+item.id+'" data-status="'+value+'" aria-pressed="'+(item.watchlist_status===value)+'"><i data-lucide="'+icon+'"></i><span>'+label+'</span></button>').join('')+'</div></div>'+(item.watchlist_status==='watched'?'<button type="button" class="watchlist-favorite '+(item.watchlist_favorite?'is-favorite':'')+'" data-watchlist-favorite="'+item.id+'" aria-pressed="'+(!!item.watchlist_favorite)+'"><i data-lucide="star"></i><span>'+(item.watchlist_favorite?'مورد علاقه من':'افزودن به علاقه‌مندی‌ها')+'</span></button>':'')+'<button class="btn light" type="button" data-watchlist-remove="'+item.id+'">حذف از فهرست</button></article>').join('')||'<div class="panel empty">در این بخش هنوز فیلمی ذخیره نشده است.</div>';
  status.textContent=fa(items.length)+' فیلم در این فهرست نمایش داده می‌شود.';
 }catch(error){host.innerHTML='<div class="panel empty">'+esc(error.message)+'</div>'}
}
$('#my-watchlist').addEventListener('click',async event=>{
 const watchedCard=event.target.closest('[data-card-watched]');if(watchedCard){event.preventDefault();event.stopPropagation();await toggleCardWatched(watchedCard);return}
 const bookmarkCard=event.target.closest('[data-card-bookmark]');if(bookmarkCard){event.preventDefault();event.stopPropagation();await toggleCardBookmark(bookmarkCard);return}
 const filterButton=event.target.closest('[data-watchlist-filter]');
 if(filterButton){await loadMyWatchlist(filterButton.dataset.watchlistFilter);return}
 if(event.target.closest('#watchlist-refresh')){await loadMyWatchlist();return}
 const favoriteButton=event.target.closest('[data-watchlist-favorite]');
 if(favoriteButton){
  const filmId=favoriteButton.dataset.watchlistFavorite,wasFavorite=favoriteButton.getAttribute('aria-pressed')==='true';
  favoriteButton.disabled=true;
  try{const response=await fetch('/api/watchlist/'+encodeURIComponent(filmId),{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({is_favorite:!wasFavorite})});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'ذخیره علاقه‌مندی ناموفق بود');await loadMyWatchlist()}
  catch(error){$('#my-watchlist-status').textContent=error.message;favoriteButton.disabled=false}
  return;
 }
 const statusButton=event.target.closest('[data-watchlist-status]');
 if(statusButton){
  if(!me?.authenticated){login.showModal();return}
  const group=statusButton.closest('.watch-status-picker');group.querySelectorAll('button').forEach(button=>button.disabled=true);
  $('#my-watchlist-status').textContent='در حال ذخیره وضعیت...';
  try{const response=await fetch('/api/watchlist/'+encodeURIComponent(statusButton.dataset.watchlistStatus),{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({status:statusButton.dataset.status})});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'ذخیره وضعیت ناموفق بود');$('#my-watchlist-status').textContent='وضعیت تماشا ذخیره شد.';await loadMyWatchlist()}
  catch(error){$('#my-watchlist-status').textContent=error.message;group.querySelectorAll('button').forEach(button=>button.disabled=false)}
  return;
 }
 const link=event.target.closest('[data-open-film]');
 if(link){event.preventDefault();writePublicUrl(true,link.dataset.openFilm);await loadPublic();return}
 const remove=event.target.closest('[data-watchlist-remove]');
 if(remove){remove.disabled=true;try{const response=await fetch('/api/watchlist/'+encodeURIComponent(remove.dataset.watchlistRemove),{method:'DELETE'});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'حذف فیلم ناموفق بود');await loadMyWatchlist()}catch(error){$('#my-watchlist-status').textContent=error.message;remove.disabled=false}}
});

let userCollections=[];
async function loadMyCollections(){
 const section=$('#my-collections'),host=$('#my-collections-items'),status=$('#my-collections-status');
 if(!me?.authenticated){section.classList.add('hidden');return}
 section.classList.remove('hidden');host.innerHTML='<div class="panel empty">در حال دریافت مجموعه‌ها...</div>';status.textContent='';
 try{
  const response=await fetch('/api/collections',{cache:'no-store'}),data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||'دریافت مجموعه‌ها ناموفق بود');
  userCollections=data.items||[];
  host.innerHTML=userCollections.map(c=>'<article class="panel movie-card collection-card"><h3>'+esc(c.title)+'</h3><p class="section-help">'+esc(c.description||'بدون توضیح')+'</p><div class="meta">'+fa(c.film_count||0)+' فیلم · '+(c.is_public?'عمومی':'خصوصی')+'</div><div class="collection-actions">'+(c.is_public?'<button class="btn light" type="button" data-collection-share="'+esc(c.slug)+'">اشتراک‌گذاری</button>':'')+'<button class="btn light" type="button" data-collection-toggle="'+c.id+'">'+(c.is_public?'خصوصی‌کردن':'عمومی‌کردن')+'</button><button class="btn danger" type="button" data-collection-delete="'+c.id+'">حذف</button><button class="btn primary" type="button" data-collection-open="'+c.id+'">نمایش فیلم‌ها</button></div></article>').join('')||'<div class="panel empty">هنوز مجموعه‌ای نساخته‌ای.</div>';
 }catch(error){host.innerHTML='<div class="panel empty">'+esc(error.message)+'</div>'}
}
$('#collection-create-form').onsubmit=async event=>{
 event.preventDefault();const form=event.currentTarget,button=form.querySelector('button[type="submit"]'),data=Object.fromEntries(new FormData(form));
 button.disabled=true;$('#my-collections-status').textContent='در حال ساخت مجموعه...';
 try{const response=await fetch('/api/collections',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({title:data.title,description:data.description,is_public:form.elements.is_public.checked})}),result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||'ساخت مجموعه ناموفق بود');form.reset();await loadMyCollections();$('#my-collections-status').textContent='مجموعه ساخته شد.'}
 catch(error){$('#my-collections-status').textContent=error.message}finally{button.disabled=false}
};
$('#my-collections').addEventListener('click',async event=>{
 if(event.target.closest('#collections-refresh')){await loadMyCollections();return}
 const share=event.target.closest('[data-collection-share]');
 if(share){const url=location.origin+'/collections/'+encodeURIComponent(share.dataset.collectionShare);try{await navigator.clipboard.writeText(url);$('#my-collections-status').textContent='پیوند مجموعه کپی شد.'}catch{$('#my-collections-status').textContent=url}return}
 const toggle=event.target.closest('[data-collection-toggle]');
 if(toggle){toggle.disabled=true;try{const c=userCollections.find(x=>String(x.id)===toggle.dataset.collectionToggle);const response=await fetch('/api/collections/'+c.id,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({is_public:!c.is_public})});const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||'تغییر وضعیت مجموعه ناموفق بود');await loadMyCollections()}catch(error){$('#my-collections-status').textContent=error.message;toggle.disabled=false}return}
 const remove=event.target.closest('[data-collection-delete]');
 if(remove&&confirm('این مجموعه و فهرست فیلم‌های داخل آن حذف شود؟')){remove.disabled=true;try{const response=await fetch('/api/collections/'+remove.dataset.collectionDelete,{method:'DELETE'});const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||'حذف مجموعه ناموفق بود');await loadMyCollections()}catch(error){$('#my-collections-status').textContent=error.message;remove.disabled=false}return}
 const open=event.target.closest('[data-collection-open]');
 if(open){const response=await fetch('/api/collections/'+open.dataset.collectionOpen),data=await response.json().catch(()=>({}));if(!response.ok){$('#my-collections-status').textContent=data.error||'دریافت مجموعه ناموفق بود';return}const c=data.collection,detail=$('#collection-detail-panel');detail.classList.remove('hidden');detail.innerHTML='<div class="mood-heading"><div><h3>'+esc(c.title)+'</h3><p class="section-help">برای تغییر ترتیب، از دکمه‌های بالا و پایین استفاده کن.</p></div><button class="btn light" type="button" data-collection-detail-close>بستن</button></div><div class="cards">'+(c.films||[]).map((f,index)=>'<article class="panel movie-card" data-collection-film="'+f.id+'">'+(f.primary_image_url?'<img class="movie-poster" src="'+esc(f.primary_image_url)+'" alt="'+esc(f.title_fa)+'">':'')+'<h3>'+esc(f.title_fa)+'</h3><p>'+esc(f.title_original)+'</p><div class="collection-actions"><button class="btn light" type="button" data-collection-move="'+f.id+'" data-direction="-1" '+(index===0?'disabled':'')+' aria-label="انتقال به بالا">↑</button><button class="btn light" type="button" data-collection-move="'+f.id+'" data-direction="1" '+(index===c.films.length-1?'disabled':'')+' aria-label="انتقال به پایین">↓</button><button class="btn danger" type="button" data-collection-remove-film="'+c.id+':'+f.id+'">حذف از مجموعه</button></div></article>').join('')+'</div>';return}
 const closeDetail=event.target.closest('[data-collection-detail-close]');if(closeDetail){$('#collection-detail-panel').classList.add('hidden');return}
 const move=event.target.closest('[data-collection-move]');
 if(move){const id=Number(move.dataset.collectionMove),direction=Number(move.dataset.direction),items=[...$('#collection-detail-panel').querySelectorAll('[data-collection-film]')].map(x=>Number(x.dataset.collectionFilm)),from=items.indexOf(id),to=from+direction;if(to<0||to>=items.length)return;[items[from],items[to]]=[items[to],items[from]];move.disabled=true;try{const response=await fetch('/api/collections/'+$('#collection-detail-panel').querySelector('[data-collection-remove-film]').dataset.collectionRemoveFilm.split(':')[0]+'/reorder',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({film_ids:items})}),result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||'تغییر ترتیب انجام نشد');const collectionId=$('#collection-detail-panel').querySelector('[data-collection-remove-film]').dataset.collectionRemoveFilm.split(':')[0];await $('[data-collection-open="'+collectionId+'"]')?.click()}catch(error){$('#my-collections-status').textContent=error.message;move.disabled=false}return}
 const removeFilm=event.target.closest('[data-collection-remove-film]');
 if(removeFilm){const [collectionId,filmId]=removeFilm.dataset.collectionRemoveFilm.split(':');const response=await fetch('/api/collections/'+collectionId+'/films/'+filmId,{method:'DELETE'});const result=await response.json().catch(()=>({}));if(!response.ok){$('#my-collections-status').textContent=result.error||'حذف فیلم ناموفق بود';return}const opener=$('[data-collection-open="'+collectionId+'"]');opener?.click();await loadMyCollections()}
});


async function loadMoodDiscovery(mood='mind'){
 const host=$('#mood-results'),status=$('#mood-status');
 host.innerHTML='<div class="panel empty">در حال پیدا کردن فیلم‌ها...</div>';status.textContent='';
 $('#mood-options').querySelectorAll('[data-mood]').forEach(button=>{const active=button.dataset.mood===mood;button.classList.toggle('primary',active);button.classList.toggle('light',!active)});
 try{
  const response=await fetch('/api/v1/discovery/moods?mood='+encodeURIComponent(mood)+'&_='+Date.now(),{cache:'no-store'});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||'دریافت پیشنهادها ناموفق بود');
  host.innerHTML=(data.items||[]).slice(0,6).map(renderMovieCard).join('')||'<div class="panel empty">برای این حال‌وهوا هنوز فیلمی در کتابخانه پیدا نشد.</div>';
  status.textContent='ترتیب فیلم‌های این دسته‌بندی در هر بار تازه‌سازی به‌صورت تصادفی تغییر می‌کند.';
 }catch(error){host.innerHTML='<div class="panel empty">'+esc(error.message)+'</div>'}
}
$('#mood-options').addEventListener('click',event=>{const button=event.target.closest('[data-mood]');if(button)loadMoodDiscovery(button.dataset.mood)});
$('#mood-results').addEventListener('click',event=>{const bookmark=event.target.closest('[data-card-bookmark]');if(bookmark){event.preventDefault();event.stopPropagation();toggleCardBookmark(bookmark);return}const link=event.target.closest('[data-open-film]');if(!link)return;event.preventDefault();writePublicUrl(true,link.dataset.openFilm);loadPublic()});
async function loadFilmDetail(id){
 $('#film-detail-content').innerHTML='<div class="panel empty">در حال دریافت اطلاعات فیلم...</div>';
 try{
  const r=await fetch('/api/v1/films/'+encodeURIComponent(id));if(!r.ok)throw new Error('فیلم موردنظر پیدا نشد');
  const f=await r.json(),images=f.images||[],awards=f.awards||[];
  const dub=f.dubbed_fa==='yes'?'دوبله فارسی دارد':f.dubbed_fa==='no'?'دوبله فارسی ندارد':'وضعیت دوبله نامشخص';
  $('#film-detail-content').innerHTML='<article class="panel detail-panel"><div class="detail-header"><div><h2 class="detail-title">'+esc(f.title_fa)+'</h2><div class="original">'+esc(f.title_original)+' · '+yearBadge(f.release_year)+'</div><div class="detail-meta"><span>★ IMDb '+Number(f.imdb_rating).toFixed(1)+'/10</span><span>'+esc(f.director||'کارگردان نامشخص')+'</span><span>'+esc(dub)+'</span><span>'+esc(f.country||'کشور نامشخص')+'</span></div><div class="tags">'+(f.genres||[]).map(g=>'<span class="tag">'+esc(g)+'</span>').join('')+'</div><div class="detail-section"><h3>بازیگران</h3><div class="detail-copy">'+esc((f.actors||[]).join('، ')||'اطلاعاتی ثبت نشده است')+'</div></div></div>'+(images.length?'<div class="detail-gallery">'+images.map(x=>'<img loading="lazy" src="'+esc(x.url)+'" alt="'+esc(x.alt_text||f.title_fa)+'">').join('')+'</div>':'')+'</div><section class="detail-section"><h3>خلاصه داستان</h3><div class="detail-copy">'+esc(f.synopsis||'خلاصه داستانی ثبت نشده است.')+'</div></section><section class="detail-section"><h3>جوایز</h3><div class="award-list">'+(awards.length?awards.map(a=>'<div class="award-item"><strong>'+esc(a.name)+' · '+yearBadge(a.year)+'</strong>'+(a.category?'<span class="subline">'+esc(a.category)+'</span>':'')+'</div>').join(''):'<div class="detail-copy">جایزه‌ای ثبت نشده است.</div>')+'</div></section><section class="detail-section"><h3>لینک‌های فیلم</h3><div class="detail-links">'+((f.links||[]).length?f.links.map(l=>'<a class="detail-link" href="'+esc(l.url)+'" target="_blank" rel="noopener">'+esc(l.title)+' · '+esc(l.quality)+' · '+(l.audio_type==='dubbed'?'دوبله':'زبان اصلی')+'</a>').join(''):'<div class="detail-copy">لینکی ثبت نشده است.</div>')+'</div></section><section class="detail-section"><h3>امتیاز کاربران</h3><div class="feedback-summary"><strong>★ '+(f.userRating?.average??'—')+'/10</strong><span>'+fa(f.userRating?.count||0)+' رأی ثبت‌شده</span></div>'+(me?.authenticated?'<div class="feedback-form"><label>امتیاز شما <select id="user-film-rating" class="field">'+Array.from({length:10},(_,i)=>'<option value="'+(i+1)+'" '+(Number(f.userRating?.mine)===(i+1)?'selected':'')+'>'+(i+1)+'/10</option>').join('')+'</select></label><button id="submit-film-rating" class="btn primary" type="button">ثبت امتیاز</button></div>':'<p class="section-help">برای ثبت امتیاز با حساب GitHub وارد شوید.</p>')+'<p id="rating-status" class="section-help"></p></section><section class="detail-section"><h3>نظرات کاربران</h3><div class="comment-list">'+((f.comments||[]).length?f.comments.map(c=>'<div class="comment-item"><strong>'+esc(c.display_name||'کاربر')+'</strong><time>'+esc(c.created_at)+'</time><p>'+esc(c.body)+'</p></div>').join(''):'<p class="detail-copy">هنوز نظری برای این فیلم ثبت نشده است.</p>')+'</div>'+(me?.authenticated?'<form id="public-comment-form" class="comment-form"><label for="public-comment-body">نظر شما</label><textarea id="public-comment-body" class="field" rows="4" maxlength="2000" minlength="3" required placeholder="نظر خود را درباره فیلم بنویسید..."></textarea><button class="btn primary" type="submit">ارسال نظر</button><span id="comment-status" class="section-help">نظر شما پس از تأیید مدیر نمایش داده می‌شود.</span></form>':'<p class="section-help">برای ثبت نظر با حساب GitHub وارد شوید.</p>')+'</section></article>';
  const detailArticle=$('#film-detail-content .detail-panel');

  if(detailArticle && (f.links||[]).length){
   const player=document.createElement('section');
   player.className='detail-section cinema-player';
   player.dataset.filmPlayer=String(f.id);
   player.innerHTML='<div class="player-heading"><div><h3>تماشای آنلاین</h3><p class="section-help">کیفیت دلخواهت را انتخاب کن؛ پخش از مسیر امن و مخصوص اعضا انجام می‌شود.</p></div><span class="player-status" data-player-status>آماده پخش</span></div><div class="player-shell"><video class="movie-video" controls playsinline preload="metadata" poster="'+esc(images.find(x=>x.is_primary)?.url||images[0]?.url||'')+'"></video><div class="player-message" data-player-message>برای شروع، یکی از کیفیت‌ها را انتخاب کن.</div></div><p class="player-footnote">پخش مستقیم به فرمت فایل و پشتیبانی مرورگر بستگی دارد؛ اگر MKV در مرورگرت پخش نشد، از دکمه دریافت فایل استفاده کن.</p>';
   const synopsisSection=Array.from(detailArticle.querySelectorAll('.detail-section')).find(section=>section.querySelector('h3')?.textContent?.trim()==='خلاصه داستان');
   if(synopsisSection)synopsisSection.insertAdjacentElement('beforebegin',player);else detailArticle.append(player);
   const linksSection=Array.from(detailArticle.querySelectorAll('.detail-section')).find(section=>section.querySelector('h3')?.textContent?.trim()==='لینک‌های فیلم');
   const linksGrid=linksSection?.querySelector('.detail-links');
   if(linksGrid){
    linksGrid.classList.add('quality-options');
    linksGrid.innerHTML=f.links.map(link=>{
     const ext=(String(link.url||'').split('?')[0].split('.').pop()||'FILE').toUpperCase();
     const audio=link.audio_type==='dubbed'?'دوبله فارسی':'زبان اصلی';
     return '<div class="quality-card"><div class="quality-info"><strong>'+esc(link.quality)+'</strong><span>'+esc(link.title)+'</span><div class="quality-tags"><span class="quality-tag">'+audio+'</span><span class="quality-tag">'+esc(ext)+'</span></div></div><div class="quality-actions"><button type="button" class="btn primary quality-play" data-play-url="/api/v1/films/'+f.id+'/stream/'+link.id+'">▶ تماشا</button><a class="btn outline quality-download" href="/api/v1/films/'+f.id+'/stream/'+link.id+'?download=1" target="_blank" rel="noopener" download>↓ دریافت فایل</a></div></div>';
    }).join('');
   }
  }

  if(detailArticle){
   const dnaFacts=[];
   const addDnaFact=(label,value)=>{if(value!==undefined&&value!==null&&String(value).trim()!=='')dnaFacts.push({label,value:String(value)})};
   const year=Number(f.release_year);
   addDnaFact('ژانرهای ثبت‌شده',(f.genres||[]).join('، '));
   if(Number.isFinite(year)&&year>0)addDnaFact('دهه انتشار',Math.floor(year/10)*10+' میلادی');
   if(Number.isFinite(Number(f.runtime_minutes))&&Number(f.runtime_minutes)>0){const mins=Number(f.runtime_minutes);addDnaFact('مدت زمان',Math.floor(mins/60)+' ساعت و '+(mins%60)+' دقیقه')}
   addDnaFact('کشور سازنده',f.country);
   addDnaFact('کارگردان',f.director);
   addDnaFact('بازیگران',(f.actors||[]).slice(0,5).join('، '));
   if(Number.isFinite(Number(f.imdb_rating)))addDnaFact('امتیاز IMDb',Number(f.imdb_rating).toFixed(1)+'/10');
   if(awards.length)addDnaFact('جوایز ثبت‌شده',awards.length+' مورد');
   const dna=document.createElement('section');
   dna.className='detail-section movie-dna';
   dna.innerHTML='<div class="movie-dna-heading"><div><h3>Movie DNA | شناسنامه سینمایی</h3><p class="section-help">نمایه‌ای از ویژگی‌های ثبت‌شده این فیلم؛ بدون حدس درباره داستان یا فضای آن.</p></div><span class="movie-dna-mark">DNA</span></div><div class="movie-dna-grid">'+(dnaFacts.length?dnaFacts.map(fact=>'<div class="movie-dna-fact"><span>'+esc(fact.label)+'</span><strong>'+esc(fact.value)+'</strong></div>').join(''):'<p class="detail-copy">اطلاعات کافی برای ساخت شناسنامه ثبت نشده است.</p>')+'</div>';
   detailArticle.querySelector('.detail-header')?.insertAdjacentElement('afterend',dna);
  }

  if(detailArticle){
   const personalTools=document.createElement('section');
   personalTools.className='detail-section film-personal-tools';
   personalTools.innerHTML='<div class="film-personal-tools-heading"><div><h3>مدیریت شخصی فیلم</h3><p class="section-help">وضعیت تماشا و مجموعه‌های دلخواهت را از این قسمت مدیریت کن.</p></div></div>';
   const watchlistBar=document.createElement('div');
   watchlistBar.className='detail-personal-action detail-watchlist-action';
   watchlistBar.innerHTML='<div class="detail-action-label"><i data-lucide="bookmark-check"></i><div><strong>وضعیت فیلم</strong><span>با انتخاب هر آیکون، وضعیت ذخیره می‌شود.</span></div></div><div class="watch-status-picker detail-watch-status" id="watchlist-status-picker" role="group" aria-label="وضعیت فیلم">'+[['planned','bookmark','می‌خواهم ببینم'],['watched','check-circle','تماشا کرده‌ام'],['never','eye-off','دیگر پیشنهاد نده']].map(([value,icon,label])=>'<button type="button" class="watch-status-option" data-detail-status="'+value+'" title="'+label+'" aria-label="'+label+'" aria-pressed="false"><i data-lucide="'+icon+'"></i></button>').join('')+'</div><button id="watchlist-favorite" class="btn light icon-only-action" type="button" title="مورد علاقه" aria-label="مورد علاقه" aria-pressed="false" hidden><i data-lucide="star"></i></button><button id="watchlist-remove" class="btn light icon-only-action" type="button" title="حذف از فهرست شخصی" aria-label="حذف از فهرست شخصی" hidden><i data-lucide="x"></i></button><span id="watchlist-message" class="section-help" aria-live="polite"></span>';
   const collectionBar=document.createElement('div');
   collectionBar.className='detail-personal-action detail-collection-action';
   collectionBar.innerHTML='<div class="detail-action-label"><i data-lucide="folder-plus"></i><div><strong>مجموعه‌های من</strong><span>فیلم را به یکی از مجموعه‌های موضوعی خودت اضافه کن.</span></div></div><button id="film-collection-open" class="btn light" type="button"><i data-lucide="folder-plus"></i><span>افزودن به مجموعه</span></button><div id="film-collection-picker" class="collection-picker" hidden><div class="collection-picker-row"><select id="film-collection-select" class="field" aria-label="انتخاب مجموعه"><option value="">انتخاب مجموعه...</option></select><button id="film-collection-add" class="btn primary" type="button"><i data-lucide="plus"></i><span>افزودن فیلم</span></button></div><form id="film-collection-create-form" class="collection-inline-create"><input class="field" name="title" maxlength="100" required placeholder="نام مجموعه جدید؛ مثلاً فیلم‌های آخر هفته"><button class="btn light" type="submit"><i data-lucide="folder-plus"></i><span>ساخت مجموعه و افزودن فیلم</span></button></form></div><span id="film-collection-message" class="section-help" aria-live="polite"></span>';
   personalTools.append(watchlistBar,collectionBar);
   const personalToolsAnchor=detailArticle.querySelector('.movie-dna')||detailArticle.querySelector('.detail-header');
   if(personalToolsAnchor)personalToolsAnchor.insertAdjacentElement('afterend',personalTools);else detailArticle.prepend(personalTools);

   const collectionSelect=collectionBar.querySelector('#film-collection-select'),collectionAdd=collectionBar.querySelector('#film-collection-add'),collectionMessage=collectionBar.querySelector('#film-collection-message'),collectionPicker=collectionBar.querySelector('#film-collection-picker'),collectionOpen=collectionBar.querySelector('#film-collection-open'),collectionCreateForm=collectionBar.querySelector('#film-collection-create-form');
   const refreshCollectionChoices=()=>{collectionSelect.innerHTML='<option value="">انتخاب مجموعه...</option>'+userCollections.map(item=>'<option value="'+item.id+'">'+esc(item.title)+(item.is_public?' · عمومی':' · خصوصی')+'</option>').join('');};
   if(me?.authenticated){await loadMyCollections();refreshCollectionChoices();}
   collectionOpen.onclick=()=>{if(!me?.authenticated){login.showModal();return}collectionPicker.hidden=!collectionPicker.hidden;if(!collectionPicker.hidden){refreshCollectionChoices();collectionSelect.focus();}};
   collectionAdd.onclick=async()=>{
    if(!me?.authenticated){login.showModal();return}
    if(!collectionSelect.value){collectionMessage.textContent='ابتدا یک مجموعه انتخاب کن یا از فرم پایین مجموعه جدید بساز.';return}
    collectionAdd.disabled=true;collectionMessage.textContent='در حال افزودن فیلم...';
    try{const response=await fetch('/api/collections/'+encodeURIComponent(collectionSelect.value)+'/films',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({film_id:Number(id)})});const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||'افزودن فیلم ناموفق بود');collectionMessage.textContent='فیلم به مجموعه اضافه شد.';await loadMyCollections();refreshCollectionChoices();}
    catch(error){collectionMessage.textContent=error.message}finally{collectionAdd.disabled=false}
   };
   collectionCreateForm.onsubmit=async event=>{
    event.preventDefault();if(!me?.authenticated){login.showModal();return}
    const button=collectionCreateForm.querySelector('button[type="submit"]'),title=String(new FormData(collectionCreateForm).get('title')||'').trim();
    if(!title)return;button.disabled=true;collectionMessage.textContent='در حال ساخت مجموعه...';
    try{
     const response=await fetch('/api/collections',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({title,is_public:false})}),result=await response.json().catch(()=>({}));
     if(!response.ok)throw new Error(result.error||'ساخت مجموعه ناموفق بود');
     await loadMyCollections();refreshCollectionChoices();collectionSelect.value=String(result.collection?.id||'');
     if(!collectionSelect.value)throw new Error('مجموعه ساخته شد، اما انتخاب آن ممکن نشد. فهرست را تازه‌سازی کن.');
     const addResponse=await fetch('/api/collections/'+encodeURIComponent(collectionSelect.value)+'/films',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({film_id:Number(id)})}),addResult=await addResponse.json().catch(()=>({}));
     if(!addResponse.ok)throw new Error(addResult.error||'مجموعه ساخته شد، اما افزودن فیلم ناموفق بود.');
     collectionCreateForm.reset();collectionMessage.textContent='مجموعه ساخته شد و فیلم به آن اضافه شد.';
     await loadMyCollections();refreshCollectionChoices();
    }catch(error){collectionMessage.textContent=error.message}finally{button.disabled=false}
   };

   const watchlistRemoveButton=watchlistBar.querySelector('#watchlist-remove'),watchlistMessage=watchlistBar.querySelector('#watchlist-message'),statusPicker=watchlistBar.querySelector('#watchlist-status-picker');
   let savedToWatchlist=false,currentWatchStatus='planned',isFavorite=false;
   const favoriteButton=watchlistBar.querySelector('#watchlist-favorite');
   const paintFavorite=()=>{favoriteButton.hidden=!savedToWatchlist||currentWatchStatus!=='watched';favoriteButton.classList.toggle('is-favorite',isFavorite);favoriteButton.setAttribute('aria-pressed',String(isFavorite));favoriteButton.title=isFavorite?'حذف از علاقه‌مندی‌ها':'افزودن به علاقه‌مندی‌ها';favoriteButton.setAttribute('aria-label',favoriteButton.title)};
   const paintWatchStatus=()=>statusPicker.querySelectorAll('[data-detail-status]').forEach(button=>{const active=savedToWatchlist&&button.dataset.detailStatus===currentWatchStatus;button.classList.toggle('is-active',active);button.setAttribute('aria-pressed',String(active))});
   const updateFavoriteVisibility=()=>{if(currentWatchStatus!=='watched')isFavorite=false;paintFavorite()};
   const saveWatchStatus=async nextStatus=>{
    if(!me?.authenticated){login.showModal();return}
    statusPicker.querySelectorAll('button').forEach(button=>button.disabled=true);watchlistMessage.textContent='در حال ذخیره...';
    try{const response=await fetch('/api/watchlist/'+encodeURIComponent(id),{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({status:nextStatus})});const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||'ذخیره فهرست ناموفق بود');savedToWatchlist=true;currentWatchStatus=nextStatus;if(nextStatus!=='watched')isFavorite=false;watchlistRemoveButton.hidden=false;watchlistMessage.textContent='وضعیت فیلم ذخیره شد.';paintWatchStatus();updateFavoriteVisibility();await loadMyWatchlist()}
    catch(error){watchlistMessage.textContent=error.message}
    finally{statusPicker.querySelectorAll('button').forEach(button=>button.disabled=false)}
   };
   statusPicker.addEventListener('click',event=>{const button=event.target.closest('[data-detail-status]');if(button)saveWatchStatus(button.dataset.detailStatus)});
   if(!me?.authenticated){watchlistRemoveButton.hidden=true;watchlistMessage.textContent='برای ذخیره وضعیت، وارد حساب کاربری شو.'}
   else{
    try{const stateResponse=await fetch('/api/watchlist/'+encodeURIComponent(id));const state=await stateResponse.json();if(!stateResponse.ok)throw new Error(state.error||'وضعیت فهرست دریافت نشد');savedToWatchlist=state.saved;if(state.status)currentWatchStatus=state.status;isFavorite=!!state.is_favorite;watchlistRemoveButton.hidden=!savedToWatchlist;paintWatchStatus();updateFavoriteVisibility()}
    catch(error){watchlistMessage.textContent=error.message}
   }
   favoriteButton.onclick=async()=>{
    if(!savedToWatchlist||currentWatchStatus!=='watched')return;
    favoriteButton.disabled=true;watchlistMessage.textContent='در حال ذخیره علاقه‌مندی...';
    try{const response=await fetch('/api/watchlist/'+encodeURIComponent(id),{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({is_favorite:!isFavorite})});const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||'ذخیره علاقه‌مندی ناموفق بود');isFavorite=!!result.is_favorite||!isFavorite;paintFavorite();watchlistMessage.textContent=isFavorite?'به علاقه‌مندی‌ها اضافه شد.':'از علاقه‌مندی‌ها حذف شد.';await loadMyWatchlist()}
    catch(error){watchlistMessage.textContent=error.message}
    finally{favoriteButton.disabled=false}
   };
   watchlistRemoveButton.onclick=async()=>{
    watchlistRemoveButton.disabled=true;watchlistMessage.textContent='در حال حذف...';
    try{
     const response=await fetch('/api/watchlist/'+encodeURIComponent(id),{method:'DELETE'}),result=await response.json().catch(()=>({}));
     if(!response.ok)throw new Error(result.error||'حذف از فهرست ناموفق بود');
     savedToWatchlist=false;isFavorite=false;watchlistRemoveButton.hidden=true;paintWatchStatus();updateFavoriteVisibility();watchlistMessage.textContent='وضعیت فیلم از فهرست شخصی حذف شد.';await loadMyWatchlist();
    }catch(error){watchlistMessage.textContent=error.message}
    finally{watchlistRemoveButton.disabled=false}
   };
  }
  const similarSection=document.createElement('section');
  similarSection.className='detail-section';
  similarSection.innerHTML='<h3>فیلم‌های مشابه</h3><p class="section-help">آثاری با ژانر، بازیگران یا کارگردان مشترک</p><div class="cards" data-similar-films><div class="panel empty">در حال پیدا کردن فیلم‌های مشابه...</div></div>';
  $('#film-detail-content').append(similarSection);
  const similarHost=similarSection.querySelector('[data-similar-films]');
  try{
   const similarResponse=await fetch('/api/v1/films/'+encodeURIComponent(id)+'/similar');
   if(!similarResponse.ok)throw new Error('دریافت فیلم‌های مشابه ناموفق بود');
   const similarData=await similarResponse.json();
   similarHost.innerHTML=(similarData.items||[]).map(item=>'<article class="panel movie-card">'+(item.primary_image_url?'<a href="'+esc(filmUrl(item.id))+'" data-open-film="'+item.id+'"><img class="movie-poster" loading="lazy" src="'+esc(item.primary_image_url)+'" alt="'+esc(item.title_fa)+'"></a>':'')+'<h3><a href="'+esc(filmUrl(item.id))+'" data-open-film="'+item.id+'">'+esc(item.title_fa)+'</a></h3><div class="original">'+esc(item.title_original)+' · '+yearBadge(item.release_year)+'</div><div class="meta"><span class="rating">★ '+Number(item.imdb_rating).toFixed(1)+'/10</span> · '+esc((item.genres||[]).slice(0,2).join('، ')||'بدون ژانر')+'</div><div class="card-foot"><span class="subline">'+esc((item.actors||[]).slice(0,2).join('، '))+'</span></div></article>').join('')||'<div class="panel empty">فعلاً فیلم مشابهی در کتابخانه پیدا نشد.</div>';
   similarHost.addEventListener('click',event=>{const link=event.target.closest('[data-open-film]');if(!link)return;event.preventDefault();writePublicUrl(true,link.dataset.openFilm);loadPublic()});
  }catch(error){similarHost.innerHTML='<div class="panel empty">'+esc(error.message)+'</div>'}
  const ratingButton=$('#submit-film-rating');if(ratingButton)ratingButton.onclick=async()=>{const status=$('#rating-status');ratingButton.disabled=true;status.textContent='در حال ثبت امتیاز...';try{const rr=await fetch('/api/films/'+encodeURIComponent(id)+'/rating',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({rating:Number($('#user-film-rating').value)})}),rd=await rr.json();if(!rr.ok)throw new Error(rd.error||'ثبت امتیاز ناموفق بود');await loadFilmDetail(id)}catch(err){status.textContent=err.message}finally{ratingButton.disabled=false}};
   const commentForm=$('#public-comment-form');if(commentForm)commentForm.onsubmit=async e=>{e.preventDefault();const button=commentForm.querySelector('button'),status=$('#comment-status');button.disabled=true;status.textContent='در حال ارسال...';try{const cr=await fetch('/api/films/'+encodeURIComponent(id)+'/comments',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({body:$('#public-comment-body').value})}),cd=await cr.json();if(!cr.ok)throw new Error(cd.error||'ارسال نظر ناموفق بود');commentForm.reset();status.textContent=cd.message||'نظر شما ثبت شد.'}catch(err){status.textContent=err.message}finally{button.disabled=false}};
   $('#share-film').onclick=shareCurrentUrl;
 }catch(e){$('#film-detail-content').innerHTML='<div class="panel empty"><b>نمایش فیلم ممکن نیست</b>'+esc(e.message)+'</div>'}
}
function changePublicPage(page,push=true){publicPage=Math.max(1,Math.min(publicTotalPages,Number(page)||1));writePublicUrl(push);loadPublic()}
function paintCardBookmark(button,saved){button.classList.toggle('is-saved',saved);button.setAttribute('aria-pressed',String(saved));button.setAttribute('aria-label',saved?'حذف از فهرست «می‌خواهم ببینم»':'افزودن به فهرست «می‌خواهم ببینم»');button.title=saved?'حذف از فهرست «می‌خواهم ببینم»':'افزودن به فهرست «می‌خواهم ببینم»'}
function paintCardWatched(button,watched){
 button.classList.toggle('is-watched',watched);button.setAttribute('aria-pressed',String(watched));
 button.setAttribute('aria-label',watched?'حذف وضعیت تماشا شده':'علامت‌گذاری به‌عنوان تماشا شده');
 button.title=watched?'تماشا شده':'تماشا کرده‌ام';
}
async function toggleCardWatched(button){
 if(!me?.authenticated){login.showModal();return}
 const id=Number(button.dataset.cardWatched),watched=watchedWatchlistIds.has(id);button.disabled=true;
 try{
  const response=await fetch('/api/watchlist/'+encodeURIComponent(id),{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({status:watched?'planned':'watched'})});
  const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'ثبت وضعیت تماشا ناموفق بود');
  if(watched)watchedWatchlistIds.delete(id);else watchedWatchlistIds.add(id);
  document.querySelectorAll('[data-card-watched="'+id+'"]').forEach(item=>paintCardWatched(item,!watched));
  const status=$('#my-watchlist-status');if(status)status.textContent=watched?'وضعیت تماشا برداشته شد.':'فیلم به فهرست تماشا‌شده‌ها اضافه شد.';
  if(!$('#watchlist-view').classList.contains('hidden'))await loadMyWatchlist();
 }catch(error){alert(error.message)}finally{button.disabled=false}
}

async function toggleCardBookmark(button){
 if(!me?.authenticated){login.showModal();return}
 const id=Number(button.dataset.cardBookmark),saved=savedWatchlistIds.has(id);button.disabled=true;
 try{
  const response=await fetch('/api/watchlist/'+encodeURIComponent(id),saved?{method:'DELETE'}:{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({status:'planned'})});
  const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'ذخیره در فهرست «می‌خواهم ببینم» ناموفق بود');
  if(saved)savedWatchlistIds.delete(id);else savedWatchlistIds.add(id);paintCardBookmark(button,!saved);
  const status=$('#my-watchlist-status');if(status)status.textContent=saved?'فیلم از فهرست «می‌خواهم ببینم» حذف شد.':'فیلم به فهرست «می‌خواهم ببینم» اضافه شد.';
  if(!$('#watchlist-view').classList.contains('hidden'))await loadMyWatchlist();
 }catch(error){alert(error.message)}finally{button.disabled=false}
}
$('#public-films').addEventListener('click',e=>{const watched=e.target.closest('[data-card-watched]');if(watched){e.preventDefault();e.stopPropagation();toggleCardWatched(watched);return}const bookmark=e.target.closest('[data-card-bookmark]');if(bookmark){e.preventDefault();e.stopPropagation();toggleCardBookmark(bookmark);return}const a=e.target.closest('[data-open-film]');if(!a)return;e.preventDefault();writePublicUrl(true,a.dataset.openFilm);loadPublic()});
$('#detail-back').onclick=()=>{const p=currentPublicParams();const next=location.pathname+(p.toString()?'?'+p.toString():'');history.pushState({},'',next);loadPublic()};
$('#share-list').onclick=()=>{writePublicUrl(false);shareCurrentUrl()};
$('#public-prev').onclick=()=>changePublicPage(publicPage-1);
$('#public-next').onclick=()=>changePublicPage(publicPage+1);
$('#public-go').onclick=()=>changePublicPage($('#public-page-go').value);
$('#public-page-go').addEventListener('keydown',e=>{if(e.key==='Enter')changePublicPage($('#public-page-go').value)});
$('#public-page-size').onchange=()=>{publicPageSize=Number($('#public-page-size').value)||20;publicPage=1;writePublicUrl(true);loadPublic()};
let publicSearchTimer;
$('#public-q').addEventListener('input',()=>{publicPage=1;updateActiveFilterSummary();clearTimeout(publicSearchTimer);publicSearchTimer=setTimeout(()=>{writePublicUrl(false);loadPublic()},300)});
['public-year','public-genre','public-dub','public-sort'].forEach(id=>$('#'+id).addEventListener('change',()=>{publicPage=1;updateActiveFilterSummary();writePublicUrl(true);loadPublic()}));
 const advancedIds=['filter-title-fa','filter-title-original','filter-director','filter-actor','filter-country','filter-synopsis','filter-award','filter-link','filter-imdb-url','filter-runtime-min','filter-runtime-max','filter-year-from','filter-year-to','filter-rating-min','filter-rating-max'];
 const publicFilterIds=['public-q','public-year','public-genre','public-dub',...advancedIds];
 function updateActiveFilterSummary(){
  const count=publicFilterIds.filter(id=>String($('#'+id).value||'').trim()!=='').length;
  $('#active-filter-summary').textContent=count?fa(count)+' فیلتر فعال':'همه فیلم‌ها';
  $('#clear-all-filters').disabled=count===0;
 }
 advancedIds.forEach(id=>$('#'+id).addEventListener('input',()=>{publicPage=1;updateActiveFilterSummary();clearTimeout(publicSearchTimer);publicSearchTimer=setTimeout(()=>{if(!advancedFiltersValid())return;writePublicUrl(false);loadPublic()},300)}));
 $('#clear-advanced').onclick=()=>{advancedIds.forEach(id=>$('#'+id).value='');$('#advanced-filter').open=false;publicPage=1;updateActiveFilterSummary();writePublicUrl(true);loadPublic()};
 $('#clear-all-filters').onclick=()=>{publicFilterIds.forEach(id=>$('#'+id).value='');$('#public-sort').value='release_year_desc';$('#advanced-filter').open=false;publicPage=1;updateActiveFilterSummary();writePublicUrl(true);loadPublic()};
window.addEventListener('popstate',async()=>{const p=new URLSearchParams(location.search);if(p.get('view')==='admin'&&await refreshMe()){setView(true);await loadAdmin();const tab=adminTabs.includes(p.get('tab'))?p.get('tab'):'films';activateAdminTab(tab,false)}else{setView(false);await loadPublic()}});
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
 const p=new URLSearchParams({admin:'1',page:String(adminPage),pageSize:$('#page-size').value,q:$('#admin-q').value,year:queryYear,genre:queryGenre,dubbed:$('#admin-dub').value,sort:$('#admin-sort').value});$('#film-rows').innerHTML='<tr><td colspan="7">در حال دریافت اطلاعات...</td></tr>';try{const r=await fetch('/api/films?'+p);if(!r.ok)throw new Error((await r.json()).error||'دریافت اطلاعات ناموفق بود');const data=await r.json();const years=data.filters.years,genres=data.filters.genres;const y=urlState.get('view')==='admin'?(urlState.get('ayear')||''):$('#admin-year').value,g=urlState.get('view')==='admin'?(urlState.get('agenre')||''):$('#admin-genre').value;if(adminPage>data.totalPages){adminPage=data.totalPages;writeAdminUrl(false);return loadAdmin()}$('#admin-year').innerHTML='<option value="">همه سال‌ها</option>'+years.map(x=>'<option value="'+x+'">'+x+'</option>').join('');$('#admin-genre').innerHTML='<option value="">همه ژانرها</option>'+genres.map(x=>'<option>'+esc(x)+'</option>').join('');$('#admin-year').value=y;$('#admin-genre').value=g;$('#film-rows').innerHTML=data.items.map(f=>'<tr><td><input class="film-select" type="checkbox" value="'+f.id+'" aria-label="انتخاب فیلم"></td><td class="col-title"><div class="rowtitle">'+esc(f.title_fa)+'</div><div class="subline">'+esc(f.title_original)+'</div></td><td class="col-year">'+yearBadge(f.release_year)+'</td><td class="col-genre">'+esc(f.genres?.[0]||'—')+'</td><td class="col-rating">★ '+Number(f.imdb_rating).toFixed(1)+'</td><td class="col-dub">'+(f.dubbed_fa==='yes'?'<span class="dub-icon" title="دارد" aria-label="دارد">✓</span>':f.dubbed_fa==='no'?'<span class="dub-icon no" title="ندارد" aria-label="ندارد">×</span>':'<span class="dub-icon unknown" title="نامشخص" aria-label="نامشخص">؟</span>')+'</td><td class="col-actions"><div class="rowactions"><button class="smallbtn icon-only-action" style="background:#eef0ff;color:#4d5bd0" data-edit="'+f.id+'" title="ویرایش" aria-label="ویرایش">✎</button><button class="smallbtn danger icon-only-action" data-delete="'+f.id+'" title="حذف" aria-label="حذف">×</button></div></td></tr>').join('')||'<tr><td colspan="7" style="text-align:center;padding:35px;color:#758097">موردی پیدا نشد.</td></tr>';$('#select-all-films').checked=false;updateSelectedCount();const sortNow=$('#admin-sort').value;document.querySelectorAll('.sort-header').forEach(h=>{const key=h.dataset.sort,active=key==='year'?sortNow.startsWith('release_year_'):key==='rating'?sortNow.startsWith('imdb_rating_'):sortNow.startsWith('title_'),asc=key==='year'?sortNow==='release_year_asc':key==='rating'?sortNow==='imdb_rating_asc':sortNow==='title_asc';h.textContent=(key==='year'?'سال':key==='rating'?'IMDb':'عنوان فیلم')+(active?(asc?' ↑':' ↓'):' ↕');h.setAttribute('aria-sort',active?(asc?'ascending':'descending'):'none')});$('#page-info').textContent='نمایش '+fa(data.items.length)+' از '+fa(data.total)+' فیلم · صفحه '+fa(data.page)+' از '+fa(data.totalPages);$('#admin-page-go').value=String(data.page);writeAdminUrl(false);const pageStart=Math.max(1,data.page-2),pageEnd=Math.min(data.totalPages,data.page+2);$('#admin-page-go').max=String(data.totalPages);$('#page-buttons').innerHTML=Array.from({length:pageEnd-pageStart+1},(_,i)=>pageStart+i).map(n=>'<button class="pagebtn '+(n===data.page?'active':'')+'" data-page="'+n+'">'+fa(n)+'</button>').join('');}catch(e){$('#film-rows').innerHTML='<tr><td colspan="7">'+esc(e.message)+'</td></tr>'}}
document.querySelector('.table thead').addEventListener('click',e=>{const h=e.target.closest('[data-sort]');if(!h)return;const key=h.dataset.sort,current=$('#admin-sort').value;const next=key==='year'?(current==='release_year_desc'?'release_year_asc':'release_year_desc'):key==='rating'?(current==='imdb_rating_desc'?'imdb_rating_asc':'imdb_rating_desc'):(current==='title_asc'?'title_desc':'title_asc');$('#admin-sort').value=next;adminPage=1;writeAdminUrl(true);loadAdmin()});
$('#film-rows').onclick=async e=>{const edit=e.target.closest('[data-edit]'),del=e.target.closest('[data-delete]');if(edit)await openEdit(Number(edit.dataset.edit));if(del&&confirm('این فیلم حذف شود؟')){const r=await fetch('/api/films/'+del.dataset.delete,{method:'DELETE'});const d=await r.json();if(!r.ok)alert(d.error||'حذف ناموفق بود');else{await loadAdmin();await loadPublic()}}};
function selectedFilmIds(){return [...document.querySelectorAll('.film-select:checked')].map(x=>Number(x.value)).filter(Number.isSafeInteger)}
function updateSelectedCount(){$('#selected-count').textContent=fa(selectedFilmIds().length)+' فیلم انتخاب شده است.'}
$('#film-rows').addEventListener('change',e=>{if(e.target.matches('.film-select'))updateSelectedCount()});
$('#select-all-films').addEventListener('change',e=>{document.querySelectorAll('.film-select').forEach(x=>x.checked=e.target.checked);updateSelectedCount()});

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
async function openFilmLinks(){
 if(!editingId){$('#links-status').textContent='ابتدا یک فیلم موجود را برای ویرایش باز کنید.';return}
 const button=$('#manage-film-links');button.disabled=true;$('#links-status').textContent='در حال دریافت لینک‌ها...';
 try{const r=await fetch('/api/films/'+editingId+'/links',{cache:'no-store',credentials:'same-origin'}),data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(data.error||'دریافت لینک‌های فیلم ناموفق بود');if(!Array.isArray(data))throw new Error('پاسخ سرور برای لینک‌ها معتبر نیست');filmLinksCache=data;$('#film-links').innerHTML='';filmLinksCache.forEach(addLinkRow);$('#links-status').textContent='';linksModal.showModal()}
 catch(error){$('#links-status').textContent=error.message}
 finally{button.disabled=false}
}
$('#manage-film-links').addEventListener('click',openFilmLinks);
function collectLinks(){return [...document.querySelectorAll('#film-links .link-row')].map(r=>({title:r.querySelector('[data-link-title]').value.trim(),quality:r.querySelector('[data-link-quality]').value.trim(),audio_type:r.querySelector('[data-link-audio]').value,url:r.querySelector('[data-link-url]').value.trim()})).filter(x=>x.title||x.quality||x.url)}
function addAwardRow(award={}){const row=document.createElement('div');row.className='link-row award-row';row.innerHTML='<input class="field" data-award-name maxlength="120" list="award-suggestions" placeholder="نام جایزه / جشنواره" value="'+esc(award.name||'')+'"><input class="field" data-award-year type="text" inputmode="numeric" maxlength="4" minlength="4" pattern="[0-9]{4}" placeholder="سال" value="'+esc(award.year||'')+'"><input class="field" data-award-category maxlength="160" placeholder="بخش / عنوان جایزه" value="'+esc(award.category||'')+'"><button type="button" class="smallbtn danger" data-remove-award>حذف</button>';row.querySelector('[data-remove-award]').onclick=()=>row.remove();row.querySelector('[data-award-year]').addEventListener('input',e=>{e.target.value=e.target.value.replace(/[^0-9]/g,'').slice(0,4);e.target.setCustomValidity(uiValidAwardYear(e.target.value)?'':'سال جایزه باید چهار رقم و بین ۱۸۰۰ تا سال جاری باشد.')});row.querySelector('[data-award-name]').addEventListener('input',async e=>{const values=await suggest('award',e.target.value);$('#award-suggestions').innerHTML=values.map(x=>'<option value="'+esc(x)+'">').join('')});$('#film-awards').append(row)}
function collectAwards(){return [...document.querySelectorAll('#film-awards .award-row')].map(r=>({name:r.querySelector('[data-award-name]').value.trim(),year:Number(r.querySelector('[data-award-year]').value),category:r.querySelector('[data-award-category]').value.trim()})).filter(x=>x.name||x.year||x.category)}
$('#add-film-award').onclick=()=>addAwardRow();
async function openFilmAwards(){
 if(!editingId){$('#awards-status').textContent='ابتدا یک فیلم موجود را برای ویرایش باز کنید.';return}
 const button=$('#manage-film-awards');button.disabled=true;$('#awards-status').textContent='در حال دریافت جوایز...';
 try{const r=await fetch('/api/films/'+editingId+'/awards',{cache:'no-store',credentials:'same-origin'}),data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(data.error||'دریافت جوایز فیلم ناموفق بود');if(!Array.isArray(data))throw new Error('پاسخ سرور برای جوایز معتبر نیست');filmAwardsCache=data;$('#film-awards').innerHTML='';filmAwardsCache.forEach(addAwardRow);$('#awards-status').textContent='';awardsModal.showModal()}
 catch(error){$('#awards-status').textContent=error.message}
 finally{button.disabled=false}
}
$('#manage-film-awards').addEventListener('click',openFilmAwards);
function validateAwardRows(){let ok=true;document.querySelectorAll('#film-awards .award-row').forEach(row=>{const name=row.querySelector('[data-award-name]'),year=row.querySelector('[data-award-year]'),category=row.querySelector('[data-award-category]'),used=name.value.trim()||year.value.trim()||category.value.trim();name.setCustomValidity(used&&!name.value.trim()?'نام جایزه الزامی است.':'');year.setCustomValidity(used&&!uiValidAwardYear(year.value)?'سال جایزه باید چهار رقم و بین ۱۸۰۰ تا سال جاری باشد.':'');if(used&&(!name.value.trim()||!uiValidAwardYear(year.value)))ok=false});return ok&&$('#awards-form').reportValidity()}
$('#awards-form').onsubmit=async e=>{e.preventDefault();if(!editingId){$('#awards-status').textContent='شناسه فیلم مشخص نیست؛ پنجره را ببندید و ویرایش فیلم را دوباره باز کنید.';return}if(!validateAwardRows())return;const awards=collectAwards();$('#awards-save').disabled=true;$('#awards-status').textContent='در حال ذخیره جوایز...';try{const r=await fetch('/api/films/'+editingId+'/awards',{method:'PUT',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({awards})}),d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'ذخیره جوایز ناموفق بود (HTTP '+r.status+')');filmAwardsCache=awards;$('#awards-status').textContent='جوایز با موفقیت ذخیره شدند.';awardsModal.close()}catch(err){$('#awards-status').textContent=err.message}finally{$('#awards-save').disabled=false}};

function renderImageGallery(images=[]){$('#film-image-gallery').innerHTML=images.map(x=>'<div class="image-item"><img src="'+esc(x.url)+'" alt="'+esc(x.alt_text||'تصویر فیلم')+'"><input class="field image-alt" maxlength="200" data-image-alt="'+x.id+'" value="'+esc(x.alt_text||'')+'" placeholder="متن جایگزین تصویر"><input class="field image-sort" type="number" min="0" max="1000" data-image-sort="'+x.id+'" value="'+(x.sort_order??0)+'" aria-label="ترتیب تصویر"><div class="image-actions">'+(x.is_primary?'<button type="button" class="icon-only-action" disabled title="تصویر اصلی" aria-label="تصویر اصلی">★</button>':'<button type="button" class="icon-only-action" data-primary-image="'+x.id+'" title="انتخاب تصویر اصلی" aria-label="انتخاب تصویر اصلی">★</button>')+'<button type="button" class="icon-only-action" data-save-image="'+x.id+'" title="ذخیره تصویر" aria-label="ذخیره تصویر">✓</button><button type="button" class="icon-only-action" data-delete-image="'+x.id+'" title="حذف تصویر" aria-label="حذف تصویر">×</button></div></div>').join('');$('#film-image-gallery').querySelectorAll('[data-delete-image]').forEach(b=>b.onclick=async()=>{if(!confirm('این تصویر حذف شود؟'))return;const r=await fetch('/api/films/'+editingId+'/images/'+b.dataset.deleteImage,{method:'DELETE'});const d=await r.json();if(!r.ok)alert(d.error||'حذف تصویر ناموفق بود');else await reloadFilmImages()});$('#film-image-gallery').querySelectorAll('[data-primary-image]').forEach(b=>b.onclick=async()=>{const r=await fetch('/api/films/'+editingId+'/images/'+b.dataset.primaryImage+'/primary',{method:'PUT'});if(!r.ok)alert('تغییر تصویر اصلی انجام نشد');else await reloadFilmImages()});$('#film-image-gallery').querySelectorAll('[data-save-image]').forEach(b=>b.onclick=async()=>{const id=b.dataset.saveImage,input=$('[data-image-alt="'+id+'"]'),r=await fetch('/api/films/'+editingId+'/images/'+id,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({alt_text:input.value,sort_order:Number($('[data-image-sort="'+id+'"]').value)})}),d=await r.json().catch(()=>({}));if(!r.ok)alert(d.error||'ذخیره اطلاعات تصویر ناموفق بود');else{b.textContent='ذخیره شد';setTimeout(()=>b.textContent='ذخیره',1200)}})}
async function reloadFilmImages(){if(!editingId)return;const r=await fetch('/api/films/'+editingId);if(r.ok){const f=await r.json();renderImageGallery(f.images||[])}}
async function optimizeImageForSite(source){
 if(source.size>20*1024*1024)throw new Error('حجم فایل منبع نباید بیشتر از ۲۰ مگابایت باشد.');
 let bitmap;
 try{bitmap=await createImageBitmap(source)}catch{throw new Error('مرورگر نتوانست فایل تصویر را باز کند.')}
 let scale=Math.min(1,1200/bitmap.width,1800/bitmap.height);
 const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
 if(!context){bitmap.close?.();throw new Error('پردازش تصویر در این مرورگر پشتیبانی نمی‌شود.')}
 context.imageSmoothingEnabled=true;context.imageSmoothingQuality='high';
 let blob=null;
 for(let attempt=0;attempt<5;attempt++){
  const width=Math.max(1,Math.round(bitmap.width*scale)),height=Math.max(1,Math.round(bitmap.height*scale));
  canvas.width=width;canvas.height=height;context.drawImage(bitmap,0,0,width,height);
  blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',Math.max(0.5,0.82-attempt*0.08)));
  if(blob&&blob.type==='image/webp'&&blob.size<=1800000)break;
  scale*=0.85;
 }
 bitmap.close?.();
 if(!blob||blob.type!=='image/webp')throw new Error('تبدیل تصویر به WebP در این مرورگر پشتیبانی نمی‌شود.');
 if(blob.size>1800000)throw new Error('حجم تصویر پس از بهینه‌سازی باید حداکثر ۱.۸ مگابایت باشد.');
 return blob;
}
async function uploadOptimizedImage(filmId,source){
 const optimized=await optimizeImageForSite(source),file=new File([optimized],'movie-image.webp',{type:'image/webp'}),form=new FormData();form.append('file',file);
 const response=await fetch('/api/films/'+filmId+'/images',{method:'POST',body:form}),data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(data.error||'ذخیره تصویر ناموفق بود.');
}
async function uploadImageFromUrl(filmId,sourceUrl){
 const response=await fetch('/api/films/'+filmId+'/images/source',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url:sourceUrl})});
 if(!response.ok){const data=await response.json().catch(()=>({}));throw new Error(data.error||'دریافت تصویر از نشانی ناموفق بود.')}
 const source=await response.blob();await uploadOptimizedImage(filmId,source);
}
$('#film-images').addEventListener('change',e=>{pendingImages=[...e.target.files];$('#film-image-status').textContent=pendingImages.length+' فایل برای بهینه‌سازی و بارگذاری انتخاب شد.'});
$('#add-image-url').onclick=()=>{const field=$('#film-image-url'),value=field.value.trim();if(!value){$('#film-image-status').textContent='ابتدا نشانی تصویر را وارد کنید.';return}try{const url=new URL(value);if(!['http:','https:'].includes(url.protocol))throw new Error();pendingImageUrls.push(url.href);field.value='';$('#film-image-status').textContent=pendingImages.length+' فایل و '+pendingImageUrls.length+' نشانی تصویر در صف بارگذاری است.'}catch{$('#film-image-status').textContent='نشانی تصویر معتبر نیست.'}};

async function openEdit(id){editingId=id;tagValues={genres:[],actors:[]};pendingImages=[];pendingImageUrls=[];filmAwardsCache=[];$('#film-form').reset();$('#film-links').innerHTML='';$('#film-image-gallery').innerHTML='';$('#film-image-status').textContent='';filmLinksCache=[];$('#manage-film-links').disabled=!id;$('#manage-film-awards').disabled=!id;$('#film-modal-title').textContent=id?'ویرایش فیلم':'ثبت فیلم جدید';$('#film-save').textContent=id?'ذخیره تغییرات':'ثبت فیلم';$('#film-status').textContent='';if(id){const r=await fetch('/api/films/'+id);if(!r.ok){alert('دریافت اطلاعات فیلم ناموفق بود');return}const f=await r.json();for(const [k,v] of Object.entries({title_fa:f.title_fa,title_original:f.title_original,release_year:f.release_year,imdb_rating:f.imdb_rating,director:f.director,country:f.country,runtime_minutes:f.runtime_minutes,synopsis:f.synopsis,dubbed_fa:f.dubbed_fa,imdb_url:f.imdb_url,tmdb_id:f.tmdb_id,tmdb_vote_average:f.tmdb_vote_average,tmdb_vote_count:f.tmdb_vote_count}))if(v!==null&&v!==undefined)$('#film-form').elements[k].value=v;tagValues.genres=f.genres||[];tagValues.actors=f.actors||[];filmLinksCache=f.links||[];filmAwardsCache=f.awards||[];renderImageGallery(f.images||[])}renderTagEditor('genres');renderTagEditor('actors');filmModal.showModal()}
function validateLinkRows(){let ok=true;document.querySelectorAll('#film-links .link-row').forEach(row=>{const title=row.querySelector('[data-link-title]'),quality=row.querySelector('[data-link-quality]'),url=row.querySelector('[data-link-url]'),used=title.value.trim()||quality.value.trim()||url.value.trim();title.setCustomValidity(used&&!title.value.trim()?'عنوان لینک الزامی است.':'');quality.setCustomValidity(used&&!quality.value.trim()?'کیفیت لینک الزامی است.':'');url.setCustomValidity(used&&!url.value.trim()?'نشانی لینک الزامی است.':'');if(used&&(!title.value.trim()||!quality.value.trim()||!url.value.trim()||!url.checkValidity()))ok=false});return ok&&$('#links-form').reportValidity()}
$('#links-form').onsubmit=async e=>{e.preventDefault();if(!editingId){$('#links-status').textContent='شناسه فیلم مشخص نیست؛ پنجره را ببندید و ویرایش فیلم را دوباره باز کنید.';return}if(!validateLinkRows())return;const links=collectLinks();$('#links-save').disabled=true;$('#links-status').textContent='در حال ذخیره لینک‌ها...';try{const r=await fetch('/api/films/'+editingId+'/links',{method:'PUT',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({links})}),d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'ذخیره لینک‌ها ناموفق بود (HTTP '+r.status+')');filmLinksCache=links;$('#links-status').textContent='لینک‌ها با موفقیت ذخیره شدند.';linksModal.close()}catch(err){$('#links-status').textContent=err.message}finally{$('#links-save').disabled=false}};
function uiValidImdbRating(value){const raw=String(value??"").trim(),n=Number(raw);return raw!==""&&Number.isFinite(n)&&n>=1&&n<=10;}
function uiValidReleaseYear(value){const raw=String(value??"").trim(),year=Number(raw);return /^\d{4}$/.test(raw)&&year>=1895&&year<=2100;}
function uiValidAwardYear(value){const raw=String(value??"").trim(),year=Number(raw);return /^\d{4}$/.test(raw)&&year>=1800&&year<=new Date().getUTCFullYear();}
const yearField=$('#film-form [name=release_year]'),ratingField=$('#film-form [name=imdb_rating]');
yearField.addEventListener('input',()=>{yearField.value=yearField.value.replace(/[^0-9]/g,'').slice(0,4);yearField.setCustomValidity(uiValidReleaseYear(yearField.value)?"":"سال باید چهار رقم و بین ۱۸۹۵ تا ۲۱۰۰ باشد.")});
ratingField.addEventListener('input',()=>{let v=ratingField.value.replace(',','.').replace(/[^0-9.]/g,'');const dot=v.indexOf('.');if(dot>=0)v=v.slice(0,dot+1)+v.slice(dot+1).replace(/\./g,'');if(v.length>6)v=v.slice(0,6);ratingField.value=v;ratingField.setCustomValidity(uiValidImdbRating(v)?"":"امتیاز باید عددی بین ۱ تا ۱۰ باشد.")});
const advYearInputs=['filter-year-from','filter-year-to'];advYearInputs.forEach(id=>$('#'+id).addEventListener('input',e=>{e.target.value=e.target.value.replace(/[^0-9]/g,'').slice(0,4)}));
const advRuntimeInputs=['filter-runtime-min','filter-runtime-max'];advRuntimeInputs.forEach(id=>$('#'+id).addEventListener('input',e=>{e.target.value=e.target.value.replace(/[^0-9]/g,'').slice(0,3)}));
const advRatingInputs=['filter-rating-min','filter-rating-max'];advRatingInputs.forEach(id=>$('#'+id).addEventListener('input',e=>{let v=e.target.value.replace(',','.').replace(/[^0-9.]/g,'');const dot=v.indexOf('.');if(dot>=0)v=v.slice(0,dot+1)+v.slice(dot+1).replace(/\./g,'');e.target.value=v.slice(0,4)}));
function advancedFiltersValid(){const yf=$('#filter-year-from').value,yt=$('#filter-year-to').value,rf=$('#filter-rating-min').value,rt=$('#filter-rating-max').value,rm=$('#filter-runtime-min').value,rx=$('#filter-runtime-max').value;return (!yf||uiValidReleaseYear(yf))&&(!yt||uiValidReleaseYear(yt))&&(!rf||uiValidImdbRating(rf))&&(!rt||uiValidImdbRating(rt))&&(!rm||(Number.isInteger(Number(rm))&&Number(rm)>=1&&Number(rm)<=600))&&(!rx||(Number.isInteger(Number(rx))&&Number(rx)>=1&&Number(rx)<=600))&&(!yf||!yt||Number(yf)<=Number(yt))&&(!rf||!rt||Number(rf)<=Number(rt))&&(!rm||!rx||Number(rm)<=Number(rx))}
$('#film-form').onsubmit=async e=>{e.preventDefault();yearField.setCustomValidity(uiValidReleaseYear(yearField.value)?"":"سال باید چهار رقم و بین ۱۸۹۵ تا ۲۱۰۰ باشد.");ratingField.setCustomValidity(uiValidImdbRating(ratingField.value)?"":"امتیاز باید عددی بین ۱ تا ۱۰ باشد.");if(!e.target.reportValidity())return;const f=Object.fromEntries(new FormData(e.target));f.release_year=Number(f.release_year);f.imdb_rating=Number(f.imdb_rating);f.tmdb_id=f.tmdb_id?Number(f.tmdb_id):null;f.tmdb_vote_average=f.tmdb_vote_average!==""?Number(f.tmdb_vote_average):null;f.tmdb_vote_count=f.tmdb_vote_count!==""?Number(f.tmdb_vote_count):null;f.runtime_minutes=f.runtime_minutes?Number(f.runtime_minutes):null;f.genres=tagValues.genres;f.primary_genre=f.genres[0];f.actors=tagValues.actors;f.awards=filmAwardsCache;f.is_animation=false;const url=editingId?'/api/films/'+editingId:'/api/films';$('#film-save').disabled=true;$('#film-status').textContent='در حال ذخیره...';try{const r=await fetch(url,{method:editingId?'PUT':'POST',headers:{'content-type':'application/json'},body:JSON.stringify(f)}),d=await r.json();if(!r.ok)throw new Error(d.error||'ذخیره انجام نشد');const savedId=editingId||d.id;editingId=savedId;$('#manage-film-links').disabled=false;$('#manage-film-awards').disabled=false;for(const file of pendingImages){await uploadOptimizedImage(savedId,file);$('#film-image-status').textContent='در حال پردازش فایل‌های تصویر...'}for(const sourceUrl of pendingImageUrls){await uploadImageFromUrl(savedId,sourceUrl);$('#film-image-status').textContent='در حال دریافت و پردازش تصاویر پیوندشده...'}pendingImages=[];pendingImageUrls=[];filmModal.close();await loadAdmin();await loadPublic()}catch(err){$('#film-status').textContent=err.message}finally{$('#film-save').disabled=false}};
async function loadAdminComments(){const host=$('#admin-comments');host.innerHTML='<div class="panel empty">در حال دریافت نظرات...</div>';try{const r=await fetch('/api/admin/comments?status='+encodeURIComponent($('#comment-status-filter').value));const data=await r.json();if(!r.ok)throw new Error(data.error||'دریافت نظرات ناموفق بود');host.innerHTML=data.map(c=>'<article class="panel comment-item"><div class="comment-head"><strong>'+esc(c.title_fa)+' · '+esc(c.title_original)+'</strong><span class="badge-status">'+(c.status==='pending'?'در انتظار بررسی':c.status==='approved'?'تأییدشده':'ردشده')+'</span></div><div class="subline">'+esc(c.display_name||'کاربر')+' · '+esc(c.created_at)+'</div><p>'+esc(c.body)+'</p><div class="comment-actions">'+(c.status!=='approved'?'<button class="btn primary" data-comment-action="approved" data-comment-id="'+c.id+'">تأیید</button>':'')+(c.status!=='rejected'?'<button class="btn light" data-comment-action="rejected" data-comment-id="'+c.id+'">رد</button>':'')+'<button class="btn danger" data-comment-delete="'+c.id+'">حذف</button></div></article>').join('')||'<div class="panel empty">نظری در این بخش وجود ندارد.</div>';}catch(e){host.innerHTML='<div class="panel empty">'+esc(e.message)+'</div>'}}
$('#comment-status-filter').addEventListener('change',loadAdminComments);
$('#admin-comments').addEventListener('click',async e=>{const action=e.target.closest('[data-comment-action]'),del=e.target.closest('[data-comment-delete]');if(!action&&!del)return;const id=action?.dataset.commentId||del?.dataset.commentDelete;if(del&&!confirm('این نظر حذف شود؟'))return;const r=await fetch('/api/admin/comments/'+id,{method:del?'DELETE':'PATCH',headers:{'content-type':'application/json'},body:del?undefined:JSON.stringify({status:action.dataset.commentAction})});const d=await r.json();if(!r.ok){alert(d.error||'عملیات انجام نشد');return}await loadAdminComments()});
async function loadStats(){const r=await fetch('/api/films?admin=1&page=1&pageSize=1');if(!r.ok)return;const d=await r.json();$('#stat-total').textContent=fa(d.total);$('#stat-rating').textContent=d.averageRating??'—';$('#stat-year').textContent=d.latestYear??'—'}

let pendingImportNew=[],importController=null,importCancelRequested=false;
async function adminJson(url,options={}){const r=await fetch(url,{credentials:'same-origin',...options}),d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'عملیات ناموفق بود (HTTP '+r.status+')');return d}
async function loadAdminTools(){await Promise.all([loadQuality(),loadEntities(),loadSiteSettings(),loadApiTokens()]);updateSelectedCount()}
async function loadSiteSettings(){
 const host=$('#site-settings-list'),status=$('#site-settings-status');
 host.textContent='در حال دریافت تنظیمات...';status.textContent='';
 try{
  const data=await adminJson('/api/admin/settings');
  const sourceLabel={cloudflare:'پیش‌فرض Cloudflare (منتقل‌شده به دیتابیس)',database:'تنظیم‌شده در دیتابیس',none:'تنظیم نشده'};
  host.innerHTML=data.settings.map(item=>'<div class="tool-setting tool-wide"><label>'+esc(item.label)+'<input class="field" type="'+(item.secret?'password':'text')+'" autocomplete="off" data-setting-key="'+esc(item.key)+'" maxlength="4096" placeholder="'+(item.configured?'برای تغییر، مقدار جدید را وارد کنید':'مقدار اختیاری؛ در صورت نیاز وارد کنید')+'"></label><small class="section-help">وضعیت: '+(item.configured?'تنظیم شده':'خالی')+' · منبع: '+sourceLabel[item.source]+'</small><label class="section-help"><input type="checkbox" data-reset-key="'+esc(item.key)+'"> حذف مقدار دیتابیس و بازگشت به پیش‌فرض Cloudflare</label></div>').join('');
 }catch(e){host.textContent=e.message}
}


async function loadApiTokens(){
 const host=$('#api-token-list'),status=$('#api-token-status');if(!host)return;
 host.textContent='در حال دریافت توکن‌ها...';
 try{
  const items=await adminJson('/api/tokens');
  host.innerHTML=items.length?items.map(item=>'<div class="tool-setting tool-wide"><strong>'+esc(item.name)+'</strong><p class="section-help">'+esc(item.token_prefix)+' · مجوزها: '+(item.scopes||[]).map(esc).join('، ')+' · انقضا: '+new Date(item.expires_at*1000).toLocaleDateString('fa-IR')+' · آخرین استفاده: '+(item.last_used_at?new Date(item.last_used_at*1000).toLocaleString('fa-IR'):'هنوز استفاده نشده')+' · '+(item.revoked_at?'لغوشده':'فعال')+'</p>'+(item.revoked_at?'':'<button class="btn danger" type="button" data-revoke-api-token="'+item.id+'">لغو توکن</button>')+'</div>').join(''):'هنوز توکنی ساخته نشده است.';
 }catch(e){host.textContent=e.message}
}
$('#api-token-form')?.addEventListener('submit',async e=>{
 e.preventDefault();const button=$('#api-token-create'),status=$('#api-token-status'),once=$('#api-token-once');
 const scopes=[...document.querySelectorAll('[data-api-scope]:checked')].map(x=>x.dataset.apiScope);
 button.disabled=true;once.classList.add('hidden');once.textContent='';status.textContent='در حال ساخت توکن...';
 try{
  const data=await adminJson('/api/tokens',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:$('#api-token-name').value.trim(),expiresInDays:Number($('#api-token-days').value),scopes})});
  once.innerHTML='<strong>توکن ساخته شد؛ فقط همین یک‌بار نمایش داده می‌شود.</strong><p class="section-help">آن را در محل امنی نگهداری کنید و در چت یا کد عمومی قرار ندهید.</p><code id="api-token-value"></code> <button class="btn light" type="button" id="api-token-copy">کپی</button>';
  $('#api-token-value').textContent=data.token;once.classList.remove('hidden');
  $('#api-token-copy').onclick=async()=>{try{await navigator.clipboard.writeText(data.token);status.textContent='توکن کپی شد.'}catch{status.textContent='کپی خودکار ممکن نیست؛ توکن را از کادر انتخاب کنید.'}};
  status.textContent='توکن با مجوزهای انتخاب‌شده ساخته شد.';$('#api-token-name').value='';await loadApiTokens();
 }catch(err){status.textContent=err.message}
 finally{button.disabled=false}
});
$('#api-token-list')?.addEventListener('click',async e=>{
 const button=e.target.closest('[data-revoke-api-token]');if(!button)return;
 if(!confirm('این توکن فوراً از دسترس خارج شود؟'))return;
 button.disabled=true;try{await adminJson('/api/tokens/'+button.dataset.revokeApiToken,{method:'DELETE'});$('#api-token-status').textContent='توکن لغو شد.';await loadApiTokens()}catch(err){$('#api-token-status').textContent=err.message;button.disabled=false}
});

$('#reload-site-settings').onclick=loadSiteSettings;
$('#save-site-settings').onclick=async()=>{
 const button=$('#save-site-settings'),status=$('#site-settings-status'),values={},resetKeys=[];
 document.querySelectorAll('[data-reset-key]:checked').forEach(input=>resetKeys.push(input.dataset.resetKey));
 document.querySelectorAll('[data-setting-key]').forEach(input=>{if(input.value.trim()&&!resetKeys.includes(input.dataset.settingKey))values[input.dataset.settingKey]=input.value.trim()});
 button.disabled=true;status.textContent='در حال ذخیره تنظیمات...';
 try{await adminJson('/api/admin/settings',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({values,resetKeys})});status.textContent='تنظیمات ذخیره شد.';await loadSiteSettings()}
 catch(e){status.textContent=e.message}
 finally{button.disabled=false}
};
let contentAutomationAutoStarted=false;
async function loadContentAutomation(){
 const status=$('#content-automation-status'),summary=$('#content-automation-summary'),items=$('#content-automation-items');
 if(!status||!summary||!items)return;
 status.textContent='در حال دریافت وضعیت...';
 try{
  const d=await adminJson('/api/admin/content-automation');
  summary.innerHTML='<div class="quality-grid"><div><b>'+fa(d.total)+'</b><small>کل فیلم‌ها</small></div><div><b>'+fa(d.reviewed)+'</b><small>بررسی‌شده و بدون نقص</small></div><div><b>'+fa(d.needs_attention)+'</b><small>نیازمند تکمیل یا تصمیم</small></div><div><b>'+fa(d.pending)+'</b><small>در صف بررسی محتوا</small></div></div><p class="section-help">تصاویر: '+fa(d.total-(d.images?.missing_images||0))+' فیلم دارای تصویر · '+fa(d.images?.pending||0)+' در صف دریافت · '+fa(d.images?.failed||0)+' ناموفق · '+fa(d.images?.not_found||0)+' بدون تطبیق TMDB · '+fa(d.images?.not_queued||0)+' خارج از صف</p>'+(d.images?.recent_errors?.length?'<p class="section-help">آخرین خطای دریافت تصویر ('+esc(d.images.recent_errors[0].title)+'): '+esc(d.images.recent_errors[0].message)+'</p>':'');
  const labels={title_fa:'عنوان فارسی',title_original:'عنوان اصلی',director:'کارگردان',country:'کشور',synopsis:'خلاصه داستان',genres:'ژانر',actors:'بازیگران',images:'تصویر',tmdb_id:'شناسه TMDB',dubbed_fa:'وضعیت دوبله'};
  items.innerHTML='<h4>مواردی که نیاز به رسیدگی دارند</h4>'+(d.items.length?d.items.map(x=>'<div class="tool-row"><strong>'+esc(x.title_fa||x.title_original)+'</strong> · '+yearBadge(x.release_year)+'<div class="section-help">'+x.issues.map(k=>esc(labels[k]||k)).join('، ')+'</div></div>').join(''):'<p class="section-help">موردی برای رسیدگی باقی نمانده است.</p>');
  status.textContent=(d.images?.pending||0)>0?'تعداد '+fa(d.images.pending)+' فیلم در صف است؛ پردازش خودکار به‌زودی شروع می‌شود.':'صف پردازش تصویر خالی است.';
  if((d.images?.pending||0)>0&&!contentAutomationAutoStarted){
   contentAutomationAutoStarted=true;
   setTimeout(()=>runContentAutomation(),500);
  }
 }catch(e){status.textContent=e.message}
}
async function runContentAutomation(){
 const button=$('#run-content-automation'),status=$('#content-automation-status');
 if(!button)return;
 button.disabled=true;
 let batches=0,completed=0,notFound=0,failed=0,reviewed=0,pending=null,paused=false;
 status.textContent='پردازش خودکار صف شروع شد؛ هر نوبت حداکثر ۱۰ فیلم بررسی می‌شود. این صفحه را باز نگه دارید.';
 try{
  while(batches<25){
   const result=await adminJson('/api/admin/content-automation/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({batchSize:10})});
   batches++;
   completed+=Number(result.images?.completed||0);
   notFound+=Number(result.images?.not_found||0);
   failed+=Number(result.images?.failed||0);
   reviewed+=Number(result.review?.processed||0);
   pending=Number(result.imageStatus?.pending??result.images?.remaining??0);
   status.textContent='بسته '+fa(batches)+' اجرا شد · تصاویر موفق '+fa(completed)+' · بدون تطبیق '+fa(notFound)+' · ناموفق '+fa(failed)+' · باقی‌مانده در صف '+fa(pending);
   if(pending===0)break;
   if(Number(result.images?.processed||0)===0){paused=true;break;}
   await new Promise(resolve=>setTimeout(resolve,800));
  }
  await loadQuality();
  if(pending===0){
   status.textContent='پردازش صف فعلی تمام شد. بسته‌ها: '+fa(batches)+' · بررسی محتوا: '+fa(reviewed)+' · تصاویر تکمیل‌شده: '+fa(completed)+' · بدون تطبیق TMDB: '+fa(notFound)+' · ناموفق: '+fa(failed)+'.';
  }else if(paused){
   status.textContent='پردازش موقتاً متوقف شد چون سرویس پاسخ قابل‌پردازش نداد. باقی‌مانده: '+fa(pending)+'؛ بعد از رفع محدودیت یا خطای موقت دوباره اجرا کنید.';
  }else{
   status.textContent='حد ایمنی اجرای این نوبت رسید. باقی‌مانده: '+fa(pending)+'؛ با اجرای دوباره، از ادامه صف پردازش می‌شود.';
  }
 }catch(e){
  try{await loadContentAutomation()}catch{}
  status.textContent='پردازش متوقف شد: '+e.message+' · برای ادامه، دوباره اجرا کنید.';
 }
 finally{button.disabled=false}
}
$('#run-content-automation')?.addEventListener('click',runContentAutomation);
$('#refresh-content-automation')?.addEventListener('click',loadContentAutomation);
async function loadQuality(){const host=$('#quality-summary');host.textContent='در حال بررسی...';try{const d=await adminJson('/api/admin/quality');host.innerHTML='<div class="quality-grid"><div><b>'+fa(d.total)+'</b><small>کل فیلم‌ها</small></div>'+Object.entries({director:'بدون کارگردان',genre:'بدون ژانر',actor:'بدون بازیگر',image:'بدون تصویر',synopsis:'بدون خلاصه داستان',country:'بدون کشور'}).map(([k,label])=>'<div><b>'+fa(d.missing[k])+'</b><small>'+label+'</small></div>').join('')+'</div>';$('#quality-duplicates').innerHTML='<h4>عنوان‌های مشکوک به تکرار</h4>'+(d.duplicateTitles.length?d.duplicateTitles.map(x=>'<div class="tool-row">'+esc(x.title)+' · '+yearBadge(x.release_year)+' · '+esc(x.ids)+'</div>').join(''):'<p class="section-help">تکرار مشکوکی پیدا نشد.</p>');$('#quality-errors').innerHTML='<h4>خطاهای اخیر سیستم</h4>'+(d.recentErrors.length?d.recentErrors.map(x=>'<div class="tool-row">'+esc(x.occurred_at)+' · '+esc(x.action)+'</div>').join(''):'<p class="section-help">خطای ثبت‌شده‌ای وجود ندارد.</p>');await loadContentAutomation()}catch(e){host.textContent=e.message}}
$('#refresh-quality').onclick=loadQuality;
function parseImportCsv(text){const rows=[];let row=[],field='',quoted=false;const source=String(text||'').replace(/^\uFEFF/,'');for(let i=0;i<source.length;i++){const ch=source[i];if(quoted){if(ch==='"'&&source[i+1]==='"'){field+='"';i++}else if(ch==='"')quoted=false;else field+=ch}else if(ch==='"'&&field==='')quoted=true;else if(ch===','){row.push(field);field=''}else if(ch==='\n'){row.push(field);rows.push(row);row=[];field=''}else if(ch!=='\r')field+=ch}if(field!==''||row.length){row.push(field);rows.push(row)}const headers=(rows.shift()||[]).map(x=>x.trim());return rows.filter(r=>r.some(x=>x.trim()!=='')).map(r=>{const item={};headers.forEach((key,i)=>{const value=r[i]??'';if(['genres','actors','links','awards'].includes(key)){try{item[key]=value?JSON.parse(value):[]}catch{item[key]=value.split('|').map(x=>x.trim()).filter(Boolean)}}else if(['release_year','imdb_rating','runtime_minutes'].includes(key)){item[key]=value===''?null:Number(value)}else if(!['id','director_id','is_animation','created_at','updated_at'].includes(key))item[key]=value===''?null:value});return item})}
$('#preview-import').onclick=async()=>{const file=$('#bulk-import-file').files[0];if(!file){$('#import-status').textContent='ابتدا فایل JSON را انتخاب کنید.';return}try{const raw=await file.text();let films;if(file.name.toLowerCase().endsWith('.csv'))films=parseImportCsv(raw);else{const parsed=JSON.parse(raw);films=Array.isArray(parsed)?parsed:parsed.films;}if(!Array.isArray(films)||!films.length)throw new Error('ساختار فایل باید آرایه‌ای از فیلم‌ها باشد.');pendingImportNew=[];importCancelRequested=false;importController=new AbortController();$('#preview-import').disabled=true;$('#commit-import').disabled=true;$('#cancel-import').disabled=false;$('#import-status').textContent='در حال بررسی '+fa(films.length)+' فیلم...';const rows=[];for(let i=0;i<films.length;i+=100){if(importCancelRequested)break;const part=films.slice(i,i+100),d=await adminJson('/api/admin/films/preview-import',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({films:part}),signal:importController.signal});rows.push(...d.rows.map(x=>({...x,index:x.index+i,film:part[x.index]})))}pendingImportNew=rows.filter(x=>x.status==='new').map(x=>x.film);$('#import-preview').textContent='کل: '+fa(rows.length)+'\nجدید: '+fa(pendingImportNew.length)+'\nتکراری: '+fa(rows.filter(x=>x.status==='duplicate').length)+'\nنامعتبر: '+fa(rows.filter(x=>x.status==='invalid').length)+'\n\n'+rows.filter(x=>x.status!=='new').slice(0,100).map(x=>(x.index+1)+'. '+x.title+' — '+x.status+' — '+(x.errors||[]).join('، ')).join('\n');$('#import-status').textContent=importCancelRequested?'پیش‌نمایش لغو شد.':('پیش‌نمایش تمام شد؛ '+fa(pendingImportNew.length)+' فیلم آماده ثبت است. تصاویر از JSON منتقل نمی‌شوند و باید جداگانه بارگذاری شوند.');$('#commit-import').disabled=!pendingImportNew.length||importCancelRequested}catch(e){$('#import-status').textContent=e.name==='AbortError'?'پیش‌نمایش لغو شد.':e.message}finally{$('#preview-import').disabled=false;$('#cancel-import').disabled=true;importController=null}};
$('#commit-import').onclick=async()=>{if(!pendingImportNew.length)return;if(!confirm('تعداد '+pendingImportNew.length+' فیلم جدید ثبت شود؟'))return;importCancelRequested=false;importController=new AbortController();$('#commit-import').disabled=true;$('#preview-import').disabled=true;$('#cancel-import').disabled=false;let created=0,errors=0;try{for(let i=0;i<pendingImportNew.length;i+=5){if(importCancelRequested)break;const d=await adminJson('/api/admin/films/import',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({films:pendingImportNew.slice(i,i+5)}),signal:importController.signal});created+=d.created;errors+=d.results.filter(x=>x.status!=='created').length;$('#import-status').textContent='ثبت '+fa(Math.min(i+5,pendingImportNew.length))+' از '+fa(pendingImportNew.length)+' · موفق '+fa(created)+' · ناموفق '+fa(errors)}pendingImportNew=[];await loadAdmin();await loadPublic();$('#import-status').textContent=(importCancelRequested?'عملیات متوقف شد. ':'عملیات پایان یافت. ')+'ثبت موفق: '+fa(created)+' · موارد ناموفق: '+fa(errors)}catch(e){$('#import-status').textContent=e.name==='AbortError'?'درخواست جاری لغو شد؛ ممکن است همان بسته کوچک در سرور کامل شده باشد.':'خطا: '+e.message}finally{$('#commit-import').disabled=true;$('#preview-import').disabled=false;$('#cancel-import').disabled=true;importController=null}};
$('#cancel-import').onclick=()=>{importCancelRequested=true;importController?.abort();$('#import-status').textContent='درخواست توقف ارسال شد؛ بسته در حال اجرا ممکن است کامل شود و بسته‌های بعدی ارسال نمی‌شوند.'};
$('#bulk-update').onclick=async()=>{const ids=selectedFilmIds(),changes={};if(!ids.length){alert('ابتدا فیلم‌ها را از جدول انتخاب کنید.');return}const country=$('#bulk-country').value.trim(),dub=$('#bulk-dub').value,year=$('#bulk-year').value.trim(),rating=$('#bulk-rating').value.trim(),synopsis=$('#bulk-synopsis').value.trim();if(country)changes.country=country;if(dub)changes.dubbed_fa=dub;if(year)changes.release_year=Number(year);if(rating)changes.imdb_rating=Number(rating.replace(',','.'));if(synopsis)changes.synopsis=synopsis;if(!Object.keys(changes).length){alert('حداقل یک فیلد برای تغییر وارد کنید.');return}try{const d=await adminJson('/api/admin/films/bulk',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({ids,changes})});$('#bulk-status').textContent='ویرایش شد: '+fa(d.updated)+' · شناسه‌های ناموجود: '+fa(d.missing.length);await loadAdmin();await loadQuality()}catch(e){$('#bulk-status').textContent=e.message}};
$('#bulk-delete').onclick=async()=>{const ids=selectedFilmIds();if(!ids.length){alert('ابتدا فیلم‌ها را از جدول انتخاب کنید.');return}if(!confirm('آیا '+ids.length+' فیلم انتخاب‌شده و تصاویر وابسته آن‌ها حذف شوند؟ این عملیات قابل بازگشت نیست.'))return;try{const d=await adminJson('/api/admin/films/bulk',{method:'DELETE',headers:{'content-type':'application/json'},body:JSON.stringify({ids})});$('#bulk-status').textContent='حذف شد: '+fa(d.deleted);await loadAdmin();await loadPublic();await loadQuality()}catch(e){$('#bulk-status').textContent=e.message}};
$('#check-links').onclick=async()=>{const b=$('#check-links');b.disabled=true;$('#media-check-status').textContent='در حال بررسی حداکثر ۳۰ لینک...';try{const d=await adminJson('/api/admin/links/check',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({ids:selectedFilmIds()})});$('#media-check-status').textContent='بررسی شد: '+fa(d.checked);$('#media-check-results').innerHTML=d.results.map(x=>'<div class="tool-row"><b>'+esc(x.title)+'</b> · '+esc(x.status)+' · '+esc(x.http_status||'—')+'<div class="subline">'+esc(x.url)+'</div></div>').join('')||'لینکی برای بررسی وجود ندارد.'}catch(e){$('#media-check-status').textContent=e.message}finally{b.disabled=false}};
$('#check-images').onclick=async()=>{const b=$('#check-images');b.disabled=true;$('#media-check-status').textContent='در حال بررسی اشیای ذخیره‌شده...';try{const d=await adminJson('/api/admin/images/audit');$('#media-check-status').textContent='بررسی شد: '+fa(d.checked)+' · سالم: '+fa(d.healthy)+' · مفقود: '+fa(d.missing.length);$('#media-check-results').innerHTML=d.missing.map(x=>'<div class="tool-row">'+esc(x.title_fa)+' · <a href="'+esc(x.url)+'" target="_blank" rel="noopener">تصویر مفقود</a></div>').join('')||'تصویر مفقودی پیدا نشد.'}catch(e){$('#media-check-status').textContent=e.message}finally{b.disabled=false}};
async function loadEntities(){const type=$('#entity-type').value,host=$('#entity-list');host.textContent='در حال بارگذاری...';try{const rows=await adminJson('/api/admin/entities?type='+encodeURIComponent(type));host.innerHTML=rows.map(x=>'<div class="entity-row"><div><b>'+esc(x.name)+'</b>'+(x.award_name?'<small>'+esc(x.award_name)+'</small>':'')+'<small>استفاده در '+fa(x.usage_count)+' مورد</small></div><div><button class="smallbtn" data-entity-edit="'+x.id+'" data-name="'+esc(x.name)+'">تغییر نام</button><button class="smallbtn danger" data-entity-delete="'+x.id+'" data-name="'+esc(x.name)+'">حذف</button></div></div>').join('')||'موردی وجود ندارد.'}catch(e){host.textContent=e.message}}
$('#load-entities').onclick=loadEntities;$('#entity-type').onchange=loadEntities;
$('#entity-list').onclick=async e=>{const edit=e.target.closest('[data-entity-edit]'),del=e.target.closest('[data-entity-delete]');if(!edit&&!del)return;const type=$('#entity-type').value,id=(edit||del).dataset[edit?'entityEdit':'entityDelete'],name=(edit||del).dataset.name;if(edit){const next=prompt('نام جدید را وارد کنید:',name);if(!next||next.trim()===name)return;try{await adminJson('/api/admin/entities/'+type+'/'+id,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({name:next.trim()})});await loadEntities()}catch(err){alert(err.message)}}else if(confirm('«'+name+'» حذف شود؟')){try{await adminJson('/api/admin/entities/'+type+'/'+id,{method:'DELETE'});await loadEntities()}catch(err){alert(err.message)}}};
$('#shared-collection-content').addEventListener('click',event=>{const watched=event.target.closest('[data-card-watched]');if(watched){event.preventDefault();event.stopPropagation();toggleCardWatched(watched);return}const bookmark=event.target.closest('[data-card-bookmark]');if(bookmark){event.preventDefault();event.stopPropagation();toggleCardBookmark(bookmark);return}});
async function loadSharedCollection(slug){
 const host=$('#shared-collection-content'),section=$('#shared-collection-view');
 section.classList.remove('hidden');
 $('#public-view').classList.add('hidden');$('#film-detail').classList.add('hidden');$('#my-watchlist')?.classList.add('hidden');$('#my-collections')?.classList.add('hidden');
 host.innerHTML='<div class="panel empty">در حال دریافت مجموعه...</div>';
 try{
  const response=await fetch('/api/public/collections/'+encodeURIComponent(slug),{cache:'no-store'}),data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||'این مجموعه عمومی در دسترس نیست.');
  const c=data.collection||{};
  document.title=(c.title||'مجموعه فیلم')+' | Movie Library';
  $('#shared-collection-title').textContent=c.title||'مجموعه فیلم';
  $('#shared-collection-description').textContent=c.description||'مجموعه‌ای از فیلم‌های منتخب';
  host.innerHTML=(c.films||[]).map(f=>'<article class="panel movie-card">'+renderMovieCardActions(f)+(f.primary_image_url?'<img class="movie-poster" loading="lazy" src="'+esc(f.primary_image_url)+'" alt="'+esc(f.title_fa)+'">':'')+'<h3>'+esc(f.title_fa)+'</h3><p>'+esc(f.title_original)+'</p><div class="meta">'+fa(f.release_year)+' · IMDb '+esc(f.imdb_rating??'—')+'</div><p class="section-help">'+esc((f.genres||[]).join('، '))+'</p><a class="btn light" href="/?film='+encodeURIComponent(f.id)+'">جزئیات فیلم</a></article>').join('')||'<div class="panel empty">هنوز فیلمی به این مجموعه اضافه نشده است.</div>';
 }catch(error){host.innerHTML='<div class="panel empty">'+esc(error.message)+'</div>'}
}

document.addEventListener('click',async event=>{
 const button=event.target.closest('[data-play-url]');
 if(!button)return;
 const section=button.closest('[data-film-player]'),video=section?.querySelector('.movie-video'),message=section?.querySelector('[data-player-message]'),status=section?.querySelector('[data-player-status]');
 if(!video||!section)return;
 section.querySelectorAll('.quality-play').forEach(item=>{item.classList.remove('is-selected');item.disabled=false;});
 button.classList.add('is-selected');button.disabled=true;
 if(message){message.hidden=false;message.textContent='در حال اتصال به منبع و آماده‌سازی پخش...';message.classList.remove('is-error');}
 if(status)status.textContent='در حال آماده‌سازی';
 video.onerror=()=>{
  if(message){message.hidden=false;message.textContent='این فرمت در مرورگر فعلی قابل پخش نیست یا میزبان پاسخ نمی‌دهد. می‌توانی فایل را با دکمه «دریافت فایل» باز کنی.';message.classList.add('is-error');}
  if(status)status.textContent='پخش ناموفق';
  button.disabled=false;
 };
 video.oncanplay=()=>{
  if(message)message.hidden=true;
  if(status)status.textContent='آماده تماشا';
  button.disabled=false;
 };
 video.src=button.dataset.playUrl;video.load();
 try{await video.play();}catch(error){
  if(video.error){video.onerror();}
  else{if(message){message.hidden=false;message.textContent='برای شروع پخش، دکمه Play داخل پلیر را بزن.';}if(status)status.textContent='آماده پخش';button.disabled=false;}
 }
});

async function start(){const shared=location.pathname.match(/^\/collections\/([A-Za-z0-9_-]{12,32})\/?$/);if(shared){await loadSharedCollection(shared[1]);return}const authError=new URLSearchParams(location.search).get('auth'),allowed=await refreshMe(),state=new URLSearchParams(location.search),adminView=allowed&&state.get('view')==='admin';setView(adminView);if(adminView){await loadAdmin();if(adminTabs.includes(state.get('tab'))){activateAdminTab(state.get('tab'),false)}}else{await loadPublic();await loadRecommendation();await loadMoodDiscovery();await loadMyWatchlist();await loadMyCollections()}if(authError){$('#login-error').textContent='ورود با GitHub ناموفق بود؛ دوباره تلاش کنید.';login.showModal();history.replaceState({},'',location.pathname)}}
start();
