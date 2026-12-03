/* Cross-page cinematic transition for every EJS page using the shared head.
   Modern browsers use the native cross-document View Transition API. Older
   browsers get a short fade-through fallback for same-origin page links. */
(() => {
  'use strict';
  const root = document.documentElement;
  const key = 'portfolio:page-transition';
  let nativeTransitions = false;
  try {
    nativeTransitions = 'onpageswap' in window && 'onpagereveal' in window;
  } catch { /* fallback to the lightweight link transition */ }

  let entering = false;
  try {
    entering = sessionStorage.getItem(key) === '1';
    if (entering) sessionStorage.removeItem(key);
  } catch { /* storage can be unavailable in private browsing */ }
  if (entering) root.classList.add('page-entering');

  const ready = () => {
    if (!entering) return;
    requestAnimationFrame(() => root.classList.add('page-entered'));
    const clean = (event) => {
      if (event.animationName !== 'page-arrive') return;
      root.classList.remove('page-entering', 'page-entered');
      root.removeEventListener('animationend', clean);
    };
    root.addEventListener('animationend', clean);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, { once: true });
  else ready();

  if (nativeTransitions || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (!link || link.hasAttribute('download') || link.target && link.target !== '_self') return;
    let destination;
    try { destination = new URL(link.href, location.href); } catch { return; }
    if (destination.origin !== location.origin || destination.href === location.href) return;
    if (destination.pathname === location.pathname && destination.search === location.search && destination.hash) return;
    event.preventDefault();
    root.classList.add('page-leaving');
    try { sessionStorage.setItem(key, '1'); } catch { /* transition still exits gracefully */ }
    setTimeout(() => location.assign(destination.href), 210);
  });
})();
