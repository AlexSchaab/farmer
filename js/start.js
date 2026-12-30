// Startseite: Begrüßung mit Pferd, darunter die Module. Jedes Modul beschreibt sich selbst (siehe ackerlotse() in app.js),
// die Startseite zeichnet alle gleich. Ein neues Modul ist ein weiterer Eintrag in der Liste.
import { art, katVon } from './arten.js';
import { flaeche, hektar, inFlaeche, kasten } from './geo.js';
import { gruss, licht, tageslicht, vorTagen } from './hof.js';
import { el, knopf } from './kern.js';
import { FELLE, LICHT, szene } from './pferd.js';

/** Kopf mit Himmel, Pferd und Gruß. Wird alle paar Minuten neu gebaut, damit das Licht stimmt. */
export function kopf(profil, { beiProfil, beiEinstellungen, zeichen }) {
  const jetzt = new Date(), l = licht(jetzt), [oben, unten, , , , , , mitte] = LICHT[l];
  const kopf2 = el('header.hof', { style: `background:linear-gradient(${oben},${mitte} 42%,${unten} 74%)` },
    el('div.szene', { html: szene(l, profil.fell) }),
    el('div.hofzeile', el('b', profil.hof || 'Mein Hof'), knopf(zeichen, beiEinstellungen, 'rund', { 'aria-label': 'Einstellungen' })),
    el('div.gruss', el('h1', profil.name ? [`${gruss(jetzt)},`, el('br'), profil.name] : gruss(jetzt)), el('p', jetzt.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })), el('p.hell', tageslicht(jetzt))),
    profil.pferd ? knopf(profil.pferd, beiProfil, 'schild', { 'aria-label': `${profil.pferd}, Name und Pferd ändern` }) : !profil.name && knopf('Stell dich vor', beiProfil, 'schild'));
  kopf2.himmel = oben; return kopf2;
}

/** modul: { name, satz, vorschau(canvas), quelle, zahlen: [[Wert, Text]], oeffne, haupt: [Text, Aktion], taten: [[Text, Aktion]], mehr: [Elemente] }, fuss: Element ganz unten */
export function startseite(kopfteil, module, fuss) {
  return el('div.start', kopfteil, el('div.module', module.map((m) => {
    const bild = el('canvas', { 'aria-hidden': 'true' });
    new ResizeObserver(() => { if (bild.clientWidth) m.vorschau(bild); }).observe(bild);
    return el('section.modul', { 'aria-label': m.name },
      knopf(m.haupt[0], m.haupt[1], 'haupt gross'),
      el('div.modulkarte',
        knopf([el('span.vorschau', bild, el('small', m.quelle)), el('span.modulname', el('b', m.name), el('span', m.satz))], m.oeffne, 'oeffner', { 'aria-label': `${m.name} öffnen. ${m.satz}` }),
        m.zahlen.length > 0 && el('div.kacheln', m.zahlen.map(([z, t]) => el('span', el('b', z), t))),
        el('div.taten', m.taten.map(([t, a]) => knopf(t, a)))),
      m.mehr);
  }), fuss));
}

const rund = (n) => Math.round(n * 10) / 10;
/** Eine Fläche als kleine Karte mit ihrem echten Umriss und ihren Steinen */
export function flaechenKarte(f, steine, tipp) {
  const [a, b, c, d] = kasten(f.teile.flat()), gross = Math.max(c - a, d - b, 1), s = 88 / gross, x0 = 50 - (a + c) / 2 * s, y0 = 50 + (b + d) / 2 * s;
  const pfad = f.teile.map((t) => `M${t.map(([x, y]) => `${rund(x0 + x * s)} ${rund(y0 - y * s)}`).join('L')}Z`).join('');
  const punkte = steine.filter((q) => inFlaeche(f, [q.x, q.y])).map((q) => `<circle cx="${rund(x0 + q.x * s)}" cy="${rund(y0 - q.y * s)}" r="2.8"${katVon(q) === 'stein' ? '' : ` style="fill:${art(q.kat).wert}"`}/>`).join('');
  return knopf([el('span', { html: `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${pfad}"/>${punkte}</svg>` }), el('b', f.name), el('small', hektar(f.teile.reduce((n, t) => n + flaeche(t), 0))), el('small', f.zuletzt ? `Befahren ${vorTagen(f.zuletzt)}` : 'Noch nicht befahren')], tipp, 'flaeche');
}
export function jahresBand(j, jahrZahl) {
  if (!j.fahrten) return null;
  const min = Math.round(j.ms / 60_000), wert = (z, t) => el('span', el('b', z), t);
  return el('section.jahr', el('h2', `Dein Jahr ${jahrZahl}`), el('div', wert(hektar(j.qm), 'gemäht, grob'), wert(min < 60 ? `${min} min` : `${(min / 60).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Std.`, 'auf dem Schlepper'), wert(String(j.fahrten), j.fahrten === 1 ? 'Fahrt' : 'Fahrten')));
}
export function fellWahl(fell) {
  const box = el('div.felle', { role: 'group', 'aria-label': 'Fellfarbe' }, Object.entries(FELLE).map(([k, [name, f, , , m]]) => {
    const b = knopf([el('i', { style: `background:linear-gradient(115deg,${f} 58%,${m} 59%)` }), name], () => { box.wert = k; for (const x of box.children) x.setAttribute('aria-pressed', x === b); }, '', { 'aria-pressed': k === fell });
    return b;
  }));
  box.wert = fell; return box;
}
