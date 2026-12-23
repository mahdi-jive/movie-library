(() => {
  const iconOnlySelectors = [
    ['#recommendation-refresh', 'refresh-cw'],
    ['#watchlist-refresh', 'refresh-cw'],
    ['#sidebar-collapse', 'panel-left-close'],
    ['#sidebar-open', 'menu'],
    ['#detail-back', 'arrow-right'],
    ['#public-prev', 'chevron-right'],
    ['#public-next', 'chevron-left'],
    ['#public-go', 'arrow-left'],
    ['#admin-page-go-btn', 'arrow-left']
  ];
  function render(root = document) {
    for (const [selector, name] of iconOnlySelectors) {
      root.querySelectorAll?.(selector).forEach(button => {
        if (!button.querySelector('[data-lucide]')) {
          const icon = document.createElement('i');
          icon.dataset.lucide = name;
          icon.setAttribute('aria-hidden', 'true');
          button.prepend(icon);
        }
      });
    }
    if (window.lucide?.createIcons) {
      window.lucide.createIcons({ attrs: { 'stroke-width': 1.8 } });
    }
  }
  function start() {
    render();
    const observer = new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) render(node);
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('load', () => render(), { once: true });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();