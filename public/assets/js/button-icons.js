(() => {
  const iconRules = [
    [/جستجو|جستجوی|search/i, "⌕"], [/فیلتر|filter/i, "⏷"], [/مرتب|sort/i, "⇅"],
    [/ویرایش|edit/i, "✎"], [/حذف|پاک کردن|لغو توکن|delete|remove/i, "⌫"],
    [/بستن|انصراف|close|cancel/i, "×"], [/بازگشت|قبلی|back/i, "←"],
    [/علاقه|پسند|favorite|like/i, "♡"], [/بروزرسانی|به.?روزرسانی|تازه|refresh|بارگذاری مجدد/i, "↻"],
    [/افزودن|ثبت|ساخت|new|add|create/i, "+"], [/اشتراک.?گذاری|share/i, "↗"],
    [/ورود|login/i, "↪"], [/خروج|logout/i, "⇥"], [/ذخیره|save/i, "▣"],
    [/دانلود|download|خروجی/i, "↓"], [/آپلود|upload|انتخاب فایل/i, "↑"],
    [/تأیید|تایید|approve|اعمال/i, "✓"], [/رد|reject/i, "⊘"],
    [/اجر|شروع|run|بررسی|check|تست/i, "▶"], [/نمایش|مشاهده|view|جزئیات/i, "◉"],
    [/صفحه بعد|بعدی|next/i, "→"], [/برو/i, "↪"], [/کپی|copy/i, "▢"],
    [/پیشنهاد/i, "✦"], [/داشبورد|overview/i, "▦"], [/فیلم|کتابخانه/i, "▣"],
    [/نظر|comment/i, "▤"], [/داده|data/i, "▤"], [/کیفیت|quality/i, "✓"],
    [/تنظیم|setting/i, "⚙"], [/tmdb/i, "▣"]
  ];
  const iconOnly = ".rowactions .smallbtn, .image-actions button, .tag-chip button, button.close, .sidebar-icon-btn";
  function enhance(root) {
    const nodes = [];
    if (root.matches?.("button, a.btn")) nodes.push(root);
    root.querySelectorAll?.("button, a.btn").forEach(el => nodes.push(el));
    for (const el of nodes) {
      if (el.dataset.iconEnhanced || el.querySelector(".nav-icon,.btn-icon,.button-label")) continue;
      const label = (el.getAttribute("aria-label") || el.getAttribute("title") || el.textContent || "").replace(/\s+/g, " ").trim();
      if (!label || el.children.length) continue;
      const rule = iconRules.find(([pattern]) => pattern.test(label));
      if (!rule) continue;
      const icon = document.createElement("span");
      icon.className = "btn-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = rule[1];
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
  }
  function start() {
    enhance(document.body);
    const observer = new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (node.nodeType === 1) enhance(node);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();