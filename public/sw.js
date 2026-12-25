// Offline-Betrieb: Alle Dateien der App liegen nach dem ersten Laden im Browser.
// Danach kommt jede Antwort aus dem Speicher; was dort fehlt, wird nicht aus dem Netz geholt.
// Der Browser prüft nur sw.js selbst auf eine neue Fassung; sie wird erst auf Knopfdruck aktiv.
const FASSUNG = /* inject:id */ 'dev';
const DATEIEN = /* inject:dateien */ [];
const SPEICHER = `unterhalt-${FASSUNG}`;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SPEICHER).then((c) => c.addAll(DATEIEN.map((d) => new Request(d, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const n of await caches.keys()) if (n.startsWith('unterhalt-') && n !== SPEICHER) await caches.delete(n);
    await self.clients.claim();
  })());
});
self.addEventListener('message', (e) => {
  if (e.data === 'AKTIVIEREN') self.skipWaiting();
});
self.addEventListener('fetch', (e) => {
  e.respondWith((async () => {
    const c = await caches.open(SPEICHER);
    const treffer = await c.match(e.request.mode === 'navigate' ? '/index.html' : e.request, { ignoreVary: true });
    return treffer ?? new Response('Nicht im Speicher der App', { status: 503 });
  })());
});
