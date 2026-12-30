// Merkt beim Fahren, auf welcher Fläche man ist: bekannte Fläche, Feld aus der Karte oder eine selbst umfahrene Runde.
import { drin, flaeche, inFlaeche, vereinfacheRing, weite, weiter, zumRand } from './geo.js';

const STRECKE = 25; // m im Feld, bevor die App fragt. Wer nur vorbeifährt, wird nicht gestört.
const NEBEN = 50; // m: Hof, Einfahrt und Feldrand gelten beim Losfahren noch als da
const NACHBAR = 10; // m: Wer auf einer anderen eigenen Fläche steht, ist schon früher falsch
const NAHT = 12; // m: so nah am früheren Weg gilt die Runde als geschlossen

/** Passt der Standort zur gewählten Fläche? null, wenn ja, sonst { weg: Meter bis zum Rand, auf: eingetragene Fläche unter p oder null }. Die Ungenauigkeit zählt zugunsten des Fahrers. */
export function daneben(ziel, p, genau, felder) {
  if (inFlaeche(ziel, p)) return null;
  const weg = Math.min(...ziel.teile.map((t) => zumRand(t, p))), auf = felder.find((f) => f.id !== ziel.id && inFlaeche(f, p)) ?? null;
  return weg - (genau ?? 0) > (auf ? NACHBAR : NEBEN) ? { weg, auf } : null;
}

export class Erkennung {
  /** felder(): eingetragene Flächen. vorschlag(p): Feld aus der Karte unter p oder null. */
  constructor({ felder, vorschlag, breite = 3 }) { Object.assign(this, { felder, vorschlag, breite }); this.gefragt = new Set(); this.feld = null; this.leer(); }
  leer() { this.weg = []; this.lang = []; this.kandidat = null; this.meter = 0; this.zaehler = 0; }

  /** Nach jedem Stück Weg aufrufen. Antwort: null oder { art: 'feld' | 'raus' | 'vorschlag' | 'runde', … } */
  punkt(p, genau = 5) {
    const jetzt = this.felder().find((f) => inFlaeche(f, p)) ?? null;
    if (jetzt !== this.feld) {
      if (++this.zaehler >= 3) { this.feld = jetzt; this.zaehler = 0; this.leer(); return jetzt ? { art: 'feld', feld: jetzt } : { art: 'raus' }; }
    } else this.zaehler = 0;
    if (jetzt || this.feld || genau > 15) return null;

    const letzter = this.weg.at(-1), stueck = letzter ? weite(letzter, p) : 0;
    if (letzter && stueck < 2) return null;
    if (stueck > 60) this.leer();
    this.weg.push(p); this.lang.push((this.lang.at(-1) ?? 0) + (this.weg.length > 1 ? stueck : 0));
    if (this.weg.length > 4000) { this.weg.splice(0, 1000); this.lang.splice(0, 1000); }

    const v = this.vorschlag(p);
    if (v && !this.gefragt.has(v.id) && zumRand(v.ring, p) > 4) {
      this.meter = this.kandidat === v ? this.meter + stueck : 0; this.kandidat = v;
      if (this.meter >= STRECKE) { this.gefragt.add(v.id); return { art: 'vorschlag', vorschlag: v }; }
    }
    if (v && !this.gefragt.has(v.id)) return null;
    return this.runde(p);
  }
  runde(p) {
    const n = this.weg.length - 1;
    for (let i = 0; i < n; i++) {
      const l = this.lang[n] - this.lang[i];
      if (l < 120) break;
      if (weite(this.weg[i], p) > NAHT) continue;
      const roh = this.weg.slice(i, n);
      if (flaeche(roh) < 1000) continue; // hin und her auf einem Weg
      const ring = weiter(vereinfacheRing(roh, 1.5), this.breite / 2);
      this.leer();
      return ring.length > 2 && drin(ring, roh[0]) ? { art: 'runde', ring } : null;
    }
    return null;
  }
}
