/* Public site interactions. Vanilla JS, no dependencies, CSP-safe (no inline code).
 *
 * Animation API (see src/styles/input.css):
 *   data-anim="up|down|left|right|zoom|blur|fade"   element animates in when scrolled into view
 *   data-delay="200"                                 extra delay in ms
 *   data-stagger="100" [data-cols="3"]               on a parent: children get 0, 100, 200... ms delays
 *   data-bar="85"                                    skill bar that fills to 85%
 *   data-counter="85" [data-suffix="%"]              number that counts up
 */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

  /* A tiny critically damped spring keeps pointer motion fluid without a
     framework, a per-frame layout read, or a dependency download. */
  const springTo = (element, target, render, stiffness = 180, damping = 25) => {
    let value = { ...target }, velocity = Object.fromEntries(Object.keys(target).map((key) => [key, 0]));
    let goal = { ...target }, frame = 0, last = 0;
    const tick = (time) => {
      const dt = Math.min((time - (last || time)) / 1000, 0.032);
      last = time;
      let moving = false;
      for (const key of Object.keys(goal)) {
        const acceleration = stiffness * (goal[key] - value[key]) - damping * velocity[key];
        velocity[key] += acceleration * dt;
        value[key] += velocity[key] * dt;
        if (Math.abs(goal[key] - value[key]) > 0.01 || Math.abs(velocity[key]) > 0.01) moving = true;
        else { value[key] = goal[key]; velocity[key] = 0; }
      }
      render(value);
      if (moving) frame = requestAnimationFrame(tick); else { frame = 0; last = 0; }
    };
    return (next) => {
      goal = { ...goal, ...next };
      if (!frame) frame = requestAnimationFrame(tick);
    };
  };

  /* First-visit loading screen. The session flag is set in the head before paint. */
  if (document.documentElement.classList.contains('intro-loading')) {
    const revealLanding = async () => {
      const portrait = $('.portrait-img');
      if (portrait && !portrait.complete) {
        await new Promise((resolve) => {
          portrait.addEventListener('load', resolve, { once: true });
          portrait.addEventListener('error', resolve, { once: true });
        });
      }
      if (portrait?.decode) { try { await portrait.decode(); } catch { /* show the fallback portrait */ } }
      if (document.fonts?.ready) await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 900))]);
      await new Promise((resolve) => setTimeout(resolve, 500));
      const loader = $('[data-intro-loader]');
      document.documentElement.classList.add('intro-revealing');
      document.documentElement.classList.remove('intro-loading');
      if (loader) {
        loader.classList.add('is-leaving');
        setTimeout(() => loader.remove(), 650);
      }
      setTimeout(() => document.documentElement.classList.remove('intro-revealing'), 1000);
    };
    revealLanding();
  }

  /* ---------- popup navigation drawer ---------- */
  const menuBtn = $('[data-menu-toggle]');
  const menu = $('#mobile-menu');
  const menuScrim = $('.nav-scrim');
  const menuClosers = $$('[data-menu-close]');
  function setMenu(open, returnFocus = false) {
    if (!menu || !menuBtn) return;
    menu.classList.toggle('is-open', open);
    if (menuScrim) menuScrim.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', String(!open));
    menu.inert = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    $('.i-open', menuBtn).classList.toggle('hidden', open);
    $('.i-close', menuBtn).classList.toggle('hidden', !open);
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) requestAnimationFrame(() => $('a[href^="#"]', menu)?.focus());
    else if (returnFocus) menuBtn.focus();
  }
  if (menuBtn && menu) {
    menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true', true));
    menuClosers.forEach((button) => button.addEventListener('click', () => setMenu(false, true)));
    menu.addEventListener('click', (e) => { if (e.target.closest('a[href^="#"]')) setMenu(false, true); });
    addEventListener('keydown', (e) => {
      if (menu.getAttribute('aria-hidden') === 'true') return;
      if (e.key === 'Escape') { setMenu(false, true); return; }
      if (e.key !== 'Tab') return;
      const focusable = $$('a[href], button:not([disabled])', menu);
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  /* ---------- scroll-triggered animations ---------- */
  $$('[data-delay]').forEach((el) => el.style.setProperty('--delay', el.dataset.delay + 'ms'));
  if (!reduce) {
    $$('[data-text-reveal]').forEach((heading) => {
      const label = heading.textContent.trim().replace(/\s+/g, ' ');
      heading.setAttribute('aria-label', label);
      const words = label.split(' ');
      let charIndex = 0;
      const spans = words.flatMap((word, i) => {
        const span = document.createElement('span');
        span.className = 'text-word';
        span.style.setProperty('--word-delay', `${i * 55}ms`);
        span.append(...Array.from(word, (character) => {
          const glyph = document.createElement('span');
          glyph.className = 'text-char';
          glyph.textContent = character;
          glyph.style.setProperty('--char-delay', `${Math.min(charIndex++, 34) * 14}ms`);
          return glyph;
        }));
        return i < words.length - 1 ? [span, document.createTextNode(' ')] : [span];
      });
      heading.replaceChildren(...spans);
    });
  }
  $$('[data-stagger]').forEach((parent) => {
    const step = Number(parent.dataset.stagger) || 100;
    const cols = Number(parent.dataset.cols) || 3; // delays restart each row so late rows do not wait long
    $$(':scope > [data-anim]', parent).forEach((el, i) => el.style.setProperty('--delay', (i % cols) * step + 'ms'));
  });

  function countUp(el) {
    const end = Number(el.dataset.counter) || 0;
    const suffix = el.dataset.suffix || '';
    if (reduce) { el.textContent = end + suffix; return; }
    const run = el._counterRun = (el._counterRun || 0) + 1;
    const t0 = performance.now();
    const dur = 1400;
    const tick = (t) => {
      if (el._counterRun !== run) return;
      const p = clamp((t - t0) / dur, 0, 1);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 4))) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    };
    el.textContent = '0' + suffix;
    requestAnimationFrame(tick);
  }

  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      const el = en.target;
      if (en.isIntersecting) {
        el.classList.add('is-in');
        if (el.hasAttribute('data-text-reveal')) el.classList.add('text-in');
        if (el.dataset.bar !== undefined) el.style.setProperty('--p', String(clamp(Number(el.dataset.bar) / 100, 0, 1)));
        if (el.dataset.counter !== undefined) countUp(el);
        io.unobserve(el);
      }
    }
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  $$('[data-anim], [data-bar], [data-counter], [data-text-reveal]').forEach((el) => io.observe(el));

  /* Magnetic buttons, pointer-following highlight, and layered card tilt. */
  if (!reduce && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const buttons = $$('.public-page .btn');
    buttons.forEach((button) => {
      const move = springTo(button, { x: 0, y: 0 }, ({ x, y }) => {
        button.style.setProperty('--mag-x', `${x.toFixed(2)}px`);
        button.style.setProperty('--mag-y', `${y.toFixed(2)}px`);
      }, 210, 27);
      button.addEventListener('pointermove', (event) => {
        const rect = button.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        move({ x: x * 6, y: y * 6 });
        button.classList.add('is-magnetic');
      });
      button.addEventListener('pointerleave', () => { move({ x: 0, y: 0 }); button.classList.remove('is-magnetic'); });
    });

    const hero = $('.hero');
    if (hero) {
      let queued = false, px = 0, py = 0;
      hero.addEventListener('pointermove', (event) => {
        px = event.clientX; py = event.clientY;
        if (!queued) { queued = true; requestAnimationFrame(() => {
          hero.style.setProperty('--spot-x', `${px}px`);
          hero.style.setProperty('--spot-y', `${py}px`);
          queued = false;
        }); }
      }, { passive: true });
    }

    $$('[data-project-card] .project').forEach((card) => {
      const tilt = springTo(card, { x: 0, y: 0 }, ({ x, y }) => {
        card.style.setProperty('--tilt-x', `${x.toFixed(2)}deg`);
        card.style.setProperty('--tilt-y', `${y.toFixed(2)}deg`);
      }, 150, 23);
      card.addEventListener('pointermove', (event) => {
        const r = card.getBoundingClientRect();
        tilt({ x: -((event.clientY - r.top) / r.height - .5) * 3.5, y: ((event.clientX - r.left) / r.width - .5) * 4.5 });
        card.style.setProperty('--spot-x', `${event.clientX - r.left}px`);
        card.style.setProperty('--spot-y', `${event.clientY - r.top}px`);
      }, { passive: true });
      card.addEventListener('pointerleave', () => tilt({ x: 0, y: 0 }));
    });
  }

  /* ---------- hero: headline words rise out of a mask ---------- */
  const hero = $('.hero');
  if (hero) {
    $$('.word-in', hero).forEach((w, i) => w.style.setProperty('--delay', 150 + i * 110 + 'ms'));
    const go = () => requestAnimationFrame(() => hero.classList.add('is-ready'));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go); else go();
    setTimeout(go, 1200); // safety net if fonts are slow
  }

  /* ---------- rotating typewriter words ---------- */
  const typer = $('[data-words]');
  if (typer) {
    const words = typer.dataset.words.split(',').map((w) => w.trim()).filter(Boolean);
    const out = $('.t', typer);
    if (reduce || words.length < 2) out.textContent = words[0] || '';
    else {
      let w = 0, c = 0, del = false;
      const tick = () => {
        const word = words[w];
        c += del ? -1 : 1;
        out.textContent = word.slice(0, c);
        let wait = del ? 35 : 80;
        if (!del && c === word.length) { del = true; wait = 1700; }
        else if (del && c === 0) { del = false; w = (w + 1) % words.length; wait = 350; }
        setTimeout(tick, wait);
      };
      tick();
    }
  }

  /* ---------- scroll: nav state, active link, progress bar, parallax, timeline ---------- */
  const nav = $('[data-nav] nav');
  const progress = $('.progress');
  const links = $$('[data-spy]');
  const sections = [...new Set(links.map((l) => l.getAttribute('href')))].map((h) => $(h)).filter(Boolean);
  const timeline = $('.timeline');
  const educationScroll = $('[data-education-scroll]');
  const updateEducationProgress = () => {
    if (!educationScroll) return;
    const max = educationScroll.scrollWidth - educationScroll.clientWidth;
    const horizontal = max > 0 ? (educationScroll.scrollLeft + educationScroll.clientWidth * 0.65) / educationScroll.scrollWidth : 1;
    const rect = educationScroll.getBoundingClientRect();
    const vertical = clamp((innerHeight * 0.78 - rect.top) / (rect.height + innerHeight * 0.5), 0, 1);
    educationScroll.style.setProperty('--edu-progress', String(clamp(Math.min(horizontal, vertical), 0, 1)));
  };
  if (educationScroll) educationScroll.addEventListener('scroll', updateEducationProgress, { passive: true });
  const motionSections = $$('#main > section:not(.hero)');
  motionSections.forEach((section) => {
    if (!section.querySelector('.section-trace')) {
      const trace = document.createElement('span');
      trace.className = 'section-trace';
      trace.setAttribute('aria-hidden', 'true');
      section.prepend(trace);
    }
  });
  let ticking = false;

  function onScroll() {
    ticking = false;
    const y = scrollY;
    if (nav) nav.dataset.scrolled = String(y > 30);
    const max = document.documentElement.scrollHeight - innerHeight;
    if (progress) progress.style.transform = `scaleX(${max > 0 ? y / max : 0})`;

    let current = null;
    for (const s of sections) if (s.getBoundingClientRect().top < innerHeight * 0.4) current = s.id;
    links.forEach((l) => l.classList.toggle('is-active', l.getAttribute('href') === '#' + current));

    if (!reduce) motionSections.forEach((section) => {
      const r = section.getBoundingClientRect();
      const progress = clamp((innerHeight * 0.82 - r.top) / (r.height + innerHeight * 0.5), 0, 1);
      section.style.setProperty('--section-progress', String(progress));
    });

    if (timeline) {
      const r = timeline.getBoundingClientRect();
      timeline.style.setProperty('--tp', String(clamp((innerHeight * 0.65 - r.top) / r.height, 0, 1)));
    }
    updateEducationProgress();
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* Decorative pointer tracking and magnetic transforms were removed: their
     event-rate transforms fought hover transitions and could feel unstable. */

  /* ---------- project filter (cards re-enter with a pop animation) ---------- */
  const projectItems = $$('[data-project-card]');
  const revealProject = (item) => item.classList.add('is-project-visible');
  if (reduce || !('IntersectionObserver' in window)) {
    projectItems.forEach(revealProject);
  } else if (projectItems.length) {
    const projectObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        revealProject(entry.target);
        projectObserver.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });
    projectItems.forEach((item, index) => {
      item.style.setProperty('--project-delay', `${Math.min(index % 6, 5) * 65}ms`);
      projectObserver.observe(item);
    });
  }

  const chips = $$('.chip');
  chips.forEach((chip) => chip.addEventListener('click', () => {
    chips.forEach((c) => { c.classList.toggle('active', c === chip); c.setAttribute('aria-pressed', String(c === chip)); });
    const f = chip.dataset.filter;
    let shown = 0;
    $$('.project-item').forEach((item) => {
      const tags = ($('.project', item).dataset.tech || '').split('|');
      const show = f === '*' || tags.includes(f);
      item.classList.toggle('hidden', !show);
      if (show) {
        item.classList.remove('is-project-visible');
        item.style.setProperty('--project-delay', `${Math.min(shown++, 4) * 55}ms`);
        requestAnimationFrame(() => item.classList.add('is-project-visible'));
      }
    });
  }));

  /* ---------- project modal ---------- */
  function initProjectGallery(root) {
    const gallery = $('[data-project-gallery]', root);
    if (!gallery) return;
    const track = $('[data-gallery-track]', gallery);
    const slides = $$('[data-gallery-slide]', track);
    const count = $('[data-gallery-count]', gallery);
    const controls = $$('[data-gallery-step]', gallery);
    if (!track || !slides.length) return;
    let active = 0;
    let frame = 0;

    const setActive = (index) => {
      active = clamp(index, 0, slides.length - 1);
      slides.forEach((slide, i) => {
        const selected = i === active;
        slide.classList.toggle('is-active', selected);
        $('[data-gallery-select]', slide)?.setAttribute('aria-current', String(selected));
      });
      if (count) count.textContent = `${String(active + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
      controls.forEach((button) => {
        const step = Number(button.dataset.galleryStep);
        button.disabled = (step < 0 && active === 0) || (step > 0 && active === slides.length - 1);
      });
    };
    const nearestSlide = () => {
      frame = 0;
      const center = track.getBoundingClientRect().left + track.clientWidth / 2;
      let index = 0, distance = Infinity;
      slides.forEach((slide, i) => {
        const rect = slide.getBoundingClientRect();
        const nextDistance = Math.abs(rect.left + rect.width / 2 - center);
        if (nextDistance < distance) { distance = nextDistance; index = i; }
      });
      setActive(index);
    };
    const goTo = (index) => {
      const next = clamp(index, 0, slides.length - 1);
      slides[next].scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest', inline: 'center' });
      setActive(next);
    };

    controls.forEach((button) => button.addEventListener('click', () => goTo(active + Number(button.dataset.galleryStep))));
    slides.forEach((slide, i) => $('[data-gallery-select]', slide)?.addEventListener('click', () => goTo(i)));
    track.addEventListener('scroll', () => { if (!frame) frame = requestAnimationFrame(nearestSlide); }, { passive: true });
    track.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        goTo(active + (event.key === 'ArrowRight' ? 1 : -1));
      }
    });
    setActive(0);
  }

  /* ---------- selected certificate viewer: artwork and details stay in separate panels ---------- */
  const certificateShowcase = $('[data-certificate-showcase]');
  if (certificateShowcase) {
    const stage = $('[data-certificate-stage]', certificateShowcase);
    const cards = $$('[data-certificate-card]', certificateShowcase);
    const selectors = $$('[data-certificate-select]', certificateShowcase);
    const details = $('[data-certificate-details]', certificateShowcase);
    const title = $('[data-certificate-title]', certificateShowcase);
    const meta = $('[data-certificate-meta]', certificateShowcase);
    const issuer = $('[data-certificate-issuer]', certificateShowcase);
    const date = $('[data-certificate-date]', certificateShowcase);
    const separator = $('[data-certificate-meta-separator]', certificateShowcase);
    const description = $('[data-certificate-description]', certificateShowcase);
    const credential = $('[data-certificate-credential]', certificateShowcase);
    const imageLink = $('[data-certificate-image-link]', certificateShowcase);
    const stageIndex = $('[data-certificate-stage-index]', certificateShowcase);
    let activeIndex = Math.max(0, cards.findIndex((card) => card.getAttribute('aria-current') === 'true'));
    let changeId = 0;
    let pileSequence = 0;
    const visited = new Set([activeIndex]);
    const pileOrder = new Map();

    const layoutDeck = () => {
      const future = cards.map((_, i) => i).filter((i) => i !== activeIndex && !visited.has(i));
      future.sort((a, b) => ((a - activeIndex + cards.length) % cards.length) - ((b - activeIndex + cards.length) % cards.length));
      cards.forEach((card, i) => {
        const selected = i === activeIndex;
        const isPiled = !selected && visited.has(i);
        card.classList.toggle('is-active', selected);
        card.classList.toggle('is-piled', isPiled);
        card.classList.toggle('is-behind', !selected && !isPiled);
        card.setAttribute('aria-current', String(selected));
        card.disabled = cards.length < 2;
        card.tabIndex = selected || isPiled ? 0 : -1;
        card.setAttribute('aria-label', selected
          ? (cards.length > 1 ? 'Currently displayed. Click to view the next certificate.' : `Selected certificate: ${card.dataset.title}`)
          : `${isPiled ? 'Show' : 'Certificate in stack'}: ${card.dataset.title}`);
        card.style.zIndex = selected ? '60' : isPiled ? String(30 + (pileOrder.get(i) || 0)) : String(40 - Math.max(0, future.indexOf(i)));
        if (selected || isPiled) card.style.opacity = '';
        if (isPiled) {
          const order = Math.min(4, pileOrder.get(i) || 0);
          card.style.setProperty('--pile-y', `${-10 + order * 5}%`);
        } else if (!selected) {
          const depth = Math.max(0, future.indexOf(i)) + 1;
          card.style.setProperty('--stack-x', `${depth * 9}px`);
          card.style.setProperty('--stack-y', `${depth * -5}px`);
          card.style.setProperty('--stack-angle', `${(i % 2 ? 1 : -1) * Math.min(depth * 0.35, 1.4)}deg`);
          card.style.opacity = depth <= 4 ? '.78' : '0';
        }
      });
      selectors.forEach((button, i) => {
        const selected = i === activeIndex;
        button.classList.toggle('is-selected', selected);
        button.setAttribute('aria-pressed', String(selected));
      });
    };

    const selectCertificate = (index) => {
      const nextIndex = ((index % cards.length) + cards.length) % cards.length;
      if (nextIndex === activeIndex) return;
      pileOrder.set(activeIndex, pileSequence++);
      visited.add(activeIndex);
      activeIndex = nextIndex;
      visited.add(activeIndex);
      const choice = cards[nextIndex];
      const id = ++changeId;
      stage.classList.add('is-switching');
      details.classList.add('is-switching');
      layoutDeck();

      const update = () => {
        if (id !== changeId) return;
        const { title: nextTitle, issuer: nextIssuer, date: nextDate, description: nextDescription, image, credential: nextCredential } = choice.dataset;
        title.textContent = nextTitle || '';
        issuer.textContent = nextIssuer || '';
        date.textContent = nextDate || '';
        meta.hidden = !(nextIssuer || nextDate);
        separator.hidden = !(nextIssuer && nextDate);
        description.textContent = nextDescription || '';
        description.hidden = !nextDescription;

        if (image) {
          imageLink.href = image;
          imageLink.hidden = false;
        } else {
          imageLink.removeAttribute('href');
          imageLink.hidden = true;
        }
        if (nextCredential) {
          credential.href = nextCredential;
          credential.hidden = false;
        } else {
          credential.removeAttribute('href');
          credential.hidden = true;
        }
        stageIndex.textContent = `${String(nextIndex + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
        requestAnimationFrame(() => {
          stage.classList.remove('is-switching');
          details.classList.remove('is-switching');
        });
      };

      if (reduce) update();
      else setTimeout(update, 110);
    };

    cards.forEach((card, index) => card.addEventListener('click', () => {
      selectCertificate(index === activeIndex ? activeIndex + 1 : index);
    }));
    selectors.forEach((button) => button.addEventListener('click', () => selectCertificate(Number(button.dataset.index))));
    layoutDeck();

    stage.addEventListener('keydown', (event) => {
      if (!['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
      event.preventDefault();
      const next = (activeIndex + (event.key === 'ArrowRight' ? 1 : -1) + cards.length) % cards.length;
      selectCertificate(next);
      cards[next].focus();
    });
    const picker = $('.certificate-picker', certificateShowcase);
    picker.addEventListener('keydown', (event) => {
      let next = activeIndex;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = Math.min(cards.length - 1, activeIndex + 1);
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = Math.max(0, activeIndex - 1);
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = cards.length - 1;
      else return;
      event.preventDefault();
      selectors[next].focus();
      selectCertificate(next);
    });
  }

  const modal = $('.modal');
  if (modal) {
    const body = $('.modal-content', modal);
    let lastFocus = null;
    const close = () => {
      modal.classList.remove('is-open');
      modal.setAttribute('aria-hidden', 'true');
      modal.inert = true;
      document.body.style.overflow = '';
      if (lastFocus) lastFocus.focus();
    };
    const open = (card) => {
      lastFocus = card;
      modal.inert = false;
      body.replaceChildren($('.detail', card).cloneNode(true));
      $('.detail', body).hidden = false;
      initProjectGallery(body);
      modal.classList.add('is-open');
      modal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      $('.modal-close', modal).focus();
    };
    $$('.project').forEach((card) => {
      card.addEventListener('click', (e) => { if (!e.target.closest('a')) open(card); });
      card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(card); } });
    });
    modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('.modal-close')) close(); });
    addEventListener('keydown', (e) => {
      if (!modal.classList.contains('is-open')) return;
      if (e.key === 'Escape') { close(); return; }
      if (e.key !== 'Tab') return;
      const focusable = $$('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])', modal).filter((el) => !el.hidden);
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  /* ---------- contact form ---------- */
  const form = $('#contact-form');
  if (form) {
    const status = $('.form-status', form);
    const setStatus = (state, text) => { status.dataset.state = state; status.textContent = text; };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      $$('.err', form).forEach((x) => (x.textContent = ''));
      $$('.field', form).forEach((f) => f.classList.remove('has-err'));
      setStatus('busy', 'Sending...');
      const btn = $('button[type=submit]', form);
      btn.disabled = true;
      btn.setAttribute('aria-busy', 'true');
      btn.classList.add('is-loading');
      try {
        const res = await fetch(form.action, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
          body: new URLSearchParams(new FormData(form)),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          form.reset();
          setStatus('ok', data.message || 'Thanks! Your message has been received.');
        } else {
          for (const [k, v] of Object.entries(data.errors || {})) {
            const el = $(`[data-err="${k}"]`, form);
            if (el) { el.textContent = v.msg || v; el.closest('.field').classList.add('has-err'); }
          }
          setStatus('bad', data.error || 'Please fix the highlighted fields.');
        }
      } catch {
        setStatus('bad', 'Network error. Please try again.');
      } finally {
        btn.disabled = false;
        btn.removeAttribute('aria-busy');
        btn.classList.remove('is-loading');
        if (status.dataset.state === 'ok') btn.classList.add('is-success');
        else btn.classList.remove('is-success');
      }
    });
  }
})();
