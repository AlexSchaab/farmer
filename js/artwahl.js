// Bedienteile für Kategorien: Zeichen, Kacheln zum Antippen, Farbwahl.
import { FARBEN } from './arten.js';
import { el, knopf } from './kern.js';

/** Rundes Zeichen wie auf der Karte. Eigene Namen kommen nur als Text hinein. */
export const artZeichen = (a) => el('span.artzeichen', { style: `background:${a.wert}`, 'aria-hidden': 'true', ...(a.bild && { html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${a.bild}"/></svg>` }) }, a.buchstabe);
/** arten: Beschreibungen aus arten.js. tipp(id) */
export const artKacheln = (arten, tipp, gewaehlt = null) => el('div.arten', arten.map((a) => knopf([artZeichen(a), el('span', a.kurz ?? a.name)], () => tipp(a.id), '', gewaehlt ? { 'aria-pressed': a.id === gewaehlt } : {})));
export function farbWahl(farbe) {
  const namen = { blau: 'Blau', tuerkis: 'Türkis', violett: 'Violett', pink: 'Pink', rot: 'Rot', braun: 'Braun', grau: 'Grau' };
  const box = el('div.farben', { role: 'group', 'aria-label': 'Farbe' }, Object.entries(FARBEN).map(([k, wert]) => {
    const b = knopf('', () => { box.wert = k; for (const x of box.children) x.setAttribute('aria-pressed', x === b); }, '', { style: `background:${wert}`, 'aria-label': namen[k], 'aria-pressed': k === farbe }); return b;
  }));
  box.wert = farbe; return box;
}
