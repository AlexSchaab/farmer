// Offline-Betrieb und Updates. VERSION und SUMS schreibt stempel.mjs, nie von Hand ändern.
const VERSION = 18;
const SUMS = {"./":"09d1c0244002a19c","bilder/abend.webp":"5e3050abb8e8240d","bilder/tag.webp":"5a27869c8ddee68e","bilder/wolken.webp":"07a0b2a5673ae983","daten/gebiet.json":"58d4b948a006d7a2","fonts/mona-sans.woff2":"28e03736198b72d9","icons/schlepper-180.png":"7c643ee1e1b329f1","icons/schlepper-192.png":"19f1d516ae32c2cb","icons/schlepper-512.png":"b4205e87c55c0734","icons/schlepper-android.png":"ccc0854aef78d286","index.html":"09d1c0244002a19c","js/anleitung.js":"544820f9352bb283","js/app.js":"f1de19c389ba1989","js/arten.js":"8f5ff38cbcfe8add","js/artwahl.js":"a60d9064aad6109c","js/austausch.js":"72d448149f2dd494","js/datei.js":"5c5aaf005ff1bfb2","js/db.js":"192adfd9ff2f453a","js/erkennung.js":"d01acd5e72f3aa5f","js/fahrt.js":"bfa3a93e59d3a8c6","js/geo.js":"e644ff3ba90a0821","js/geraetblatt.js":"7364243d46fd37d5","js/geraete.js":"7029493f2a454401","js/himmel.js":"ff9bae677623192b","js/hof.js":"38aa6ce334a62376","js/karte.js":"f177db65381bf817","js/kern.js":"61b010420f097f7d","js/landwirte.js":"340f4e3c51d0e80b","js/mitteilung.js":"db5e16dc6457ac67","js/neues.js":"234153268e317dcb","js/ortung.js":"235ba14c67745744","js/protokoll.js":"4518cef583bcda3b","js/rechte.js":"3841cbb2860f5805","js/rechteblatt.js":"120ee970ebf66a7a","js/schritte.js":"a6c1e4afad1276d3","js/skizze.js":"1dfcb7e8f6f04b47","js/start.js":"00ef4c4358ed711b","js/startklar.js":"c0d12e6cc06aa6f6","js/teilen.js":"c804a03615b099d7","js/tipps.js":"718fc7c565f32491","js/update.js":"2957fb67481b0df2","js/version.js":"96973dc7a4383e94","js/warner.js":"b2da55075a3252c1","js/wuensche.js":"0d4c7fa886dbb136","manifest.webmanifest":"6be2ee821bd42ae4","style.css":"3bbeee4e98fe078c"};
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
  // Android: Datei oder Nachricht aus dem Teilen-Menü (share_target im Manifest). Ablegen, dann holt holeEingang() in js/app.js sie ab.
  if (e.request.method === 'POST' && e.request.url === new URL('empfang', self.registration.scope).href) {
    e.respondWith((async () => {
      const d = await e.request.formData(), f = d.get('datei'), text = ['titel', 'text', 'link'].map((k) => d.get(k)).filter(Boolean).join('\n');
      await (await caches.open('ackerlotse-eingang')).put('eingang', new Response(f instanceof Blob && f.size ? await f.text() : text));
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
