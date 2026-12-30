// Hinweise an Ort und Stelle zeigen. Texte und Zählung stehen in anleitung.js.
import { AB, Merker, TIPPS } from './anleitung.js';
import { el, knopf, melde, speicher, werte } from './kern.js';

export const merker = new Merker({ laden: () => speicher.lies('tipps', {}), sichern: (s) => speicher.setze('tipps', s), an: () => werte.tipps });

/** Knopf zum Abschalten, erst ab dem fünften Mal. null davor */
export const nieKnopf = (id, stand, danach, text = 'Nicht mehr zeigen') => stand.abschaltbar ? knopf(text, () => { merker.nieWieder(id); danach(); melde('Der Hinweis kommt nicht mehr. Zurückholen geht in den Einstellungen.', 4500); }, 'tippknopf nie') : null;
/**
 * Hinweis als Kasten, null wenn er abgeschaltet ist oder gerade weggetippt wurde. Direkt in el() einsetzbar.
 * verstanden: Knopf zum Wegtippen, für Hinweise die nicht mit einem Blatt verschwinden. taten: weitere Knöpfe
 */
export function tipp(id, { verstanden = false, taten = [], klasse = '', danach } = {}) {
  const stand = merker.zeige(id); if (!stand) return null;
  const { titel, text, schritte, fuss } = TIPPS[id], weg = () => { box.remove(); danach?.(); };
  const reihe = [...taten, verstanden && knopf('Verstanden', () => { merker.verstanden(id); weg(); }, 'tippknopf'), nieKnopf(id, stand, weg)].filter(Boolean);
  const box = el(`section.tipp${klasse && '.' + klasse}`, { 'aria-label': titel ?? 'Hinweis' }, titel && el('b', titel), text && el('p', text), schritte && el('ol', schritte.map((s) => el('li', s))), fuss && el('p.matt', fuss), reihe.length > 0 && el('div.tippreihe', reihe));
  return box;
}
export const erklaerung = `Jeden Hinweis kannst du abschalten, sobald du ihn ${AB}-mal gesehen hast. Warnungen vor Steinen bleiben immer an.`;
