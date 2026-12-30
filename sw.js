// Offline-Betrieb und Updates. VERSION und SUMS schreibt stempel.mjs, nie von Hand ändern.
const VERSION = 5;
const SUMS = {"./":"7e64cee904135027","daten/gebiet.json":"58d4b948a006d7a2","fonts/mona-sans.woff2":"28e03736198b72d9","icons/icon-180.png":"327502fa009460ee","icons/icon-192.png":"05d32dfb7024fa73","icons/icon-512.png":"38add381385ab448","index.html":"7e64cee904135027","js/app.js":"f1eaf610fcad7988","js/db.js":"fd3313214f63d9ab","js/erkennung.js":"44fbdeefce810a70","js/fahrt.js":"0e35b939bc72f3a2","js/geo.js":"e644ff3ba90a0821","js/hof.js":"38aa6ce334a62376","js/karte.js":"49cc8cff59145985","js/kern.js":"ab93289170738efb","js/mitteilung.js":"897f96d12e61409f","js/neues.js":"33efcb54c4e45377","js/ortung.js":"1a216509c9c5a876","js/pferd.js":"bfeb16c3d31ffae0","js/protokoll.js":"23fb74a519a1e0ee","js/schritte.js":"a6c1e4afad1276d3","js/start.js":"e9482c58204324e4","js/teilen.js":"c804a03615b099d7","js/update.js":"2957fb67481b0df2","js/version.js":"15a09459f5ae89f3","js/warner.js":"818d1c6be66008e0","manifest.webmanifest":"b06c4ee6d2e7b851","style.css":"b169327c645de5b2"};
const CACHE = `ackerlotse-${VERSION}`;

// Jede Datei wird gegen ihre Prüfsumme gehalten. Mischt der Server kurz nach dem Hochladen noch alte und neue Dateien,
// gilt die ganze Version als nicht geladen, und der nächste Versuch kommt von selbst.
async function lade(cache, datei) {
  const r = await fetch(new Request(datei, { cache: 'reload' }));
  if (!r.ok) throw new Error(`${datei}: ${r.status}`);
  const hash = await crypto.subtle.digest('SHA-256', await r.clone().arrayBuffer());
  const summe = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
  if (summe !== SUMS[datei]) throw new Error(`${datei} passt nicht zu Version ${VERSION}`);
  await cache.put(datei, r);
}
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  try { await Promise.all(Object.keys(SUMS).map((d) => lade(cache, d))); } catch (err) { await caches.delete(CACHE); throw err; }
})()));
// Die neue Version wartet, bis die App sagt, dass keine Fahrt läuft.
self.addEventListener('message', (e) => { if (e.data === 'jetzt') self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // Andere Apps unter derselben Adresse (github.io) haben eigene Caches, die bleiben unberührt.
  for (const k of await caches.keys()) if (/^ackerlotse-\d+$/.test(k) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return await cache.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' && await cache.match('./')) || fetch(e.request);
  })());
});
// Tipp auf eine Mitteilung holt die App nach vorn.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => { const [c] = await self.clients.matchAll({ type: 'window' }); return c ? c.focus() : self.clients.openWindow('./'); })());
});
