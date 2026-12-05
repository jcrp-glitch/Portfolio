/* Admin UI helpers. No inline handlers anywhere (strict CSP). */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* Password and one-time-code fields stay masked until the user asks to view them. */
  $$('input[type="password"]').forEach((input, index) => {
    const wrapper = document.createElement('div');
    wrapper.className = 'input-visibility-control';
    input.parentNode.insertBefore(wrapper, input);
    wrapper.append(input);

    if (!input.id) input.id = `private-input-${index + 1}`;
    const subject = input.name === 'setup_token' ? 'setup token' : input.name === 'code' ? 'verification code' : 'password';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'input-visibility-toggle';
    button.setAttribute('aria-label', `Show ${subject}`);
    button.setAttribute('aria-controls', input.id);
    button.setAttribute('aria-pressed', 'false');
    button.title = `Show ${subject}`;
    const eye = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
    const eyeOff = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a15.5 15.5 0 0 1-3.1 3.9M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7c1 0 1.9-.2 2.8-.5"/></svg>';
    button.innerHTML = eye;
    button.addEventListener('click', () => {
      const visible = input.type === 'password';
      input.type = visible ? 'text' : 'password';
      button.innerHTML = visible ? eyeOff : eye;
      button.setAttribute('aria-label', `${visible ? 'Hide' : 'Show'} ${subject}`);
      button.setAttribute('aria-pressed', String(visible));
      button.title = `${visible ? 'Hide' : 'Show'} ${subject}`;
    });
    wrapper.append(button);
  });

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reviewPreview = $('[data-review-preview]');
  if (reviewPreview) {
    const reviewForm = reviewPreview.closest('form');
    const value = (name) => ($(`[name="${name}"]:checked`, reviewForm) || $(`[name="${name}"]`, reviewForm))?.value.trim() || '';
    const photo = $('[data-preview-photo]', reviewPreview);
    const refresh = () => {
      const name = value('client_name') || 'Client name';
      $('[data-preview-name]', reviewPreview).textContent = name;
      $('[data-preview-meta]', reviewPreview).textContent = [value('position'), value('company')].filter(Boolean).join(' · ') || 'Position · Company';
      $('[data-preview-content]', reviewPreview).textContent = value('content') || 'Your client’s review will appear here.';
      const rating = Math.max(1, Math.min(5, Number(value('rating')) || 5));
      $('[data-preview-rating]', reviewPreview).textContent = '★'.repeat(rating);
      $('[data-preview-rating]', reviewPreview).setAttribute('aria-label', `${rating} out of 5 stars`);
      const ratingHelp = $('[name="rating"]:checked', reviewForm)?.closest('.field')?.querySelector('.rating-input-help');
      if (ratingHelp) ratingHelp.textContent = `${rating} out of 5 stars`;
      const tag = $('[data-preview-tag]', reviewPreview);
      tag.textContent = value('project_tag'); tag.hidden = !tag.textContent;
      const url = $('[data-image-target="photo_url"]', reviewPreview.closest('form'))?.value.trim() || value('photo_url');
      if (url) { photo.src = url; photo.hidden = false; $('[data-preview-initials]', reviewPreview).hidden = true; }
      else { photo.hidden = true; $('[data-preview-initials]', reviewPreview).hidden = false; $('[data-preview-initials]', reviewPreview).textContent = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase(); }
    };
    $$('input, textarea', reviewPreview.closest('form')).forEach((field) => field.addEventListener('input', refresh));
    refresh();
  }
  const reviewSearch = $('[data-review-search]');
  if (reviewSearch) {
    const rows = $$('[data-review-item]');
    const count = $('[data-review-count]');
    reviewSearch.addEventListener('input', () => {
      const term = reviewSearch.value.trim().toLocaleLowerCase();
      let shown = 0;
      rows.forEach((row) => {
        const match = row.dataset.search.toLocaleLowerCase().includes(term);
        row.hidden = !match;
        if (match) shown++;
      });
      count.textContent = `${shown} of ${rows.length} reviews`;
    });
  }
  const cloudinaryCheck = $('[data-cloudinary-check]');
  if (cloudinaryCheck) {
    const status = $('[data-cloudinary-status]');
    cloudinaryCheck.addEventListener('click', async () => {
      cloudinaryCheck.disabled = true;
      status.textContent = 'Checking Cloudinary connection…';
      try {
        const response = await fetch('/admin/cloudinary/status', { headers: { Accept: 'application/json' } });
        const result = await response.json();
        status.textContent = result.message || (response.ok ? 'Cloudinary is ready.' : 'Cloudinary connection failed.');
        status.classList.toggle('text-emerald-600', response.ok);
        status.classList.toggle('text-destructive', !response.ok);
      } catch {
        status.textContent = 'Could not reach the portfolio server. Refresh the page and try again.';
        status.classList.add('text-destructive');
      } finally { cloudinaryCheck.disabled = false; }
    });
  }
  /* Reveal admin content once so scrolling back never causes a flash. */
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting && !reduceMotion) return;
      entry.target.classList.add('is-visible');
      revealObserver.unobserve(entry.target);
    });
  }, { threshold: 0.04, rootMargin: '0px 0px -4% 0px' });
  $$('#main .mx-auto > *').forEach((el, index) => {
    el.classList.add('admin-scroll-reveal');
    el.style.setProperty('--admin-reveal-delay', `${(index % 5) * 55}ms`);
    revealObserver.observe(el);
  });

  /* ---------- confirm dialogs for destructive forms: <form data-confirm="..."> ---------- */
  document.addEventListener('submit', (e) => {
    const msg = e.target.dataset && e.target.dataset.confirm;
    if (msg && !confirm(msg)) e.preventDefault();
  });

  /* ---------- mobile sidebar (off-canvas) ---------- */
  const sidebar = $('#sidebar') || $('#side');
  const scrim = $('[data-sidebar-scrim]');
  const opener = $('[data-sidebar-open]') || $('[data-side-toggle]');
  const adminLayout = $('#admin-layout');
  const desktopSidebar = matchMedia('(min-width: 1024px)');
  function setSidebar(open) {
    if (!sidebar) return;
    sidebar.dataset.open = String(open);
    sidebar.inert = !open;
    if (scrim) scrim.classList.toggle('hidden', !open);
    if (opener) opener.setAttribute('aria-expanded', String(open));
    if (adminLayout) adminLayout.dataset.sidebarCollapsed = String(desktopSidebar.matches && !open);
    if (adminLayout && desktopSidebar.matches) adminLayout.style.gridTemplateColumns = open ? '16rem minmax(0, 1fr)' : '0 minmax(0, 1fr)';
    document.body.style.overflow = open && !desktopSidebar.matches ? 'hidden' : '';
    if (open && !desktopSidebar.matches) $('[data-sidebar-close]', sidebar)?.focus();
  }
  setSidebar(desktopSidebar.matches);
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-sidebar-open], [data-side-toggle]')) setSidebar(sidebar.dataset.open !== 'true');
    else if (e.target.closest('[data-sidebar-close]') || e.target.closest('[data-sidebar-scrim]')) {
      setSidebar(false);
      opener?.focus();
    }
    else if (sidebar && sidebar.dataset.open === 'true' && e.target.closest('#sidebar a, #side a')) setSidebar(false);
  });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || sidebar?.dataset.open !== 'true' || desktopSidebar.matches) return;
    setSidebar(false);
    opener?.focus();
  });
  desktopSidebar.addEventListener('change', (e) => setSidebar(e.matches));

  /* ---------- reusable image drop zones ---------- */
  $$('[data-drop-zone]').forEach((zone) => {
    const input = $('[data-drop-input]', zone);
    const url = $('[data-image-url-input]', zone);
    const hidden = url && zone.closest('form').querySelector(`input[type="hidden"][name="${url.dataset.imageTarget}"]`);
    const preview = $('[data-upload-preview]', zone);
    const previewLink = $('[data-upload-preview-link]', zone);
    let previewObjectUrl = null;
    const showPreview = (src) => {
      if (!src || !preview || !previewLink) {
        previewLink?.classList.add('hidden');
        return;
      }
      preview.src = src;
      previewLink.href = src;
      previewLink.classList.remove('hidden');
    };
    if (input) input.addEventListener('change', () => {
      const file = input.files[0];
      if (!file) return;
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { input.value = ''; return; }
      if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = URL.createObjectURL(file);
      showPreview(previewObjectUrl);
      if (url) url.value = '';
      if (hidden) hidden.value = '';
    });
    if (url && hidden) url.addEventListener('input', () => {
      hidden.value = url.value.trim();
      if (input) input.value = '';
      if (previewObjectUrl) { URL.revokeObjectURL(previewObjectUrl); previewObjectUrl = null; }
      showPreview(hidden.value);
    });
    zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('is-dragover'); });
    zone.addEventListener('dragleave', (e) => { if (!zone.contains(e.relatedTarget)) zone.classList.remove('is-dragover'); });
    zone.addEventListener('drop', (e) => {
      e.preventDefault(); zone.classList.remove('is-dragover');
      if (!input || !e.dataTransfer.files.length) return;
      input.files = e.dataTransfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
  });
  $$('[data-gallery-zone]').forEach((zone) => {
    const input = $('[data-gallery-input]', zone);
    const preview = $('[data-gallery-new-preview]', zone);
    const existing = $('[data-gallery-existing]', zone);
    const status = $('[data-gallery-status]', zone);
    let selectedFiles = [];
    let previewObjectUrls = [];
    const setFiles = (files) => {
      selectedFiles = files.filter((file) => /^image\/(jpeg|png|webp)$/.test(file.type));
      const transfer = new DataTransfer();
      selectedFiles.forEach((file) => transfer.items.add(file));
      input.files = transfer.files;
      previewObjectUrls.forEach((url) => URL.revokeObjectURL(url));
      previewObjectUrls = [];
      preview.replaceChildren();
      selectedFiles.forEach((file) => {
        const link = document.createElement('a');
        link.className = 'image-preview-link';
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.href = URL.createObjectURL(file);
        previewObjectUrls.push(link.href);
        link.setAttribute('aria-label', 'Open selected project image in a new tab');
        const img = document.createElement('img');
        img.className = 'h-20 w-28 rounded-md border object-cover';
        img.alt = 'Selected project image';
        img.src = link.href;
        link.append(img);
        preview.append(link);
      });
      if (status) status.textContent = `${existing.children.length} existing image${existing.children.length === 1 ? '' : 's'}; ${selectedFiles.length} new image${selectedFiles.length === 1 ? '' : 's'} selected.`;
    };
    if (status) status.textContent = `${existing.children.length} existing image${existing.children.length === 1 ? '' : 's'}; no new images selected.`;
    input.addEventListener('change', () => setFiles([...selectedFiles, ...input.files]));
    zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('is-dragover'); });
    zone.addEventListener('dragleave', (e) => { if (!zone.contains(e.relatedTarget)) zone.classList.remove('is-dragover'); });
    zone.addEventListener('drop', (e) => {
      e.preventDefault(); zone.classList.remove('is-dragover');
      if (!e.dataTransfer.files.length) return;
      setFiles([...selectedFiles, ...e.dataTransfer.files]);
    });
  });

  /* ---------- backup codes: copy / download / print ---------- */
  const codesText = (sel) => [...document.querySelectorAll(sel + ' code')].map((c) => c.textContent).join('\n');
  document.addEventListener('click', async (e) => {
    const copy = e.target.closest('[data-copy]');
    const dl = e.target.closest('[data-download]');
    const pr = e.target.closest('[data-print]');
    if (copy) {
      try { await navigator.clipboard.writeText(codesText(copy.dataset.copy)); copy.textContent = 'Copied ✓'; }
      catch { copy.textContent = 'Select and press Ctrl+C'; }
    }
    if (dl) {
      const blob = new Blob([`Portfolio admin 6-digit backup codes\n(each works once)\n\n${codesText(dl.dataset.download)}\n`], { type: 'text/plain' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'backup-codes.txt';
      a.click();
      URL.revokeObjectURL(a.href);
    }
    if (pr) window.print();
  });

  /* ---------- flash messages fade out ---------- */
  const flash = $('main .flash');
  if (flash && flash.classList.contains('success')) setTimeout(() => flash.classList.add('fade'), 5000);

  /* ---------- profile photo: preview, resize, upload ---------- */
  const form = $('[data-photo-form]');
  if (form) {
    const input = $('[data-photo-input]', form);
    const submit = $('[data-photo-submit]', form);
    const status = $('[data-photo-status]', form);
    const preview = $('#photo-preview');
    const empty = $('#photo-empty');
    const previewLink = $('[data-photo-preview-link]', form.closest('section'));
    const csrf = $('input[name=_csrf]', form).value;
    let chosen = null;
    const MAX_SIDE = 1200;

    if (previewLink) previewLink.addEventListener('click', (event) => {
      if (previewLink.getAttribute('href') !== '#') return;
      event.preventDefault();
      input.click();
    });

    const say = (text) => { status.textContent = text; };

    input.addEventListener('change', () => {
      chosen = input.files[0] || null;
      submit.disabled = !chosen;
      if (!chosen) return say('');
      if (!/^image\/(jpeg|png|webp)$/.test(chosen.type)) {
        chosen = null; submit.disabled = true;
        return say('Please choose a JPEG, PNG or WebP image.');
      }
      if (preview.dataset.objectUrl) URL.revokeObjectURL(preview.dataset.objectUrl);
      const objectUrl = URL.createObjectURL(chosen);
      preview.dataset.objectUrl = objectUrl;
      preview.src = objectUrl;
      if (previewLink) previewLink.href = objectUrl;
      preview.classList.remove('hidden');
      if (empty) empty.classList.add('hidden');
      say(chosen.name);
    });
    const dropZone = $('[data-photo-drop]', form);
    if (dropZone) {
      dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('is-dragover'); });
      dropZone.addEventListener('dragleave', (e) => { if (!dropZone.contains(e.relatedTarget)) dropZone.classList.remove('is-dragover'); });
      dropZone.addEventListener('drop', (e) => {
        e.preventDefault(); dropZone.classList.remove('is-dragover');
        if (!e.dataTransfer.files.length) return;
        input.files = e.dataTransfer.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
    }

    /** Shrinks big photos in the browser (max 1200px, JPEG) so uploads are small and fast. */
    async function prepare(file) {
      try {
        const bmp = await createImageBitmap(file);
        const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
        if (scale === 1 && file.size <= 900 * 1024) return file;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(bmp.width * scale);
        canvas.height = Math.round(bmp.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff'; // flatten transparent PNGs onto white
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
        return blob || file;
      } catch {
        return file; // the server still validates size and type
      }
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!chosen) return;
      submit.disabled = true;
      say('Uploading...');
      try {
        const file = await prepare(chosen);
        const body = new FormData();
        body.append('photo', file, 'photo.jpg');
        const res = await fetch(form.action, {
          method: 'POST',
          headers: { 'X-CSRF-Token': csrf, Accept: 'application/json' },
          body,
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) { location.reload(); return; }
        say(data.error || 'Upload failed. Please try again.');
      } catch {
        say('Network error. Please try again.');
      }
      submit.disabled = false;
    });
  }
})();
