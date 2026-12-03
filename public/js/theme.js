/* Loaded in <head> (blocking) so the saved theme is applied before the first paint: no flash.
   Used by BOTH the public site and the admin. Default theme is dark. */
(function () {
  'use strict';
  var d = document.documentElement;
  d.classList.add('js'); // lets CSS hide [data-anim] elements only when JavaScript is running

  function saved() {
    try { return localStorage.getItem('theme'); } catch (e) { return null; }
  }
  function apply(theme) {
    d.classList.toggle('dark', theme !== 'light');
  }
  apply(saved() || 'dark');

  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-theme-toggle]');
    if (!btn) return;
    var next = d.classList.contains('dark') ? 'light' : 'dark';
    apply(next);
    try { localStorage.setItem('theme', next); } catch (err) { /* private mode: theme just won't persist */ }
  });
})();
