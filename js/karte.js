// Zeichnet die Karte selbst: flach zum Aussuchen, gekippt in Fahrtrichtung beim Fahren. Alles aus daten/gebiet.json, also ohne Netz.
import { art, katVon } from './arten.js';
import { ORIGIN, drin, entpacke, flaeche, her, hin, innenpunkt, kasten, voraus } from './geo.js';

const BILD = { // [dunkel, hell]
  grund: ['#1a211f', '#e8eadd'], ort: ['#252b2e', '#dcd9d0'], wald: ['#13281f', '#a9c795'], wasser: ['#1d4a63', '#8ec6e0'],
  wiese: ['#26382b', '#cfe0ab'], acker: ['#37342a', '#ead9a9'], rand: ['#48614c', '#a3b27c'], haus: ['#465058', '#b3aea4'],
  gross: ['#76817d', '#ffffff'], klein: ['#56605d', '#ffffff'], feldweg: ['#4d5450', '#b9ab86'], saum: ['#111614', '#a8a698'],
  text: ['#e9efe9', '#26302a'], halo: ['rgba(10,14,13,.85)', 'rgba(255,255,255,.9)'],
  meins: ['#ffd23f', '#17683f'], meinsFuell: ['rgba(255,210,63,.13)', 'rgba(23,104,63,.16)'], spur: ['rgba(140,225,150,.26)', 'rgba(40,130,60,.24)'],
  stein: ['#ff6a2b', '#e2470b'], steinZone: ['rgba(255,106,43,.36)', 'rgba(226,71,11,.34)'], korridor: ['255,210,63', '23,104,63'], warn: ['255,90,31', '226,71,11'],
};
const NEIGUNG = 40 * Math.PI / 180, SIN = Math.sin(NEIGUNG), COS = Math.cos(NEIGUNG);
const LUFT = 'https://geo4.service24.rlp.de/wms/rp_dop20.fcgi?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=rp_dop20&STYLES=&SRS=EPSG:3857&FORMAT=image/jpeg&WIDTH=512&HEIGHT=512&BBOX=';
const ERDE = 20037508.342789244;

export class Gebiet {
  constructor(d) {
    this.zelle = d.zelle; this.rahmen = d.rahmen; this.orte = d.orte; this.roh = d.karte; this.kacheln = new Map(); this.gitter = new Map();
    this.felder = d.felder.map(([art, z], id) => { const ring = entpacke(z); return { id, art, ring, kasten: kasten(ring) }; });
    for (const f of this.felder) { const [a, b, c, e] = f.kasten; for (let i = Math.floor(a / 500); i <= Math.floor(c / 500); i++) for (let j = Math.floor(b / 500); j <= Math.floor(e / 500); j++) { const k = `${i},${j}`; if (!this.gitter.has(k)) this.gitter.set(k, []); this.gitter.get(k).push(f); } }
  }
  static async lade() { const r = await fetch('daten/gebiet.json'); if (!r.ok) throw new Error(`Karte: ${r.status}`); return new Gebiet(await r.json()); }
  feldBei(p) { return this.gitter.get(`${Math.floor(p[0] / 500)},${Math.floor(p[1] / 500)}`)?.find((f) => drin(f.ring, p)) ?? null; }
  felderIn([a, b, c, d]) {
    const aus = new Set();
    for (let i = Math.floor(a / 500); i <= Math.floor(c / 500); i++) for (let j = Math.floor(b / 500); j <= Math.floor(d / 500); j++) for (const f of this.gitter.get(`${i},${j}`) ?? []) aus.add(f);
    return aus;
  }
  drinnen([x, y]) { const [a, b, c, d] = this.rahmen; return x > a && x < c && y > b && y < d; }
  naherOrt([x, y]) { let n = null, w = 4000; for (const o of this.orte) { const d = Math.hypot(o[1] - x, o[2] - y); if (d < w) { w = d; n = o[0]; } } return n; }
  /** Kachel auspacken: Formen als Punktlisten und, für die flache Karte, als fertige Pfade */
  kachel(i, j) {
    const k = `${i},${j}`; let t = this.kacheln.get(k); if (t !== undefined) return t;
    const r = this.roh[k]; if (!r) { this.kacheln.set(k, null); return null; }
    t = {};
    for (const [name, liste] of Object.entries(r)) {
      const linie = !Array.isArray(liste[0]?.[0]), formen = liste.map((f) => { const ringe = linie ? [entpacke(f)] : f.map(entpacke); return { ringe, kasten: kasten(ringe[0]) }; }), pfad = new Path2D();
      for (const f of formen) for (const ring of f.ringe) { ring.forEach(([x, y], n) => n ? pfad.lineTo(x, y) : pfad.moveTo(x, y)); if (!linie) pfad.closePath(); }
      t[name] = { linie, formen, pfad };
    }
    this.kacheln.set(k, t); return t;
  }
}

