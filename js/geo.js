// Rechnen in Metern um einen festen Punkt mitten im Startgebiet. x zeigt nach Osten, y nach Norden.
// ORIGIN und Maßstab müssen zu werkstatt/gebiet.py passen. Nie ändern: Gespeicherte Flächen und Steine hängen daran.
export const ORIGIN = [7.80, 50.565];
const p0 = ORIGIN[1] * Math.PI / 180;
const KX = 111412.84 * Math.cos(p0) - 93.5 * Math.cos(3 * p0);
const KY = 111132.954 - 559.822 * Math.cos(2 * p0) + 1.175 * Math.cos(4 * p0);

export const hin = (lon, lat) => [(lon - ORIGIN[0]) * KX, (lat - ORIGIN[1]) * KY];
export const her = ([x, y]) => [ORIGIN[0] + x / KX, ORIGIN[1] + y / KY];
export const weite = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Fahrtrichtung in Bogenmaß, 0 = Norden, im Uhrzeigersinn */
export const richtung = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
export const drehung = (von, nach) => { const d = (nach - von) % (2 * Math.PI); return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d; };
export const voraus = ([x, y], kurs, m) => [x + Math.sin(kurs) * m, y + Math.cos(kurs) * m];

/** Punkte aus gebiet.json: Dezimeter, erster absolut, danach Differenzen */
export function entpacke(z) {
  const aus = []; let x = 0, y = 0;
  for (let i = 0; i < z.length; i += 2) aus.push([(x += z[i]) / 10, (y += z[i + 1]) / 10]);
  return aus;
}
export function kasten(ring) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const [x, y] of ring) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; }
  return [a, b, c, d];
}
const mitVorzeichen = (r) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return s / 2; };
export const flaeche = (ring) => Math.abs(mitVorzeichen(ring));
export function schwerpunkt(r) {
  const [ox, oy] = r[0]; let s = 0, x = 0, y = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const ax = r[j][0] - ox, ay = r[j][1] - oy, bx = r[i][0] - ox, by = r[i][1] - oy, k = ax * by - bx * ay;
    s += k; x += (ax + bx) * k; y += (ay + by) * k;
  }
  return Math.abs(s) < 1e-6 ? r[0] : [ox + x / (3 * s), oy + y / (3 * s)];
}
export function drin(r, [x, y]) {
  let innen = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [ax, ay] = r[i], [bx, by] = r[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) innen = !innen;
  }
  return innen;
}
export function zurStrecke(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
export function zumRand(ring, p) { let m = Infinity; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) m = Math.min(m, zurStrecke(p, ring[j], ring[i])); return m; }
/** Ein Punkt sicher in der Fläche, auch bei L-förmigen Feldern */
export function innenpunkt(ring) {
  const s = schwerpunkt(ring);
  if (drin(ring, s) && zumRand(ring, s) > 3) return s;
  const [a, b, c, d] = kasten(ring); let best = ring[0], w = -1;
  for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) { const p = [a + (c - a) * i / 16, b + (d - b) * j / 16]; if (drin(ring, p)) { const r = zumRand(ring, p); if (r > w) { w = r; best = p; } } }
  return best;
}
/** Douglas-Peucker für eine offene Linie */
export function vereinfache(l, t) {
  if (l.length < 3) return l;
  let w = 0, k = 0;
  for (let i = 1; i < l.length - 1; i++) { const d = zurStrecke(l[i], l[0], l.at(-1)); if (d > w) { w = d; k = i; } }
  return w > t ? [...vereinfache(l.slice(0, k + 1), t).slice(0, -1), ...vereinfache(l.slice(k), t)] : [l[0], l.at(-1)];
}
export function vereinfacheRing(r, t) {
  let k = 0, w = 0; r.forEach((p, i) => { const d = weite(p, r[0]); if (d > w) { w = d; k = i; } });
  return [...vereinfache(r.slice(0, k + 1), t).slice(0, -1), ...vereinfache([...r.slice(k), r[0]], t).slice(0, -1)];
}
/** Schiebt den Rand um m nach außen, z. B. um die halbe Arbeitsbreite nach dem Umfahren */
export function weiter(r, m) {
  const s = mitVorzeichen(r) > 0 ? 1 : -1, n = r.length;
  return r.map((p, i) => {
    const a = r[(i + n - 1) % n], b = r[(i + 1) % n];
    const l1 = weite(a, p) || 1, l2 = weite(p, b) || 1;
    const n1 = [(p[1] - a[1]) / l1 * s, -(p[0] - a[0]) / l1 * s], n2 = [(b[1] - p[1]) / l2 * s, -(b[0] - p[0]) / l2 * s];
    const x = n1[0] + n2[0], y = n1[1] + n2[1], k = Math.min(2, 2 / Math.max(.2, x * x + y * y));
    return [p[0] + x * k * m, p[1] + y * k * m];
  });
}
export const inFlaeche = (feld, p) => feld.teile.some((t) => drin(t, p));
export const hektar = (qm) => qm < 1000 ? `${Math.round(qm)} m²` : `${(qm / 1e4).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ha`;
