/* Show the portfolio loading screen once per browser session. */
(() => {
  try {
    if (sessionStorage.getItem('portfolio-intro-seen') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    sessionStorage.setItem('portfolio-intro-seen', '1');
    document.documentElement.classList.add('intro-loading');
  } catch {
    // Storage can be unavailable; the page remains usable without the loader.
  }
})();