export class Karte {
  constructor(leinwand, gebiet) {
    this.c = leinwand; this.g = leinwand.getContext('2d', { alpha: false }); this.gebiet = gebiet;
    this.mitte = [0, 0]; this.s = .05; this.kurs = 0; this.kipp = false; this.anker = [.5, .5]; this.luftbild = false; this.dunkel = true;
    this.luft = new Map(); this.luftFehler = 0; this.beiTipp = () => {}; this.beiZug = null; this.beiLuftFehler = () => {}; this.beiBewegung = () => {};
    this.gesten(); this.groesse(); addEventListener('resize', () => this.groesse());
  }
  groesse() { this.d = Math.min(devicePixelRatio || 1, 2.5); this.b = innerWidth; this.h = innerHeight; this.c.width = Math.round(this.b * this.d); this.c.height = Math.round(this.h * this.d); this.neu(); }
  /** Bittet um ein neues Bild. Beim Fahren zeichnet die Fahrt selbst. */
  neu() { if (this.wartet) return; this.wartet = true; requestAnimationFrame(() => { this.wartet = false; this.male?.(); }); }
  farbe(n) { return BILD[n][this.dunkel ? 0 : 1]; }

  // ---- Umrechnen ----
  bereite() { this.sin = Math.sin(this.kurs); this.cos = Math.cos(this.kurs); this.cx = this.b * this.anker[0]; this.cy = this.h * this.anker[1]; this.F = this.h * 1.1; this.nah = -this.h * .75; }
  dreh(p) { const dx = p[0] - this.mitte[0], dy = p[1] - this.mitte[1]; return [(dx * this.cos - dy * this.sin) * this.s, (dx * this.sin + dy * this.cos) * this.s]; }
  wirf([X, Y]) { if (!this.kipp) return [this.cx + X, this.cy - Y, 1]; const w = this.F / (this.F + Y * SIN); return [this.cx + X * w, this.cy - Y * COS * w, w]; }
  /** Meter zu Bildschirm: [x, y, Größe] oder null hinter der Kamera */
  zu(p) { const q = this.dreh(p); return this.kipp && q[1] < this.nah ? null : this.wirf(q); }
  /** Bildschirm zu Metern, nur für die flache Karte */
  von(sx, sy) { const X = (sx - this.cx) / this.s, Y = (this.cy - sy) / this.s; return [this.mitte[0] + X * this.cos + Y * this.sin, this.mitte[1] - X * this.sin + Y * this.cos]; }
  sicht() {
    if (this.kipp) { const r = this.h * 2.1 / this.s, [x, y] = this.mitte; return [x - r, y - r, x + r, y + r]; }
    return kasten([this.von(0, 0), this.von(this.b, 0), this.von(this.b, this.h), this.von(0, this.h)]);
  }
  meterRaum() { const { g, d, s, sin, cos } = this, [x, y] = this.mitte; g.setTransform(d * s * cos, -d * s * sin, -d * s * sin, -d * s * cos, d * (this.cx - s * (x * cos - y * sin)), d * (this.cy + s * (x * sin + y * cos))); }
  bildRaum() { this.g.setTransform(this.d, 0, 0, this.d, 0, 0); }

