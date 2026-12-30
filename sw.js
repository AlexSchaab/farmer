// Offline-Betrieb und Updates. VERSION und SUMS schreibt stempel.mjs, nie von Hand ändern.
const VERSION = 10;
const SUMS = {"./":"7e64cee904135027","bilder/abend.webp":"5e3050abb8e8240d","bilder/tag.webp":"5a27869c8ddee68e","bilder/wolken.webp":"07a0b2a5673ae983","daten/gebiet.json":"58d4b948a006d7a2","fonts/mona-sans.woff2":"28e03736198b72d9","icons/icon-180.png":"327502fa009460ee","icons/icon-192.png":"05d32dfb7024fa73","icons/icon-512.png":"38add381385ab448","index.html":"7e64cee904135027","js/app.js":"db9de7bcb9499b19","js/arten.js":"f578b3ba02f7c683","js/artwahl.js":"a60d9064aad6109c","js/austausch.js":"59c19bdaf9669bcc","js/datei.js":"5c5aaf005ff1bfb2","js/db.js":"192adfd9ff2f453a","js/erkennung.js":"44fbdeefce810a70","js/fahrt.js":"7aeb4b458260c58d","js/geo.js":"e644ff3ba90a0821","js/himmel.js":"ff9bae677623192b","js/hof.js":"38aa6ce334a62376","js/karte.js":"77cda61226894cf1","js/kern.js":"ab93289170738efb","js/landwirte.js":"d470cafc4de91f16","js/mitteilung.js":"897f96d12e61409f","js/neues.js":"bc25c5c2d28df055","js/ortung.js":"1a216509c9c5a876","js/protokoll.js":"4ab1dd74f41edbe7","js/schritte.js":"a6c1e4afad1276d3","js/start.js":"3eb8704d6a7bd756","js/teilen.js":"c804a03615b099d7","js/update.js":"2957fb67481b0df2","js/version.js":"efca58885d12edc4","js/warner.js":"e8f6e46df77fceec","js/wuensche.js":"0d4c7fa886dbb136","manifest.webmanifest":"6c71af959fe483de","style.css":"d95bc2ec7cd3c86d"};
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
  // Android: Datei aus dem Teilen-Menü (share_target im Manifest). Ablegen, dann holt holeEingang() in js/app.js sie ab.
  if (e.request.method === 'POST' && e.request.url === new URL('empfang', self.registration.scope).href) {
    e.respondWith((async () => {
      const f = (await e.request.formData()).get('datei');
      await (await caches.open('ackerlotse-eingang')).put('eingang', new Response(typeof f === 'string' || !f ? f ?? '' : await f.text()));
      return Response.redirect('./', 303);
    })());
    return;
  }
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
