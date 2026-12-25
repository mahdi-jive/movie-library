(function(){
'use strict';
const $=id=>document.getElementById(id);
const logBox=$('logs'), status=$('status'), player=$('player');
const log=msg=>{const line=new Date().toLocaleTimeString()+' | '+msg;if(logBox){logBox.textContent+=line+'\n';logBox.scrollTop=logBox.scrollHeight;}};
const setStatus=s=>{if(status)status.textContent=s;log('STATUS: '+s);};
const url=()=>$('custom').value.trim()||$('source').value;
window.addEventListener('error',e=>log('JS ERROR: '+(e.message||'unknown')+' @ '+(e.filename||'')+':'+(e.lineno||'')));
window.addEventListener('unhandledrejection',e=>log('PROMISE REJECTION: '+String(e.reason&&e.reason.stack||e.reason)));
log('اسکریپت عیب‌یابی اجرا شد؛ دکمه‌ها آماده‌اند.');
log('Custom element در شروع: '+(!!(window.customElements&&customElements.get('movi-player'))));
const lib=document.createElement('script');
lib.type='module';
lib.src='https://cdn.jsdelivr.net/npm/movi-player@0.4.1/dist/element.js';
lib.onload=()=>log('درخواست کتابخانه Movi-Player بارگذاری شد.');
lib.onerror=()=>{log('LIBRARY LOAD ERROR: بارگذاری Movi-Player از jsDelivr ناموفق بود.');setStatus('کتابخانه پلیر بارگذاری نشد؛ گزارش را بررسی کن.');};
document.head.appendChild(lib);
if(window.customElements)customElements.whenDefined('movi-player').then(()=>log('Custom element movi-player تعریف شد.')).catch(e=>log('تعریف custom element ناموفق: '+e));
$('play').addEventListener('click',()=>{
 log('کلیک «بارگذاری در پلیر» دریافت شد.');
 const src=url();
 try{const u=new URL(src);if(!/^https?:$/.test(u.protocol))throw Error('پروتکل نامعتبر');}
 catch(e){setStatus('آدرس معتبر نیست: '+e.message);return;}
 log('منبع انتخاب‌شده: '+src);
 log('وضعیت custom element: '+(!!(window.customElements&&customElements.get('movi-player'))));
 player.setAttribute('src',src);
 log('ویژگی src روی عنصر پلیر تنظیم شد.');
 if(typeof player.load==='function'){try{player.load();log('player.load() فراخوانی شد.');}catch(e){log('player.load() ERROR: '+e);}}
 setStatus('آدرس به پلیر داده شد؛ منتظر رویدادهای پلیر هستیم.');
});
$('check').addEventListener('click',async()=>{
 log('کلیک «تست CORS و Range» دریافت شد؛ درخواست bytes=0-0 شروع شد.');
 const src=url();setStatus('در حال بررسی سرور فایل...');
 try{
  const res=await fetch(src,{headers:{Range:'bytes=0-0'},mode:'cors'});
  log('HTTP '+res.status+' '+res.statusText);
  for(const h of ['content-type','content-length','content-range','accept-ranges','access-control-allow-origin'])log(h+': '+(res.headers.get(h)||'(قابل خواندن نیست/وجود ندارد)'));
  log('WebCodecs VideoDecoder: '+('VideoDecoder'in window));
  setStatus('پاسخ سرور: HTTP '+res.status+'؛ جزئیات در گزارش ثبت شد.');
  try{await res.body.cancel();}catch(e){}
 }catch(e){log('FETCH FAILED: '+(e.stack||e));setStatus('درخواست مرورگر ناموفق شد: '+e.message+'؛ گزارش را ببین.');}
});
$('copy').addEventListener('click',async()=>{
 log('کلیک «کپی گزارش» دریافت شد.');
 try{await navigator.clipboard.writeText(logBox.textContent);setStatus('گزارش کپی شد.');}
 catch(e){log('CLIPBOARD ERROR: '+e);setStatus('کپی خودکار نشد؛ متن گزارش را انتخاب و کپی کن.');}
});
$('clear').addEventListener('click',()=>{logBox.textContent='';log('گزارش پاک شد.');});
['error','loadedmetadata','loadeddata','canplay','canplaythrough','playing','waiting','stalled','abort','emptied','loadstart','progress','durationchange'].forEach(ev=>player.addEventListener(ev,e=>log('PLAYER EVENT: '+ev+(e.detail?' | '+JSON.stringify(e.detail):''))));
log('شنونده رویدادهای پلیر نصب شدند.');
})();