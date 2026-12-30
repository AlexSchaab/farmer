// Wo bin ich, wie schnell, wohin? Glättet GPS mit einem Kalman-Filter und rechnet zwischen zwei Messungen weiter,
// damit Karte und Warnung nicht eine Sekunde hinterherhinken.
import { hin, drehung } from './geo.js';

const UNRUHE = 1.2; // m/s²: so stark darf ein Schlepper zwischen zwei Messungen beschleunigen oder lenken
const WEITER = 1.5; // s: länger rechnet die App ohne neue Messung nicht weiter

export class Filter {
  constructor() { this.neu(); }
  neu() { this.t = null; this.kurs = null; this.fehl = 0; this.genau = null; }

  /** m: { x, y, t (ms), genau (m, 95 %), tempo?, kurs? }. false, wenn die Messung nicht zählt. */
  miss(m) {
    const s = Math.max(1, (m.genau ?? 10) / 2), r = s * s;
    if (this.t != null && m.t <= this.t) return false;
    if (this.t == null || m.t - this.t > 15_000) {
      Object.assign(this, { x: m.x, y: m.y, vx: 0, vy: 0, a: r, b: 0, c: 9, t: m.t, genau: m.genau, fehl: 0 });
    } else {
      const d = (m.t - this.t) / 1000, q = UNRUHE * UNRUHE;
      this.x += this.vx * d; this.y += this.vy * d;
      this.a += 2 * d * this.b + d * d * this.c + q * d ** 4 / 4; this.b += d * this.c + q * d ** 3 / 2; this.c += q * d * d;
      this.t = m.t;
      const ix = m.x - this.x, iy = m.y - this.y, S = this.a + r;
      // Einzelne Ausreißer überspringen. Bleibt der neue Ort, stimmt er: neu ansetzen.
      if (ix * ix + iy * iy > 25 * S) { if (++this.fehl < 3) return false; this.t = null; return this.miss(m); }
      this.fehl = 0; this.genau = m.genau;
      const ka = this.a / S, kb = this.b / S;
      this.x += ka * ix; this.y += ka * iy; this.vx += kb * ix; this.vy += kb * iy;
      this.c -= kb * this.b; this.b *= 1 - ka; this.a *= 1 - ka;
    }
    // Tempo und Richtung misst das GPS direkt über den Dopplereffekt, viel genauer als aus zwei Orten.
    if (Number.isFinite(m.tempo) && (Number.isFinite(m.kurs) || m.tempo < .3)) {
      const vx = m.tempo * Math.sin(m.kurs || 0), vy = m.tempo * Math.cos(m.kurs || 0), S = this.c + .16, k = this.c / S, kb = this.b / S;
      const ix = vx - this.vx, iy = vy - this.vy;
      this.x += kb * ix; this.y += kb * iy; this.vx += k * ix; this.vy += k * iy;
      this.a -= kb * this.b; this.b *= 1 - k; this.c *= 1 - k;
    }
    const v = Math.hypot(this.vx, this.vy);
    if (v > .7) { const k = Math.atan2(this.vx, this.vy); this.kurs = this.kurs == null ? k : this.kurs + drehung(this.kurs, k) * Math.min(1, v / 2); }
    return true;
  }
  /** Lage zum Zeitpunkt t (ms) */
  lage(t) {
    if (this.t == null) return null;
    const d = Math.max(0, Math.min(WEITER, (t - this.t) / 1000)), tempo = Math.hypot(this.vx, this.vy), steht = tempo < .35;
    return { x: this.x + (steht ? 0 : this.vx * d), y: this.y + (steht ? 0 : this.vy * d), tempo: steht ? 0 : tempo, kurs: this.kurs, genau: this.genau, alter: t - this.t };
  }
}

/** Echtes GPS. melde(art): 'verboten' | 'weg' | 'da'. protokoll: schreibt jede rohe Messung mit */
export function gps(melde, protokoll) {
  const f = new Filter(); let id = null, letzte = 0, wache, verboten = false;
  const starte = () => {
    if (id != null) navigator.geolocation.clearWatch(id);
    id = navigator.geolocation.watchPosition((g) => {
      const c = g.coords, [x, y] = hin(c.longitude, c.latitude);
      letzte = Date.now(); verboten = false; melde('da');
      protokoll?.nimm('gps', performance.now(), x * 10, y * 10, c.accuracy * 10, c.speed == null ? -1 : c.speed * 100, c.heading == null || Number.isNaN(c.heading) ? -1 : c.heading * 10, Date.now() - g.timestamp);
      if (c.accuracy > 60) { f.grob = c.accuracy; return; }
      f.grob = null;
      // Manche Geräte liefern Zeitstempel mit eigener Uhr. Dann zählt die Ankunft.
      const t = Math.abs(Date.now() - g.timestamp) < 5000 ? g.timestamp : Date.now();
      f.miss({ x, y, t, genau: c.accuracy, tempo: c.speed ?? undefined, kurs: c.heading == null || Number.isNaN(c.heading) ? undefined : c.heading * Math.PI / 180 });
    }, (e) => { verboten = e.code === 1; melde(verboten ? 'verboten' : 'weg'); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 });
  };
  if (!navigator.geolocation) { melde('weg'); return { lage: () => null, stopp() {} }; }
  starte();
  // iOS lässt die Ortung nach dem Zurückkehren manchmal hängen: neu anstoßen.
  wache = setInterval(() => { if (!document.hidden && letzte && Date.now() - letzte > 12_000) { letzte = Date.now(); melde('weg'); starte(); } }, 3000);
  return { lage: (t = Date.now()) => f.lage(t), get grob() { return f.grob; }, get verboten() { return verboten; }, /** nach einem Nein noch einmal fragen */ neu() { verboten = false; starte(); }, stopp() { navigator.geolocation.clearWatch(id); clearInterval(wache); } };
}
