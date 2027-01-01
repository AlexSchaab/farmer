// Offline-Betrieb und Updates. VERSION und SUMS schreibt stempel.mjs, nie von Hand ändern.
const VERSION = 26;
const SUMS = {"./":"7418bd5ba2963720","bilder/abend.webp":"5e3050abb8e8240d","bilder/tag.webp":"5a27869c8ddee68e","bilder/wolken.webp":"07a0b2a5673ae983","daten/gebiet.json":"58d4b948a006d7a2","fonts/mona-sans.woff2":"28e03736198b72d9","icons/feld-180.png":"f690a1c6db499716","icons/feld-192.png":"98eff7974424a3cd","icons/feld-512.png":"f9791061b3ac8a14","icons/feld-android.png":"ef4439ad4172efaa","index.html":"7418bd5ba2963720","js/anleitung.js":"86e7de419ce5fb1a","js/app.js":"5caf0a69d532ecc0","js/arten.js":"8f5ff38cbcfe8add","js/artwahl.js":"a60d9064aad6109c","js/austausch.js":"5f3fa765bdae7433","js/briefkasten.js":"4454bb2379965d91","js/datei.js":"ae9ccf614d362193","js/db.js":"3c633145de4eafa6","js/erkennung.js":"d01acd5e72f3aa5f","js/fahrt.js":"1167a725a5e998c9","js/gemaeht.js":"a131381c592d8d9c","js/geo.js":"e644ff3ba90a0821","js/geraetblatt.js":"f04d289e538fcaa5","js/geraete.js":"53b7b8e14225f1b9","js/himmel.js":"ff9bae677623192b","js/hof.js":"38aa6ce334a62376","js/hofblatt.js":"ca442c970a8c02f4","js/hofteilen.js":"00c206900bbca2e8","js/karte.js":"bdc4ebb4b9f3c71d","js/kern.js":"61b010420f097f7d","js/landwirte.js":"340f4e3c51d0e80b","js/mitteilung.js":"13a9afb354a085cf","js/neues.js":"0f9b9ce23500e437","js/ortung.js":"235ba14c67745744","js/protokoll.js":"4518cef583bcda3b","js/rechte.js":"3841cbb2860f5805","js/rechteblatt.js":"120ee970ebf66a7a","js/route.js":"d4cc5fb2c93d5bb7","js/schritte.js":"a6c1e4afad1276d3","js/skizze.js":"fcb469c08448e5e5","js/start.js":"00ef4c4358ed711b","js/startklar.js":"8cfa0d0689b0395c","js/teilen.js":"c804a03615b099d7","js/tipps.js":"718fc7c565f32491","js/update.js":"2957fb67481b0df2","js/version.js":"9140b1b60ce6b296","js/warner.js":"75e8d6d03d9252ef","js/wuensche.js":"ea89b4b55c8bbc0d","manifest.webmanifest":"da35e36ebeb65ec2","style.css":"951466f2a9da16bb"};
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
