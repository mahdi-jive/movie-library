(() => {
  const rules = [
    [/جستجو|جستجوی|search/i, "search"], [/فیلتر|filter/i, "filter"], [/مرتب|sort/i, "arrow-up-down"],
    [/ویرایش|edit/i, "pencil"], [/حذف|پاک کردن|لغو توکن|delete|remove/i, "trash-2"],
    [/بستن|انصراف|close|cancel/i, "x"], [/بازگشت|قبلی|back/i, "arrow-right"],
    [/علاقه|پسند|favorite|like/i, "heart"], [/بروزرسانی|به.?روزرسانی|تازه|refresh|بارگذاری مجدد/i, "refresh-cw"],
    [/افزودن|ثبت|ساخت|new|add|create/i, "plus"], [/اشتراک.?گذاری|share/i, "share-2"],
    [/ورود|login/i, "log-in"], [/خروج|logout/i, "log-out"], [/ذخیره|save/i, "save"],
    [/دانلود|download|خروجی/i, "download"], [/آپلود|upload|انتخاب فایل/i, "upload"],
    [/تأیید|تایید|approve|اعمال/i, "check"], [/رد کن|رد|reject/i, "skip-forward"],
    [/اجر|شروع|run|بررسی|check|تست/i, "play"], [/نمایش|مشاهده|view|جزئیات/i, "eye"],
    [/صفحه بعد|بعدی|next/i, "chevron-left"], [/برو/i, "arrow-left"], [/کپی|copy/i, "copy"],
    [/پیشنهاد/i, "sparkles"], [/داشبورد|overview/i, "layout-dashboard"], [/فیلم|کتابخانه/i, "clapperboard"],
    [/نظر|comment/i, "message-square"], [/داده|data/i, "database"], [/کیفیت|quality/i, "shield-check"],
    [/تنظیم|setting/i, "settings"], [/tmdb/i, "film"]
  ];
  const iconOnly = ".rowactions .smallbtn, .image-actions button, .tag-chip button, button.close, .sidebar-icon-btn";
  function enhance(root) {
    const nodes = [];
    if (root.matches?.("button, a.btn")) nodes.push(root);
    root.querySelectorAll?.("button, a.btn").forEach(el => nodes.push(el));
    for (const el of nodes) {
      if (el.dataset.iconEnhanced || el.querySelector(".nav-icon,.btn-icon,.button-label,[data-lucide]")) continue;
      const label = (el.getAttribute("aria-label") || el.getAttribute("title") || el.textContent || "").replace(/\s+/g, " ").trim();
      if (!label || el.children.length) continue;
      const rule = rules.find(([pattern]) => pattern.test(label));
      if (!rule) continue;
      const icon = document.createElement("i");
      icon.setAttribute("data-lucide", rule[1]);
      icon.setAttribute("aria-hidden", "true");
      icon.className = "btn-icon";
      const text = document.createElement("span");
      text.className = "button-label";
      text.textContent = label;
      el.replaceChildren(icon, text);
      el.dataset.iconEnhanced = "true";
      if (el.matches(iconOnly)) {
        el.classList.add("icon-only-action");
        if (!el.hasAttribute("aria-label")) el.setAttribute("aria-label", label);
        if (!el.hasAttribute("title")) el.setAttribute("title", label);
      }
    }
    if (window.lucide?.createIcons) window.lucide.createIcons({attrs:{ "stroke-width": 1.8 }});
  }
  function start() {
    enhance(document.body);
    const observer = new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (node.nodeType === 1) enhance(node);
      }
      if (window.lucide?.createIcons) window.lucide.createIcons({attrs:{ "stroke-width": 1.8 }});
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();