// Küchentest: In der Wohnung taugt GPS nicht, es springt um 10 bis 30 Meter. Deshalb zählt die App Schritte und misst die Drehung.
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

const GRAD = Math.PI / 180;
/** Wohin zeigt das Handy? Rechnet die Neigung heraus: flach zählt die Oberkante, aufrecht die Rückseite. Winkel in Grad. */
export function blickrichtung(alpha, beta, gamma, schirm = 0) {
  const a = alpha * GRAD, b = beta * GRAD, g = gamma * GRAD, w = schirm * GRAD, { sin, cos } = Math;
  const x = [cos(a) * cos(g) - sin(a) * sin(b) * sin(g), cos(g) * sin(a) + cos(a) * sin(b) * sin(g)];
  const y = [-cos(b) * sin(a), cos(a) * cos(b)];
  const z = [cos(a) * sin(g) + cos(g) * sin(a) * sin(b), sin(a) * sin(g) - cos(a) * cos(g) * sin(b)];
  return Math.atan2(x[0] * sin(w) + y[0] * cos(w) - z[0], x[1] * sin(w) + y[1] * cos(w) - z[1]);
}

const KOMPASS_ZEIT = 60_000; // ms: So träge zieht der Kompass den Kreisel nach

/**
 * Koppelt Schritte und Richtung zu einem Ort. Die Drehung kommt vom Kreisel (in „deviceorientation“ steckt er samt Neigung).
 * Der Kompass allein taugt drinnen nicht: Metall verbiegt ihn je nach Richtung anders, dann liegt der Rückweg neben dem Hinweg
 * und der Ort wandert mit jeder Runde. Er stellt deshalb nur den Anfang ein und gleicht danach sehr langsam ab.
 * Reine Rechnung, damit werkstatt/bericht.mjs einen Fehlerbericht nachspielen kann.
 */
export class Koppler {
  constructor([x, y], schritt) { Object.assign(this, { x, y, schritt, zaehler: new Schrittzaehler(), rel: null, versatz: null, spur: [], n: 0, seitAnker: 0, zuletzt: -1e9, dauer: 600 }); }
  get kurs() { return this.rel == null ? this.absolut ?? 0 : this.rel + (this.versatz ?? 0); }
  /** r: Richtung vom Kreisel, k: Richtung vom Kompass, beide in Bogenmaß oder null. t in ms */
  richte(r, k, t) {
    if (r != null) this.rel = r;
    if (k != null) {
      if (this.rel == null) this.absolut = k;
      else {
        const soll = k - this.rel, d = Math.min(200, t - (this.kompassT ?? t)); this.kompassT = t;
        this.versatz = this.versatz == null ? soll : this.versatz + drehung(this.versatz, soll) * (1 - Math.exp(-d / KOMPASS_ZEIT));
      }
    }
    if (r == null && k == null) return;
    this.spur.push([t, this.kurs]); while (this.spur.length > 1 && this.spur[0][0] < t - 700) this.spur.shift();
  }
  /** Beschleunigung samt Erdanziehung. true bei einem Schritt */
  bewege(a, t) {
    if (!this.zaehler.miss(a, t)) return false;
    // Über einen ganzen Schritt mitteln: Beim Gehen pendelt das Handy hin und her.
    let sx = 0, sy = 0; for (const [, k] of this.spur) { sx += Math.sin(k); sy += Math.cos(k); }
    const k = this.spur.length ? Math.atan2(sx, sy) : this.kurs, gedreht = this.spur.length ? Math.abs(drehung(this.spur[0][1], this.spur.at(-1)[1])) : 0;
    // Wer sich auf der Stelle umdreht, tritt auch auf, kommt aber nicht voran.
    const m = this.schritt * (gedreht > 60 * GRAD ? 0 : gedreht > 30 * GRAD ? .5 : 1);
    this.x += Math.sin(k) * m; this.y += Math.cos(k) * m;
    this.dauer = Math.min(1500, Math.max(350, t - this.zuletzt)); this.zuletzt = t; this.n++; this.seitAnker++;
    return true;
  }
  /** Der Ort ist sicher bekannt, weil man genau hier steht. */
  anker([x, y]) { this.x = x; this.y = y; this.seitAnker = 0; }
}

/** Ortung aus Schritten. start: [x, y], schritt: Meter auf dem Feld je Schritt, protokoll: schreibt die Rohdaten mit */
export function schrittOrtung(start, schritt, protokoll) {
  const k = new Koppler(start, schritt); let daten = false, zeig = null;
  const bewegt = (e) => {
    const a = e.accelerationIncludingGravity; if (a?.x == null) return;
    daten = true; protokoll?.nimm('bewegung', e.timeStamp, a.x * 100, a.y * 100, a.z * 100); k.bewege(Math.hypot(a.x, a.y, a.z), e.timeStamp);
  };
  const gedreht = (e) => {
    if (e.alpha == null && !Number.isFinite(e.webkitCompassHeading)) return;
    const schirm = screen.orientation?.angle ?? 0, fest = e.type === 'deviceorientationabsolute', b = e.alpha == null ? null : blickrichtung(e.alpha, e.beta ?? 0, e.gamma ?? 0, schirm);
    const apfel = Number.isFinite(e.webkitCompassHeading) && !(e.webkitCompassAccuracy < 0) ? (e.webkitCompassHeading + schirm) * GRAD : null;
    k.richte(fest ? null : b, fest ? b : apfel, e.timeStamp);
    protokoll?.nimm(fest ? 'kompass' : 'lage', e.timeStamp, (e.alpha ?? 0) * 10, (e.beta ?? 0) * 10, (e.gamma ?? 0) * 10, schirm, apfel == null ? -1 : e.webkitCompassHeading * 10);
  };
  const arten = [['devicemotion', bewegt], ['deviceorientationabsolute', gedreht], ['deviceorientation', gedreht]];
  for (const [a, f] of arten) addEventListener(a, f);
  return {
    lage() { zeig = zeig == null ? k.kurs : zeig + drehung(zeig, k.kurs) * .5; return { x: k.x, y: k.y, kurs: zeig, tempo: performance.now() - k.zuletzt < 1300 ? schritt / k.dauer * 1000 : 0, genau: Math.min(6, 1 + k.seitAnker * .05), alter: 0 }; },
    anker: (p) => k.anker(p), get seitAnker() { return k.seitAnker; }, get schritte() { return k.n; }, get daten() { return daten; },
    stopp() { for (const [a, f] of arten) removeEventListener(a, f); },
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
