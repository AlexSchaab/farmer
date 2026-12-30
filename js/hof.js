// Rechnen für die Startseite: Sonne, Jahreszahlen, Profil. Ohne Oberfläche, damit es sich testen lässt.
import { ORIGIN } from './geo.js';

const TAG = 86_400_000, MIN = 60_000, rad = Math.PI / 180;
/** Sonnenaufgang und -untergang im Startgebiet, auf wenige Minuten genau und ohne Internet */
export function sonne(datum = new Date()) {
  const mittag = new Date(datum); mittag.setHours(12, 0, 0, 0);
  const n = Math.round(mittag / TAG + 2440587.5 - 2451545), j = n - ORIGIN[0] / 360;
  const m = (357.5291 + .98560028 * j) % 360 * rad, mitte = 1.9148 * Math.sin(m) + .02 * Math.sin(2 * m) + .0003 * Math.sin(3 * m);
  const l = (m / rad + mitte + 180 + 102.9372) * rad, hoch = 2451545 + j + .0053 * Math.sin(m) - .0069 * Math.sin(2 * l);
  const dekl = Math.asin(Math.sin(l) * Math.sin(23.44 * rad)), b = ORIGIN[1] * rad;
  const halb = Math.acos((Math.sin(-.833 * rad) - Math.sin(b) * Math.sin(dekl)) / (Math.cos(b) * Math.cos(dekl))) / (2 * Math.PI);
  const zeit = (jd) => new Date((jd - 2440587.5) * TAG);
  return { auf: zeit(hoch - halb), unter: zeit(hoch + halb) };
}
export function licht(jetzt = new Date()) {
  const { auf, unter } = sonne(jetzt), t = +jetzt;
  if (t < auf - 40 * MIN || t > +unter + 40 * MIN) return 'nacht';
  return t < +auf + 60 * MIN ? 'morgen' : t > unter - 75 * MIN ? 'abend' : 'tag';
}
export const gruss = (jetzt = new Date()) => { const h = jetzt.getHours(); return h >= 4 && h < 11 ? 'Guten Morgen' : h >= 11 && h < 18 && jetzt < sonne(jetzt).unter ? 'Guten Tag' : 'Guten Abend'; };
export function tageslicht(jetzt = new Date()) {
  const { auf, unter } = sonne(jetzt), uhr = (d) => d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  if (jetzt < auf) return `Die Sonne geht um ${uhr(auf)} auf`;
  if (jetzt > unter) { const morgen = new Date(jetzt); morgen.setDate(morgen.getDate() + 1); return `Morgen geht die Sonne um ${uhr(sonne(morgen).auf)} auf`; }
  const rest = Math.round((unter - jetzt) / MIN), h = Math.floor(rest / 60);
  return `Noch ${h ? `${h} Std.${rest % 60 ? ` ${rest % 60} Min.` : ''}` : `${rest} Min.`} hell, bis ${uhr(unter)}`;
}
/** Kalendertage, nicht 24-Stunden-Blöcke: gestern Abend ist gestern */
export function vorTagen(t, jetzt = new Date()) {
  const null0 = (d) => new Date(d).setHours(0, 0, 0, 0), n = Math.round((null0(jetzt) - null0(t)) / TAG);
  return n <= 0 ? 'heute' : n === 1 ? 'gestern' : `vor ${n} Tagen`;
}
export function jahr(fahrten, j = new Date().getFullYear()) {
  const f = fahrten.filter((x) => new Date(x.start).getFullYear() === j), summe = (w) => f.reduce((s, x) => s + (w(x) || 0), 0);
  return { fahrten: f.length, qm: summe((x) => x.meter * x.breite), meter: summe((x) => x.meter), ms: summe((x) => x.ende - x.start) };
}
const FELD = { name: 24, hof: 32, pferd: 24, fell: 12 };
/** Nur bekannte Felder, nur Text, begrenzt lang. Gilt auch für fremde Sicherungsdateien. */
export const sauberesProfil = (p) => Object.fromEntries(Object.entries(FELD).map(([k, n]) => [k, typeof p?.[k] === 'string' ? p[k].trim().slice(0, n) : '']));
