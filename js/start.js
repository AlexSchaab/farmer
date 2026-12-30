// Startseite: Begrüßung mit Schlepper, darunter die Module. Jedes Modul beschreibt sich selbst (siehe ackerlotse() in app.js),
// die Startseite zeichnet alle gleich. Ein neues Modul ist ein weiterer Eintrag in der Liste.
import { art, katVon } from './arten.js';
import { flaeche, hektar, inFlaeche, kasten } from './geo.js';
import { gruss, licht, tageslicht, vorTagen } from './hof.js';
import { el, knopf } from './kern.js';
import { LICHT, himmelBild, schlepper } from './himmel.js';

/** Kopf mit Himmel, Gruß und Schlepper davor. */
export function kopf(profil, { beiProfil, beiEinstellungen, zeichen }) {
  const jetzt = new Date(), l = licht(jetzt), [oben, mitte, unten] = LICHT[l];
  const kopf2 = el('header.hof', { 'data-licht': l, style: `--himmel:linear-gradient(${oben},${mitte} 42%,${unten} 78%)` },
    el('div.himmel', { html: himmelBild(l), 'aria-hidden': 'true' }),
    el('div.gruss', el('h1', profil.name ? [`${gruss(jetzt)},`, el('br'), profil.name] : gruss(jetzt)), el('p', jetzt.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })), el('p.hell', tageslicht(jetzt))),
    el('div.vorn', { html: schlepper(l), 'aria-hidden': 'true' }),
    el('div.hofzeile', el('b', `${profil.hof || 'Mein Hof'}${profil.pferd ? ` mit ${profil.pferd}` : ''}`), knopf(zeichen, beiEinstellungen, 'rund', { 'aria-label': 'Einstellungen' })),
    !profil.name && knopf('Stell dich vor', beiProfil, 'schild'));
  kopf2.himmel = oben; return kopf2;
}

/** modul: { name, satz, vorschau(canvas), quelle, zahlen: [[Wert, Text]], oeffne, haupt: [Text, Aktion], start: Element statt des Hauptknopfs oder null, vorab: Element ganz oben oder null, taten: [[Text, Aktion]], mehr: [Elemente] }, fuss: Element oder Liste ganz unten */
export function startseite(kopfteil, module, fuss) {
  return el('div.start', kopfteil, el('div.module', module.map((m) => {
    const bild = el('canvas', { 'aria-hidden': 'true' });
    new ResizeObserver(() => { if (bild.clientWidth) m.vorschau(bild); }).observe(bild);
    return el('section.modul', { 'aria-label': m.name },
      m.vorab, m.start ?? knopf(m.haupt[0], m.haupt[1], m.vorab ? 'zweit gross' : 'haupt gross'),
      el('div.modulkarte',
        knopf([el('span.vorschau', bild, el('small', m.quelle)), el('span.modulname', el('b', m.name), el('span', m.satz))], m.oeffne, 'oeffner', { 'aria-label': `${m.name} öffnen. ${m.satz}` }),
        m.zahlen.length > 0 && el('div.kacheln', m.zahlen.map(([z, t]) => el('span', el('b', z), t))),
        el('div.taten', m.taten.map(([t, a]) => knopf(t, a)))),
      m.mehr);
  }), fuss));
}

const rund = (n) => Math.round(n * 10) / 10;
/** Eine Fläche als kleine Karte mit ihrem echten Umriss und ihren Steinen. wem: { name, farbe } bei einem anderen Landwirt */
export function flaechenKarte(f, steine, tipp, wem = null) {
  const [a, b, c, d] = kasten(f.teile.flat()), gross = Math.max(c - a, d - b, 1), s = 88 / gross, x0 = 50 - (a + c) / 2 * s, y0 = 50 + (b + d) / 2 * s;
  const pfad = f.teile.map((t) => `M${t.map(([x, y]) => `${rund(x0 + x * s)} ${rund(y0 - y * s)}`).join('L')}Z`).join('');
  const punkte = steine.filter((q) => inFlaeche(f, [q.x, q.y])).map((q) => `<circle cx="${rund(x0 + q.x * s)}" cy="${rund(y0 - q.y * s)}" r="2.8"${katVon(q) === 'stein' ? '' : ` style="fill:${art(q.kat).wert}"`}/>`).join('');
  return knopf([el('span', { html: `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${pfad}"/>${punkte}</svg>` }), el('b', f.name), wem && el('small.wem', wem.name), el('small', hektar(f.teile.reduce((n, t) => n + flaeche(t), 0))), el('small', f.zuletzt ? `Befahren ${vorTagen(f.zuletzt)}` : 'Noch nicht befahren')], tipp, 'flaeche', wem ? { style: `--akzent:${wem.farbe}` } : {});
}
export function jahresBand(j, jahrZahl) {
  if (!j.fahrten) return null;
  const min = Math.round(j.ms / 60_000), wert = (z, t) => el('span', el('b', z), t);
  return el('section.jahr', el('h2', `Dein Jahr ${jahrZahl}`), el('div', wert(hektar(j.qm), 'bearbeitet, grob'), wert(min < 60 ? `${min} min` : `${(min / 60).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Std.`, 'auf dem Schlepper'), wert(String(j.fahrten), j.fahrten === 1 ? 'Fahrt' : 'Fahrten')));
}
