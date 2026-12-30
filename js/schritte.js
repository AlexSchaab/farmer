// Küchentest: In der Wohnung taugt GPS nicht, es springt um 10 bis 30 Meter. Deshalb zählt die App Schritte und liest den Kompass.
// Ein Schritt in der Küche wird auf dem Feld zu mehreren Metern.
import { drehung } from './geo.js';

export class Schrittzaehler {
  constructor() { this.ruhe = 9.81; this.glatt = 0; this.oben = false; this.letzter = -1e9; }
  /** Beschleunigung samt Erdanziehung in m/s², Zeit in ms. true bei jedem Schritt. */
  miss(a, t) {
    this.ruhe += (a - this.ruhe) * .02; this.glatt += (a - this.ruhe - this.glatt) * .35;
    if (this.oben) { if (this.glatt < .2) this.oben = false; return false; }
    if (this.glatt < .9 || t - this.letzter < 320) return false;
    this.oben = true; this.letzter = t; return true;
  }
}

/** Fragt auf dem iPhone nach den Sensoren. Muss direkt aus einem Tipp heraus laufen. */
export async function sensorenErlaubt() {
  if (typeof DeviceMotionEvent === 'undefined') return false;
  try {
    const fragen = [DeviceMotionEvent, window.DeviceOrientationEvent].filter((E) => E?.requestPermission).map((E) => E.requestPermission());
    return (await Promise.all(fragen)).every((a) => a === 'granted');
  } catch { return false; }
}

/** Ortung aus Schritten. start: [x, y], schritt: Meter auf dem Feld je Schritt */
export function schrittOrtung(start, schritt) {
  const z = new Schrittzaehler(); let [x, y] = start, kurs = null, zuletzt = 0, dauer = 600, n = 0, genaues = false, daten = false;
  const bewegt = (e) => {
    const a = e.accelerationIncludingGravity; if (a?.x == null) return;
    daten = true;
    if (!z.miss(Math.hypot(a.x, a.y, a.z), e.timeStamp)) return;
    const jetzt = Date.now(); dauer = Math.min(1500, Math.max(350, jetzt - zuletzt)); zuletzt = jetzt; n++;
    x += Math.sin(kurs ?? 0) * schritt; y += Math.cos(kurs ?? 0) * schritt;
  };
  const gedreht = (e) => {
    let k;
    if (Number.isFinite(e.webkitCompassHeading)) k = e.webkitCompassHeading;
    else if (e.alpha != null) { if (e.type === 'deviceorientationabsolute') genaues = true; else if (genaues) return; k = 360 - e.alpha; } else return;
    k = (k + (screen.orientation?.angle ?? 0)) * Math.PI / 180;
    kurs = kurs == null ? k : kurs + drehung(kurs, k) * .15;
  };
  addEventListener('devicemotion', bewegt); addEventListener('deviceorientationabsolute', gedreht); addEventListener('deviceorientation', gedreht);
  return {
    lage: () => ({ x, y, kurs: kurs ?? 0, tempo: Date.now() - zuletzt < 1300 ? schritt / dauer * 1000 : 0, genau: 1, alter: 0 }),
    get schritte() { return n; }, get daten() { return daten; },
    stopp() { removeEventListener('devicemotion', bewegt); removeEventListener('deviceorientationabsolute', gedreht); removeEventListener('deviceorientation', gedreht); },
  };
}

/** Virtueller Schlepper: gas und lenk von -1 bis 1, vom Steuerfeld oder den Pfeiltasten */
export function lenkOrtung(start, kurs = 0) {
  let [x, y] = start, v = 0, t = performance.now(), gas = 0, lenk = 0; const tasten = new Set();
  const runter = (e) => { if (e.key.startsWith('Arrow') && !e.target.closest?.('input')) { tasten.add(e.key); e.preventDefault(); } }, hoch = (e) => tasten.delete(e.key);
  addEventListener('keydown', runter); addEventListener('keyup', hoch);
  return {
    steuere(g, l) { gas = g; lenk = l; },
    lage() {
      const jetzt = performance.now(), d = Math.min(.1, (jetzt - t) / 1000); t = jetzt;
      const g = tasten.has('ArrowUp') ? 1 : tasten.has('ArrowDown') ? -.5 : gas, l = tasten.has('ArrowLeft') ? -1 : tasten.has('ArrowRight') ? 1 : lenk;
      v += (g * 5 - v) * Math.min(1, d * 3); if (Math.abs(v) < .05) v = 0;
      kurs += l * d * 1.1 * Math.min(1, Math.abs(v) / 1.5) * Math.sign(v || 1);
      x += Math.sin(kurs) * v * d; y += Math.cos(kurs) * v * d;
      return { x, y, kurs, tempo: Math.abs(v), genau: 1, alter: 0 };
    },
    stopp() { removeEventListener('keydown', runter); removeEventListener('keyup', hoch); },
  };
}
