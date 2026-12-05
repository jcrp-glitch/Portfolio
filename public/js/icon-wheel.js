(() => {
  'use strict';

  const wheel = document.querySelector('[data-icon-wheel]');
  if (!wheel) return;

  const stage = wheel;
  const links = [...wheel.querySelectorAll('[data-wheel-link]')];
  const titles = [...wheel.querySelectorAll('[data-wheel-title]')];
  const counters = [...wheel.querySelectorAll('[data-wheel-counter]')];
  const toggle = wheel.querySelector('[data-wheel-toggle]');
  const toggleGlyph = wheel.querySelector('[data-wheel-toggle-glyph]');
  const pages = links.map((link) => link.dataset.wheelPage);
  const pageCount = pages.length;
  const degreesPerPage = 360 / pageCount;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let activeIndex = 0;
  let cumulativeAngle = 0;
  let scrollFrame = 0;
  let routeLockTimer = 0;
  let routeLock = false;

  function indexFromHash() {
    let id;
    try {
      id = decodeURIComponent(window.location.hash.slice(1));
    } catch {
      return -1;
    }
    if (!id) return -1;
    return pages.indexOf(id);
  }

  function indexFromScroll() {
    const threshold = window.innerHeight * 0.4;
    let current = 0;
    pages.forEach((id, index) => {
      const section = document.getElementById(id);
      if (section && section.getBoundingClientRect().top <= threshold) current = index;
    });
    return current;
  }

  function paintPage(index) {
    pages.forEach((id, pageIndex) => {
      const active = pageIndex === index;
      const link = links[pageIndex];
      link.classList.toggle('is-active', active);
      link.closest('.icon-wheel__node')?.classList.toggle('is-active', active);
      link.setAttribute('aria-label', `${link.textContent.trim() || link.getAttribute('aria-label').replace(/ page.*$/, '')} page${active ? ', current page' : ''}`);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
      link.tabIndex = 0;

      const title = titles.find((item) => item.dataset.wheelPage === id);
      const counter = counters.find((item) => item.dataset.wheelPage === id);
      if (title) {
        title.classList.toggle('is-active', active);
        title.setAttribute('aria-hidden', String(!active));
      }
      if (counter) {
        counter.classList.toggle('is-active', active);
        counter.setAttribute('aria-hidden', String(!active));
      }
    });
  }

  function setMobileExpanded(expanded, returnFocus = false) {
    if (!toggle) return;
    wheel.classList.toggle('is-expanded', expanded);
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.setAttribute('aria-label', expanded ? 'Close page navigation' : 'Open page navigation');
    if (toggleGlyph) toggleGlyph.textContent = expanded ? '×' : '+';
    if (!expanded && returnFocus) toggle.focus();
  }

  function setAngle(angle, animate = true) {
    if (!animate || reduceMotion.matches) {
      stage.classList.add('icon-wheel--no-motion');
      stage.style.setProperty('--wheel-angle', `${angle}deg`);
      stage.style.setProperty('--wheel-opposite-angle', `${-angle}deg`);
      requestAnimationFrame(() => stage.classList.remove('icon-wheel--no-motion'));
      return;
    }
    stage.style.setProperty('--wheel-angle', `${angle}deg`);
    stage.style.setProperty('--wheel-opposite-angle', `${-angle}deg`);
  }

  function updatePage(index, { animate = true } = {}) {
    if (index < 0 || index >= pageCount) return;
    if (index === activeIndex) {
      paintPage(index);
      return;
    }

    let steps = (index - activeIndex + pageCount) % pageCount;
    if (steps > pageCount / 2) steps -= pageCount;
    cumulativeAngle += steps * degreesPerPage;
    activeIndex = index;
    paintPage(index);
    setAngle(cumulativeAngle, animate);
  }

  function lockToRoute() {
    routeLock = true;
    window.clearTimeout(routeLockTimer);
    routeLockTimer = window.setTimeout(() => { routeLock = false; }, 900);
  }

  function activeRouteChanged() {
    const index = indexFromHash();
    if (index < 0) return;
    if (wheel.classList.contains('is-expanded')) setMobileExpanded(false);
    lockToRoute();
    updatePage(index);
  }

  function updateUrlForScroll(index) {
    const targetHash = `#${pages[index]}`;
    if (window.location.hash === targetHash) return;
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}${targetHash}`);
  }

  function onScroll() {
    if (scrollFrame) return;
    scrollFrame = window.requestAnimationFrame(() => {
      scrollFrame = 0;
      if (routeLock) {
        window.clearTimeout(routeLockTimer);
        routeLockTimer = window.setTimeout(() => { routeLock = false; }, 220);
        return;
      }
      const index = indexFromScroll();
      if (index !== activeIndex) {
        if (wheel.classList.contains('is-expanded')) setMobileExpanded(false);
        updatePage(index);
        updateUrlForScroll(index);
      }
    });
  }

  const firstIndex = indexFromHash();
  const initialIndex = pages.indexOf(wheel.dataset.wheelInitial);
  if (firstIndex >= 0) lockToRoute();
  activeIndex = firstIndex >= 0
    ? firstIndex
    : (window.scrollY > 0 ? indexFromScroll() : Math.max(0, initialIndex));
  cumulativeAngle = activeIndex * degreesPerPage;
  paintPage(activeIndex);
  setAngle(cumulativeAngle, false);
  wheel.setAttribute('data-wheel-ready', 'true');

  window.addEventListener('hashchange', activeRouteChanged);
  window.addEventListener('popstate', activeRouteChanged);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  toggle?.addEventListener('click', () => setMobileExpanded(!wheel.classList.contains('is-expanded')));
  wheel.addEventListener('focusin', (event) => {
    const link = event.target.closest?.('[data-wheel-link]');
    if (!link || wheel.classList.contains('is-expanded')) return;
    const linkRect = link.getBoundingClientRect();
    const wheelRect = wheel.getBoundingClientRect();
    if (linkRect.bottom > wheelRect.bottom + 1) setMobileExpanded(true);
  });
  document.addEventListener('pointerdown', (event) => {
    if (wheel.classList.contains('is-expanded') && !wheel.contains(event.target)) setMobileExpanded(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && wheel.classList.contains('is-expanded')) setMobileExpanded(false, true);
  });
  window.matchMedia('(min-width: 768px)').addEventListener?.('change', () => setMobileExpanded(false));
  reduceMotion.addEventListener?.('change', () => setAngle(cumulativeAngle, false));
})();
