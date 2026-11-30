/* Cross-Origin Isolation Service Worker for GitHub Pages (Safari + Chrome + Firefox compatible) */
if (typeof window === 'undefined') {
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

  self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') {
      return;
    }
    const url = new URL(req.url);
    if (url.origin !== self.location.origin) {
      return;
    }
    event.respondWith(
      fetch(req)
        .then((response) => {
          if (response.status === 0) return response;
          const headers = new Headers(response.headers);
          // Safari requires 'require-corp' (it does not support 'credentialless')
          headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
          headers.set('Cross-Origin-Opener-Policy', 'same-origin');
          headers.set('Cross-Origin-Resource-Policy', 'cross-origin');
          return new Response(response.body, {
            status: response.status,
            statusText: response.statusText,
            headers,
          });
        })
        .catch(() => fetch(req))
    );
  });
} else {
  (() => {
    if (window.crossOriginIsolated) return;
    if (!('serviceWorker' in navigator)) return;
    if (!window.isSecureContext) return;

    const reloadedKey = 'xiangqi_coi_reloaded_v2';
    const scriptEl = document.currentScript;
    const swUrl = scriptEl && scriptEl.src ? scriptEl.src : './coi-serviceworker.js';

    const reloadOnce = () => {
      try {
        if (sessionStorage.getItem(reloadedKey)) return;
        sessionStorage.setItem(reloadedKey, '1');
      } catch {
        // ignore
      }
      window.location.reload();
    };

    navigator.serviceWorker
      .register(swUrl)
      .then((reg) => {
        // Force update check so Safari picks up the new require-corp SW immediately
        reg.update().catch(() => {});

        if (reg.active && !navigator.serviceWorker.controller) {
          reloadOnce();
          return;
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'activated' && !window.crossOriginIsolated) {
              reloadOnce();
            }
          });
        });
      })
      .catch(() => {
        // Silently fall back to built-in JS engine if SW is blocked
      });
  })();
}
