/* ROHI website: turn on sw.js (see there) and reload once, so this page becomes cross-origin isolated.
   If the browser does not allow it (private window, very old browser) ROHI simply carries on without it. */
(function () {
  'use strict';
  if (window.crossOriginIsolated || !window.isSecureContext || !('serviceWorker' in navigator)) return;
  var KEY = 'rohi-coi-reload';
  var once = function () { try { if (sessionStorage.getItem(KEY)) return; sessionStorage.setItem(KEY, '1'); } catch (e) { return; } location.reload(); };
  navigator.serviceWorker.register(new URL('sw.js', document.baseURI).href).then(function () {
    if (navigator.serviceWorker.controller) once(); // already running, but this page loaded before it: reload once
    else navigator.serviceWorker.addEventListener('controllerchange', once);
  }).catch(function () {});
})();
