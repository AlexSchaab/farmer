// Welche Fläche ist als Nächstes dran, und wie kommt man hin? Reines Rechnen ohne Oberfläche, die Blätter stehen in app.js.
// Die Liste (plan) ist [{ id, am, hand }] in der Reihenfolge, in der gefahren wird. am: seit wann sie ansteht. hand: selbst ab- oder wieder angehakt
import { bearbeitet, GANZ } from './gemaeht.js';
import { flaeche, her, inFlaeche, innenpunkt, richtung, weite } from './geo.js';
import { entfernung } from './startklar.js';

/** Punkt in der größten Teilfläche */
export const mitteVon = (f) => innenpunkt(f.teile.reduce((a, b) => flaeche(b) > flaeche(a) ? b : a));
/** Fertig ist, was man abhakt oder befahren hat, seit es auf der Liste steht. Liefert { feld, fertig }, gelöschte Flächen fehlen. */
export function planStand(plan, { fahrten, felder }) {
  return plan.map((e) => ({ e, feld: felder.find((f) => f.id === e.id) })).filter((x) => x.feld).map(({ e, feld }) => ({
    feld, fertig: e.hand ?? bearbeitet(fahrten.filter((f) => f.start >= e.am), felder).some((b) => b.feld.id === e.id && b.anteil >= GANZ),
  }));
}
/** Antippen nimmt eine Fläche auf die Liste oder wieder herunter. Neue kommen ans Ende. */
export const waehle = (plan, id, jetzt = Date.now()) => plan.some((e) => e.id === id) ? plan.filter((e) => e.id !== id) : [...plan, { id, am: jetzt }];
export const hakeAb = (plan, id, an) => plan.map((e) => e.id === id ? { ...e, hand: an } : e);
/** Kurze Wege: immer zur nächstgelegenen Fläche weiter. p: Start, ohne Ort beginnt es bei der ersten */
export function kurzeWege(plan, felder, p = null) {
  const rest = plan.filter((e) => felder.some((f) => f.id === e.id)), feld = (e) => felder.find((f) => f.id === e.id), aus = [];
  if (!p && rest.length) { aus.push(rest.shift()); p = mitteVon(feld(aus[0])); }
  while (rest.length) { const e = rest.reduce((a, b) => entfernung(feld(b), p) < entfernung(feld(a), p) ? b : a); rest.splice(rest.indexOf(e), 1); aus.push(e); p = mitteVon(feld(e)); }
  return aus;
}
/**
 * Nächste Fläche: erst die Liste in ihrer Reihenfolge, danach das Wenden, das Nächstgelegene zuerst.
 * offen: [{ feld, liste }], liste: Kennung der Liste zum Wenden oder null für die eigene. ohne: Flächen, auf denen man schon ist
 * Liefert { feld, liste, weg, wohin } oder null. weg und wohin sind null, wenn der Ort unbekannt ist.
 */
export function naechste(offen, { p = null, ohne = [] } = {}) {
  const da = offen.filter((e) => !ohne.includes(e.feld.id)), eigene = da.find((e) => e.liste == null);
  const n = eigene ?? (p ? da.reduce((a, b) => !a || entfernung(b.feld, p) < entfernung(a.feld, p) ? b : a, null) : da[0]);
  return n ? { ...n, ...lageVon(n.feld, p) } : null;
}
const WOHIN = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'];
/** Luftlinie in Metern und Himmelsrichtung von p zur Fläche */
export function lageVon(f, p) {
  if (!p) return { weg: null, wohin: null };
  const m = mitteVon(f), weg = entfernung(f, p); return { weg, wohin: inFlaeche(f, p) || weite(p, m) < 1 ? null : WOHIN[(Math.round(richtung(p, m) / (Math.PI / 4)) + 8) % 8] };
}
/** Adressen, die den Weg vom jetzigen Ort zur Fläche öffnen. Apple versteht „directions“ ab iOS 18.4. */
export function wegAdressen(f) {
  const [lon, lat] = her(mitteVon(f)), ort = `${lat.toFixed(5)},${lon.toFixed(5)}`;
  return { google: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(ort)}&travelmode=driving`, apple: `https://maps.apple.com/directions?destination=${ort}&mode=driving` };
}
