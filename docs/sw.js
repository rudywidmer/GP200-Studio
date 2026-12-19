/* GP-200 Web Editor - service worker (v0.70.5). Sert a deux choses : rendre l'application installable, et la garder utilisable sans reseau.
 * Il ne touche JAMAIS aux requetes d'autres sites (IA, Ko-fi...) ni aux requetes qui ne sont pas des GET : elles passent comme sans service worker.
 * Page principale : reseau d'abord (une nouvelle version arrive des qu'elle est en ligne), copie en cache seulement si le reseau ne repond pas (4 s) ou est coupe. */
'use strict';
const VERSION = '0.70.5';
const CACHE = 'gp200-web-editor-' + VERSION;
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => /^gp200-web-editor-/.test(k) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;                       // autres sites, envois : pas touches
  if (r.mode === 'navigate') {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await Promise.race([fetch(r), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 4000))]);
        if (res && res.ok) { cache.put('index.html', res.clone()).catch(() => {}); return res; }
        return res;
      } catch (err) {
        return (await cache.match('index.html')) || (await cache.match('./')) || Response.error();
      }
    })());
    return;
  }
  e.respondWith((async () => {                                                                // icones, manifeste : cache d'abord
    const cache = await caches.open(CACHE), hit = await cache.match(r, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(r);
    if (res && res.ok) cache.put(r, res.clone()).catch(() => {});
    return res;
  })());
});
