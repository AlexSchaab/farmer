// Prüft im Browser, dass die Startseite sauber bleibt: tippt sich zufällig durch die App und verlässt jedes Blatt auf allen Wegen.
// Aufruf: npm start, dann node werkstatt/rundgang.cjs [Adresse]. Braucht Playwright, das nicht zur App gehört.
const { chromium } = require('playwright');
const ADRESSE = process.argv[2] ?? 'http://localhost:8000/', SCHRITTE = 260;

async function rundgang(browser, { felder, standort }, nr) {
  const kontext = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'de-DE', serviceWorkers: 'block', permissions: standort ? ['geolocation'] : [], geolocation: { latitude: 50.55, longitude: 7.95, accuracy: 5 } });
  const seite = await kontext.newPage(), funde = [], spur = []; seite.on('pageerror', (e) => funde.push(`Fehler: ${e.message}`));
  await seite.goto(ADRESSE); await seite.waitForSelector('.start');
  await seite.evaluate(async (n) => {
    const { setze } = await import(new URL('js/db.js', location.href)), ring = (x) => [[x, 0], [x + 150, 0], [x + 150, 150], [x, 150]];
    for (let i = 0; i < n; i++) await setze('felder', { id: `f${i}`, name: `Wiese ${i}`, teile: [ring(i * 400)], am: 1, landwirt: i ? 'hof-karl' : null });
    if (n) { await setze('landwirte', { id: 'hof-karl', name: 'Karl', farbe: 'blau', notiz: '', am: 1, geaendert: 1 }); localStorage.setItem('ackerlotse.version', '999'); }
  }, felder);
  await seite.reload(); await seite.waitForSelector('.start'); await seite.waitForTimeout(400);
  let same = nr * 97 + 11, heim = 0; const wurf = (k) => (same = same * 16807 % 2147483647) % k;
  const stand = () => seite.evaluate(() => { const b = document.getElementById('blatt'), app = document.getElementById('app'); return { start: !!app.querySelector('.start'), blatt: b.querySelector('h2')?.textContent ?? null, decke: !!b.querySelector('.decke'), teile: app.childElementCount, schub: scrollY }; });
  for (let i = 0; i < SCHRITTE; i++) {
    const vor = await stand(), raus = vor.blatt && wurf(4) === 0 ? ['×', 'Zurück', 'Escape', 'daneben'][wurf(vor.decke ? 4 : 3)] : null; let was = raus;
    if (raus === '×') await seite.click('.schliessen'); else if (raus === 'Zurück') await seite.evaluate(() => history.back()); else if (raus === 'Escape') await seite.keyboard.press('Escape'); else if (raus) await seite.evaluate(() => document.querySelector('.decke').click());
    else was = await seite.evaluate((r) => {
      const wo = document.querySelector('.decke') ? document.getElementById('blatt') : document;
      for (const f of wo.querySelectorAll('input[type=text]:not([inputmode]),textarea')) if (r % 3 === 0) { f.value = `Test ${r % 50}`; f.dispatchEvent(new Event('input')); }
      const alle = [...wo.querySelectorAll('button')].filter((k) => k.offsetParent && !/installieren|senden|sichern|Sicherung|Datei|teilen/i.test(k.textContent)), k = alle[r % alle.length]; k?.click(); return k?.textContent || k?.ariaLabel;
    }, wurf(1e6));
    await seite.waitForTimeout(60); const nach = await stand(), kam = !vor.start && nach.start; spur.push(was); if (kam) heim++;
    const fund = !nach.start ? null : nach.blatt && !nach.decke ? 'Kartenblatt liegt auf der Startseite' : nach.blatt && kam ? 'Blatt ist mit auf die Startseite gekommen' : nach.blatt && raus ? 'Blatt ging nicht zu' : nach.teile !== 1 || nach.schub ? 'Reste oder verschobene Seite' : null;
    if (fund) { funde.push(`${fund} („${nach.blatt}“): ${spur.slice(-3).join(' > ')}`); break; }
  }
  await kontext.close(); return { heim, funde };
}
(async () => {
  const browser = await chromium.launch();
  const alle = await Promise.all([{ felder: 2, standort: true }, { felder: 2, standort: false }, { felder: 0, standort: true }, { felder: 1, standort: true }].map((f, i) => rundgang(browser, f, i)));
  await browser.close(); const funde = alle.flatMap((a) => a.funde);
  console.log(funde.length ? funde.join('\n') : `Startseite war immer sauber, ${alle.reduce((n, a) => n + a.heim, 0)}-mal dorthin zurückgekehrt`); process.exit(funde.length ? 1 : 0);
})();