  /** Hängt einen Ring oder eine Linie an den Pfad, hinter der Kamera abgeschnitten */
  spur(ring, zu = true) {
    const g = this.g;
    if (!this.kipp) { ring.forEach((p, i) => { const [x, y] = this.wirf(this.dreh(p)); i ? g.lineTo(x, y) : g.moveTo(x, y); }); if (zu && ring.length) g.closePath(); return; }
    const q = ring.map((p) => this.dreh(p)), n = this.nah; let auf = false;
    const setz = (p) => { const [x, y] = this.wirf(p); auf ? g.lineTo(x, y) : g.moveTo(x, y); auf = true; };
    for (let i = zu ? 0 : 1; i < q.length; i++) {
      const a = q[(i + q.length - 1) % q.length], b = q[i], ia = a[1] >= n, ib = b[1] >= n;
      if (!zu && i === 1 && ia) setz(a);
      if (ia !== ib) { const t = (n - a[1]) / (b[1] - a[1]); if (!zu && ib) auf = false; setz([a[0] + (b[0] - a[0]) * t, n]); }
      if (ib) setz(b);
    }
    if (zu && auf) g.closePath();
  }
  form(ringe, fuell, strich, breite = 1) { const g = this.g; g.beginPath(); for (const r of ringe) this.spur(r); if (fuell) { g.fillStyle = fuell; g.fill('evenodd'); } if (strich) { g.strokeStyle = strich; g.lineWidth = breite; g.stroke(); } }

