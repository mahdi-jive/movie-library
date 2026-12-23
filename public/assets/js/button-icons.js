(() => {
  const spriteUrl = '/assets/icons/lucide.svg';
  const ns = 'http://www.w3.org/2000/svg';
  const iconOnlySelectors = [
    ['#detail-back', 'arrow-right'],
    ['#public-prev', 'chevron-right'],
    ['#public-next', 'chevron-left']
  ];

  function createIcon(name, className = 'btn-icon') {
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '24');
    svg.setAttribute('height', '24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    if (className) svg.setAttribute('class', className);
    const use = document.createElementNS(ns, 'use');
    use.setAttribute('href', spriteUrl + '#' + name);
    svg.appendChild(use);
    return svg;
  }

  function render(root = document) {
    for (const [selector, name] of iconOnlySelectors) {
      root.querySelectorAll?.(selector).forEach(button => {
        if (button.querySelector('svg')) return;
        const label = button.getAttribute('aria-label') || button.getAttribute('title') || button.textContent.trim();
        button.replaceChildren(createIcon(name, 'icon-control-svg'));
        if (label) {
          button.setAttribute('aria-label', label);
          if (!button.hasAttribute('title')) button.setAttribute('title', label);
        }
      });
    }
    const nodes = [];
    if (root.matches?.('[data-lucide]')) nodes.push(root);
    root.querySelectorAll?.('[data-lucide]').forEach(node => nodes.push(node));
    for (const node of nodes) {
      const name = node.getAttribute('data-lucide');
      if (!name) continue;
      node.replaceWith(createIcon(name));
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
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();