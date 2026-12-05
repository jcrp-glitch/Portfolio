/* Show the portfolio loading screen once per browser session. */
(() => {
  try {
    // The intro markup exists only on the public landing page. Avoid leaving
    // admin and error pages in the loader's overflow-locked state.
    if (location.pathname !== '/') return;
    if (sessionStorage.getItem('portfolio-intro-seen') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    sessionStorage.setItem('portfolio-intro-seen', '1');
    document.documentElement.classList.add('intro-loading');
  } catch {
    // Storage can be unavailable; the page remains usable without the loader.
  }
})();