  // ---- Grundkarte ----
  grund() {
    this.bereite();
    const { g, s } = this; this.bildRaum(); g.fillStyle = this.farbe('grund'); g.fillRect(0, 0, this.b, this.h); g.lineJoin = g.lineCap = 'round';
    const sicht = this.sicht(), z = this.gebiet?.zelle, kacheln = [];
    if (this.gebiet) for (let i = Math.floor(sicht[0] / z); i <= Math.floor(sicht[2] / z); i++) for (let j = Math.floor(sicht[1] / z); j <= Math.floor(sicht[3] / z); j++) { const t = this.gebiet.kachel(i, j); if (t) kacheln.push(t); }
    const luft = this.luftbild && !this.kipp;
    if (luft !== this.quelleLuft) { this.quelleLuft = luft; document.getElementById('quelle').textContent = `${luft ? '© GeoBasis-DE / LVermGeoRP, ' : ''}© OpenStreetMap-Mitwirkende`; }
    if (luft) this.luftbilder(sicht);
    const nah = (k, r = Infinity) => k[2] > Math.max(sicht[0], this.mitte[0] - r) && k[0] < Math.min(sicht[2], this.mitte[0] + r) && k[3] > Math.max(sicht[1], this.mitte[1] - r) && k[1] < Math.min(sicht[3], this.mitte[1] + r);
    const flaechen = (name, farbe, r) => {
      g.fillStyle = farbe;
      if (this.kipp) { for (const t of kacheln) { g.beginPath(); for (const f of t[name]?.formen ?? []) if (nah(f.kasten, r)) for (const ring of f.ringe) this.spur(ring); g.fill('evenodd'); } return; }
      this.meterRaum(); for (const t of kacheln) if (t[name]) g.fill(t[name].pfad, 'evenodd'); this.bildRaum();
    };
    const linien = (name, farbe, px, r) => {
      g.strokeStyle = farbe;
      if (this.kipp) { g.lineWidth = px; g.beginPath(); for (const t of kacheln) for (const f of t[name]?.formen ?? []) if (nah(f.kasten, r)) this.spur(f.ringe[0], false); g.stroke(); return; }
      g.lineWidth = px / s; this.meterRaum(); for (const t of kacheln) if (t[name]) g.stroke(t[name].pfad); this.bildRaum();
    };
    if (!luft) { flaechen('ort', this.farbe('ort')); flaechen('wald', this.farbe('wald')); flaechen('wasser', this.farbe('wasser')); if (s > .03) linien('bach', this.farbe('wasser'), Math.max(1, 1.5 * s)); }
    if (this.gebiet && s > .035) {
      const felder = [...this.gebiet.felderIn(sicht)].filter((f) => nah(f.kasten));
      for (const art of luft ? [null] : [false, true]) { g.beginPath(); for (const f of felder) if (art == null || (f.art === 2) === art) this.spur(f.ring); if (!luft) { g.fillStyle = this.farbe(art ? 'acker' : 'wiese'); g.fill(); } g.strokeStyle = luft ? 'rgba(255,255,255,.55)' : this.farbe('rand'); g.lineWidth = s > .12 ? 1.2 : .6; g.stroke(); }
    }
    if (luft) return;
    const w = (m, min, max) => Math.min(max, Math.max(min, m * s));
    if (s > .06) linien('feldweg', this.farbe('feldweg'), w(3, .8, 10));
    if (s > .045) { if (!this.dunkel) linien('klein', this.farbe('saum'), w(5, 1, 18) + 1.2); linien('klein', this.farbe('klein'), w(5, .8, 18)); }
    if (!this.dunkel) linien('gross', this.farbe('saum'), w(8, 1.6, 30) + 1.4); linien('gross', this.farbe('gross'), w(8, 1.3, 30));
    if (s > .16) flaechen('haus', this.farbe('haus'), 450);
  }
  luftbilder(sicht) {
    const z = Math.max(12, Math.min(19, Math.round(Math.log2(this.s * Math.min(this.d, 2) * 2 * ERDE / 512 * Math.cos(ORIGIN[1] * Math.PI / 180))))), n = 2 ** z, g = this.g;
    const spalte = (x) => (her([x, 0])[0] + 180) / 360 * n, zeile = (y) => { const b = her([0, y])[1] * Math.PI / 180; return (1 - Math.asinh(Math.tan(b)) / Math.PI) / 2 * n; };
    const ecke = (x, y) => hin(x / n * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI);
    const x0 = Math.floor(spalte(sicht[0])), x1 = Math.floor(spalte(sicht[2])), y0 = Math.floor(zeile(sicht[3])), y1 = Math.floor(zeile(sicht[1]));
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 80) return;
    this.meterRaum();
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const k = `${z}/${x}/${y}`; let b = this.luft.get(k);
      if (!b) {
        b = new Image(); const m = 2 * ERDE / n;
        b.onload = () => { this.luftFehler = 0; b.da = true; this.neu(); };
        b.onerror = () => { setTimeout(() => this.luft.delete(k), 20_000); if (++this.luftFehler === 6) this.beiLuftFehler(); };
        b.src = LUFT + [x * m - ERDE, ERDE - (y + 1) * m, (x + 1) * m - ERDE, ERDE - y * m].join(',');
      } else this.luft.delete(k);
      this.luft.set(k, b);
      if (!b.da) continue;
      const [ax, ay] = ecke(x, y), [bx, by] = ecke(x + 1, y + 1);
      g.save(); g.translate(ax, ay); g.scale(1, -1); g.drawImage(b, 0, 0, bx - ax + .3, ay - by + .3); g.restore();
    }
    for (const k of this.luft.keys()) { if (this.luft.size <= 160) break; this.luft.delete(k); }
    this.bildRaum();
  }

  // ---- Darüber ----
  schrift(text, x, y, px, fett = 700, farbe = this.farbe('text')) { const g = this.g; g.font = `${fett} ${px}px "Mona Sans",system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = px / 3.6; g.lineJoin = 'round'; g.strokeStyle = this.farbe('halo'); g.strokeText(text, x, y); g.fillStyle = farbe; g.fillText(text, x, y); }
  ortsnamen() {
    if (!this.gebiet || this.kipp || this.s > .9) return;
    const belegt = [];
    for (const [name, x, y, stadt] of [...this.gebiet.orte].sort((a, b) => b[3] - a[3])) {
      const p = this.zu([x, y]), b = name.length * 4 + 6; if (p[0] < -60 || p[0] > this.b + 60 || p[1] < 0 || p[1] > this.h) continue;
      if (belegt.some((q) => Math.abs(q[0] - p[0]) < q[2] + b && Math.abs(q[1] - p[1]) < 18)) continue;
      belegt.push([p[0], p[1], b]); this.schrift(name, p[0], p[1], stadt ? 15 : 12.5, 650);
    }
  }
  /** Eigene Flächen. aktiv: hervorgehoben */
  meine(felder, aktiv, namen = true) {
    const breit = Math.max(1.5, Math.min(4, this.s * 9)), luft = this.luftbild && !this.kipp, farbe = luft ? '#ffd23f' : this.farbe('meins');
    const wem = (f) => this.wem?.(f, luft || this.dunkel) ?? null; // Flächen anderer Landwirte in deren Farbe, mit Namen
    for (const f of felder) { const w = wem(f); this.form(f.teile, w ? `${w.farbe}2e` : luft ? 'rgba(255,210,63,.12)' : this.farbe('meinsFuell'), w?.farbe ?? farbe, f === aktiv ? breit + 1.5 : breit); }
    if (this.kipp || this.s < .07 || !namen) return;
    for (const f of felder) { const p = this.zu(f.punkt ??= innenpunkt(f.teile.reduce((a, b) => flaeche(b) > flaeche(a) ? b : a))); if (p[0] > -50 && p[0] < this.b + 50 && p[1] > -20 && p[1] < this.h + 20) { const w = wem(f); this.schrift(f.name, p[0], p[1], 14, 750, w?.farbe ?? farbe); if (w) this.schrift(w.name, p[0], p[1] + 15, 12, 650, w.farbe); } }
  }
  auswahl(ringe) { this.form(ringe, 'rgba(255,210,63,.3)', '#ffd23f', 3); }
  steine(steine, aktivId, zeit = 0) {
    const g = this.g, s = this.s, sicht = this.sicht(), sichtbar = steine.filter((q) => q.x > sicht[0] && q.x < sicht[2] && q.y > sicht[1] && q.y < sicht[3]);
    // Strecken als zusammenhängendes Band
    const farbe = (q) => katVon(q) === 'stein' ? this.farbe('stein') : art(q.kat).wert, baender = new Map();
    for (const q of sichtbar) if (q.art === 'strecke') { const k = katVon(q); if (!baender.has(k)) baender.set(k, []); baender.get(k).push(q); }
    for (const [k, punkte] of baender) {
      g.beginPath(); for (const q of punkte) { const p = this.zu([q.x, q.y]); if (p) { const r = Math.max(2, (q.r + .5) * s * p[2]); g.moveTo(p[0] + r, p[1]); g.ellipse(p[0], p[1], r, r * (this.kipp ? COS : 1), 0, 0, 7); } }
      g.fillStyle = k === 'stein' ? this.farbe('steinZone') : `${art(k).wert}80`; g.fill('nonzero');
    }
    const einzeln = sichtbar.filter((q) => q.art !== 'strecke').map((q) => [q, this.zu([q.x, q.y])]).filter(([, p]) => p).sort((a, b) => a[1][1] - b[1][1]);
    if (s < .09) { for (const [q, p] of einzeln) { g.fillStyle = farbe(q); g.beginPath(); g.arc(p[0], p[1], 2.2, 0, 7); g.fill(); } return; }
    for (const [q, p] of einzeln) {
      const r = Math.max(6, Math.min(22, 1.1 * s * p[2] * (1 + Math.min(4, (q.n ?? 1) - 1) * .15))), [x, y] = p, aktiv = q.id === aktivId;
      if (aktiv) { const w = 1 + (zeit % 900) / 900 * 1.6; g.beginPath(); g.ellipse(x, y, r * 1.5 * w, r * 1.5 * w * (this.kipp ? COS : 1), 0, 0, 7); g.strokeStyle = `rgba(${this.farbe('warn')},${1.6 - w * .6})`; g.lineWidth = 4; g.stroke(); }
      if (katVon(q) !== 'stein') { this.schildchen(q, x, y, r); continue; }
      g.beginPath(); g.ellipse(x, y, r * 1.55, r * 1.55 * (this.kipp ? COS : 1), 0, 0, 7); g.fillStyle = this.farbe('steinZone'); g.fill();
      const hoch = this.kipp ? r * .45 : 0, e = [[-.95, .3], [-.7, -.55], [-.1, -.95], [.6, -.7], [1, .05], [.65, .75], [-.4, .8]].map(([a, b]) => [x + a * r, y - hoch + b * r]);
      g.beginPath(); e.forEach((k, i) => i ? g.lineTo(...k) : g.moveTo(...k)); g.closePath(); g.fillStyle = this.farbe('stein'); g.fill(); g.strokeStyle = this.dunkel ? '#2a0d02' : '#fff'; g.lineWidth = 1.5; g.stroke();
      g.beginPath(); g.moveTo(...e[1]); g.lineTo(...e[2]); g.lineTo(...e[3]); g.lineTo(x + r * .05, y - hoch - r * .2); g.closePath(); g.fillStyle = 'rgba(255,255,255,.38)'; g.fill();
      if (q.test) this.testRing(x, y - hoch, r * 1.35);
      if ((q.n ?? 1) > 1 && r > 8) this.schrift(`${q.n}×`, x + r * 1.5, y - hoch - r, 11, 800);
    }
  }
  testRing(x, y, r) { const g = this.g; g.setLineDash([3, 3]); g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = this.farbe('text'); g.lineWidth = 1.2; g.stroke(); g.setLineDash([]); }
  /** Alles außer Steinen: rundes Schild mit Zeichen, eigene Kategorien mit Anfangsbuchstabe. Weit weg nur ein farbiger Punkt. */
  schildchen(q, x, y, r) {
    const g = this.g, a = art(q.kat), klein = r < 8, k = klein ? r : Math.max(12, r); if (!klein && this.kipp) y -= k * .45;
    g.beginPath(); g.arc(x, y, k, 0, 7); g.fillStyle = a.wert; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = klein ? 1.5 : 2; g.stroke();
    if (!klein && a.buchstabe) { g.font = `800 ${k * 1.15}px "Mona Sans",system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(a.buchstabe, x, y + k * .06); }
    else if (!klein) { const m = k / 16; g.save(); g.translate(x - 12 * m, y - 12 * m); g.scale(m, m); g.lineWidth = 2.2; g.stroke(a.pfad ??= new Path2D(a.bild)); g.restore(); }
    if (q.test) this.testRing(x, y, k * 1.35);
    if ((q.n ?? 1) > 1 && !klein) this.schrift(`${q.n}×`, x + k * 1.4, y - k, 11, 800);
  }
  /** Bearbeitete Bahnen, je Gerät eine: { weg: Punkte mit Kurs, breite in Metern }. In einem Zug gefüllt, damit Überlappung nicht dunkler wird. */
  bahnen(alle) {
    const g = this.g, k = this.sicht(); g.beginPath();
    for (const { weg, breite } of alle) for (let i = 1; i < weg.length; i++) {
      const a = weg[i - 1], b = weg[i], h = breite / 2; if (b.neu || b.x < k[0] || b.x > k[2] || b.y < k[1] || b.y > k[3]) continue;
      const q = [[a.x - Math.cos(a.kurs) * h, a.y + Math.sin(a.kurs) * h], [a.x + Math.cos(a.kurs) * h, a.y - Math.sin(a.kurs) * h], [b.x + Math.cos(b.kurs) * h, b.y - Math.sin(b.kurs) * h], [b.x - Math.cos(b.kurs) * h, b.y + Math.sin(b.kurs) * h]].map((p) => this.zu(p));
      if (q.some((p) => !p)) continue; q.forEach((p, n) => n ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath();
    }
    g.fillStyle = this.farbe('spur'); g.fill('nonzero');
  }
  /** Warnkorridor vor dem Gerät */
  korridor(werk, kurs, breite, weit, warnt) {
    const g = this.g, q = (v, s) => this.zu(voraus(voraus(werk, kurs, v), kurs + Math.PI / 2, s)), h = breite / 2, e = [q(0, -h), q(weit, -h), q(weit, h), q(0, h)]; if (e.some((p) => !p)) return;
    const f = this.farbe(warnt ? 'warn' : 'korridor'), a = q(0, 0), b = q(weit, 0), v = g.createLinearGradient(a[0], a[1], b[0], b[1]); v.addColorStop(0, `rgba(${f},.5)`); v.addColorStop(1, `rgba(${f},.03)`);
    g.beginPath(); e.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fillStyle = v; g.fill();
    g.lineWidth = 6; g.strokeStyle = `rgb(${f})`; g.beginPath(); g.moveTo(e[0][0], e[0][1]); g.lineTo(e[3][0], e[3][1]); g.stroke();
  }
  /** Eigene Position. Der Pfeil zeigt in Fahrtrichtung. */
  ich([x, y], kurs, genau) {
    const p = this.zu([x, y]); if (!p) return; const g = this.g;
    if (genau > 4 && !this.kipp) { g.beginPath(); g.arc(p[0], p[1], genau * this.s, 0, 7); g.fillStyle = 'rgba(70,160,255,.16)'; g.fill(); }
    g.save(); g.translate(p[0], p[1]);
    if (kurs == null) { g.beginPath(); g.arc(0, 0, 9, 0, 7); }
    else { g.scale(1, this.kipp ? .86 : 1); g.rotate(kurs - this.kurs); g.beginPath(); g.moveTo(0, -20); g.lineTo(14, 15); g.quadraticCurveTo(0, 6, -14, 15); g.closePath(); }
    g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 10; g.fillStyle = '#2f8dff'; g.fill(); g.shadowBlur = 0; g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); g.restore();
  }
  linie(punkte, farbe = '#ffd23f', breite = 3) { const g = this.g; g.beginPath(); this.spur(punkte, false); g.strokeStyle = farbe; g.lineWidth = breite; g.stroke(); }
  griff(p, gross) { const q = this.zu(p), g = this.g; g.beginPath(); g.arc(q[0], q[1], gross ? 9 : 5, 0, 7); g.fillStyle = gross ? '#fff' : 'rgba(255,255,255,.65)'; g.fill(); g.strokeStyle = '#1b1c17'; g.lineWidth = gross ? 3 : 1.5; g.stroke(); }
  dunst() { if (!this.kipp) return; const g = this.g, f = g.createLinearGradient(0, 0, 0, this.h * .3), c = this.farbe('grund'); f.addColorStop(0, c); f.addColorStop(1, `${c}00`); g.fillStyle = f; g.fillRect(0, 0, this.b, this.h * .3); }

  /** Kleines Standbild für die Startseite: gleiche Karte, andere Leinwand */
  vorschau(leinwand, bereich, felder, steine, hoechstens) {
    const { c, g, b, h, d, mitte, s, kurs, kipp, anker, luftbild } = this;
    this.c = leinwand; this.g = leinwand.getContext('2d', { alpha: false }); this.b = leinwand.clientWidth; this.h = leinwand.clientHeight; this.luftbild = false;
    leinwand.width = Math.round(this.b * d); leinwand.height = Math.round(this.h * d);
    this.zeige(bereich, [26, 26, 26, 26], hoechstens); this.grund(); this.meine(felder, null, false); this.steine(steine); this.ortsnamen();
    Object.assign(this, { c, g, b, h, d, mitte, s, kurs, kipp, anker, luftbild });
  }

  // ---- Bewegen ----
  /** Zeigt einen Kasten in Metern, mit Rand in Pixeln [oben, rechts, unten, links] */
  zeige([a, b, c, d], [o, r, u, l] = [90, 40, 330, 40], hoechstens = 6) {
    const b2 = Math.max(80, this.b - l - r), h2 = Math.max(80, this.h - o - u); this.kurs = 0; this.kipp = false; this.anker = [.5, .5];
    this.s = Math.min(hoechstens, b2 / Math.max(20, c - a), h2 / Math.max(20, d - b));
    this.mitte = [(a + c) / 2 + (r - l) / 2 / this.s, (b + d) / 2 - (u - o) / 2 / this.s]; this.neu();
  }
  zoom(f, sx = this.b / 2, sy = this.h / 2) { this.bereite(); const vor = this.von(sx, sy); this.s = Math.max(.02, Math.min(14, this.s * f)); const nach = this.von(sx, sy); this.mitte = [this.mitte[0] + vor[0] - nach[0], this.mitte[1] + vor[1] - nach[1]]; this.begrenze(); this.neu(); }
  begrenze() { if (!this.gebiet) return; const [a, b, c, d] = this.gebiet.rahmen, r = 3000; if (this.frei) return; this.mitte = [Math.max(a - r, Math.min(c + r, this.mitte[0])), Math.max(b - r, Math.min(d + r, this.mitte[1]))]; }
  gesten() {
    const f = new Map(); let weg = 0, abstand = 0, zug = null, mehrere = false;
    const c = this.c;
    c.addEventListener('pointerdown', (e) => { try { c.setPointerCapture(e.pointerId); } catch { /* schon wieder weg */ } if (!f.size) { weg = 0; mehrere = false; this.bereite(); zug = this.beiZug?.('start', this.von(e.clientX, e.clientY)); } else { mehrere = true; zug = null; } f.set(e.pointerId, [e.clientX, e.clientY]); abstand = 0; });
    c.addEventListener('pointermove', (e) => {
      const alt = f.get(e.pointerId); if (!alt || this.gesperrt) return; const neu = [e.clientX, e.clientY];
      weg += Math.hypot(neu[0] - alt[0], neu[1] - alt[1]); f.set(e.pointerId, neu);
      if (zug) { this.bereite(); this.beiZug('zug', this.von(...neu)); return; }
      if (weg < 8) return;
      this.bereite(); this.beiBewegung();
      const vor = this.von(...alt), nach = this.von(...neu), k = 1 / f.size; this.mitte = [this.mitte[0] + (vor[0] - nach[0]) * k, this.mitte[1] + (vor[1] - nach[1]) * k];
      if (f.size === 2) { const [p, q] = [...f.values()], w = Math.hypot(p[0] - q[0], p[1] - q[1]); if (abstand) this.zoom(w / abstand, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); abstand = w; }
      this.begrenze(); this.neu();
    });
    const los = (e) => { if (!f.delete(e.pointerId)) return; abstand = 0; if (zug) { this.beiZug('ende'); if (weg > 8) { zug = null; return; } zug = null; } if (e.type === 'pointerup' && !f.size && weg < 8 && !mehrere && !this.gesperrt) { this.bereite(); this.beiTipp(this.von(e.clientX, e.clientY), 22 / this.s); } };
    c.addEventListener('pointerup', los); c.addEventListener('pointercancel', los);
    c.addEventListener('wheel', (e) => { e.preventDefault(); if (this.gesperrt) return; this.beiBewegung(); this.zoom(Math.exp(-e.deltaY * .0016), e.clientX, e.clientY); }, { passive: false });
  }
}
