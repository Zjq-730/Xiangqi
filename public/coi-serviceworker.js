/* Cross-Origin Isolation Service Worker for GitHub Pages (enables SharedArrayBuffer for Fairy-Stockfish WASM) */
if (typeof window === 'undefined') {
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

  self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') {
      return;
    }
    const url = new URL(req.url);
    // Only inject COOP/COEP headers on same-origin responses so external APIs (e.g. DeepSeek) are untouched
    if (url.origin !== self.location.origin) {
      return;
    }
    event.respondWith(
      fetch(req)
        .then((response) => {
          if (response.status === 0) return response;
          const headers = new Headers(response.headers);
          headers.set('Cross-Origin-Embedder-Policy', 'credentialless');
          headers.set('Cross-Origin-Opener-Policy', 'same-origin');
          return new Response(response.body, {
            status: response.status,
            statusText: response.statusText,
            headers,
          });
        })
        .catch((err) => {
          console.error('[coi-sw] fetch failed:', err);
          return fetch(req);
        })
    );
  });
} else {
  (() => {
    if (window.crossOriginIsolated) return;
    if (!('serviceWorker' in navigator)) return;
    if (!window.isSecureContext) return;

    const reloadedKey = 'xiangqi_coi_reloaded_v1';
    const scriptEl = document.currentScript;
    const swUrl = scriptEl && scriptEl.src ? scriptEl.src : './coi-serviceworker.js';

    navigator.serviceWorker
      .register(swUrl)
      .then((reg) => {
        if (reg.active && !navigator.serviceWorker.controller) {
          if (!sessionStorage.getItem(reloadedKey)) {
            sessionStorage.setItem(reloadedKey, '1');
            window.location.reload();
          }
          return;
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'activated' && !window.crossOriginIsolated) {
              if (!sessionStorage.getItem(reloadedKey)) {
                sessionStorage.setItem(reloadedKey, '1');
                window.location.reload();
              }
            }
          });
        });
      })
      .catch(() => {
        // Silently fall back to built-in JS engine if SW registration is blocked
      });
  })();
}
