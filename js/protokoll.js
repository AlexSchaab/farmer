// „Hat nicht geklappt“: schreibt während einer Fahrt die Messwerte mit und macht daraus einen Bericht zum Teilen.
// Lesen und nachspielen: node werkstatt/bericht.mjs datei.txt
import { neueId } from './db.js';
import { VERSION } from './version.js';

/** Spalten je Kanal. Die Zeit steht vorn, in ms seit dem Start. */
export const SPALTEN = { bewegung: 'ms,ax,ay,az (cm/s²)', lage: 'ms,alpha,beta,gamma (1/10 Grad),Bildschirm,Kompass iPhone (1/10 Grad)', kompass: 'ms,alpha,beta,gamma (1/10 Grad),Bildschirm,-', gps: 'ms,x,y,genau (dm),tempo (cm/s),kurs (1/10 Grad),alter (ms)', ort: 'ms,x,y (dm),kurs (1/100 rad),tempo (cm/s)' };

export class Protokoll {
  /** art: 'fahrt' | 'schritte' | 'lenken'. minuten: so viel bleibt im Speicher. mitte: Startpunkt im Küchentest */
  constructor({ art, minuten, mitte = null, schritt = null }) { Object.assign(this, { art, mitte, schritt, dauer: minuten * 60_000, kanaele: {}, ereignisse: [], t0: performance.now(), start: Date.now() }); }
  nimm(kanal, t, ...zahlen) {
    const k = this.kanaele[kanal] ??= []; k.push([Math.round(t - this.t0), ...zahlen.map(Math.round)]);
    // Selten und am Stück aufräumen, damit es beim Messen nicht bremst.
    if (k.length % 500 === 0) { const ab = k.at(-1)[0] - this.dauer, i = k.findIndex((z) => z[0] >= ab); if (i > 500) k.splice(0, i); }
  }
  sag(was, dazu = {}) { this.ereignisse.push({ ms: Math.round(performance.now() - this.t0), was, ...dazu }); }
}

/** Macht aus dem Protokoll einen Bericht. Im Küchentest zählen alle Orte ab dem Startpunkt, so steht kein echter Standort in der Datei. */
export function baueBericht(p, steine, jetzt = Date.now()) {
  const [mx, my] = p.mitte ?? [0, 0], rund = (v) => Math.round(v * 10) / 10, kanaele = { ...p.kanaele };
  let nah;
  if (p.mitte) {
    nah = steine.filter((s) => s.test);
    if (kanaele.ort) kanaele.ort = kanaele.ort.map(([t, x, y, ...r]) => [t, x - Math.round(mx * 10), y - Math.round(my * 10), ...r]);
    if (kanaele.gps) { const [, gx, gy] = kanaele.gps[0]; kanaele.gps = kanaele.gps.map(([t, x, y, ...r]) => [t, x - gx, y - gy, ...r]); } // nur die Sprünge, nicht der Ort
  } else {
    const weg = p.kanaele.ort ?? []; nah = steine.filter((s) => !s.test && weg.some(([, x, y]) => Math.hypot(x / 10 - s.x, y / 10 - s.y) < 100));
  }
  return {
    id: neueId(), app: 'ackerlotse', typ: 'bericht', format: 1, am: jetzt, version: VERSION, art: p.art, notiz: '', dauer: jetzt - p.start, schritt: p.schritt,
    geraet: { kennung: navigator.userAgent, breite: globalThis.innerWidth, hoehe: globalThis.innerHeight, app: !!globalThis.matchMedia?.('(display-mode: standalone)').matches },
    steine: nah.map((s) => ({ id: s.id, x: rund(s.x - mx), y: rund(s.y - my), n: s.n, art: s.art, am: s.am })),
    ereignisse: p.ereignisse.map((e) => 'x' in e ? { ...e, x: rund(e.x - mx), y: rund(e.y - my) } : { ...e }), spalten: SPALTEN,
    kanaele: Object.fromEntries(Object.entries(kanaele).map(([k, z]) => [k, z.map((r) => r.join(',')).join(';')])),
  };
}

/** Öffnet das Teilen-Menü (Mail, WhatsApp, AirDrop). Als .txt, weil Chrome auf Android .json dort nicht zulässt. */
export async function teileBericht(b) {
  const d = new Date(b.am), z = (n) => String(n).padStart(2, '0'), name = `ackerlotse-bericht-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}.txt`;
  const f = new File([JSON.stringify(b)], name, { type: 'text/plain' });
  try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: 'Ackerlotse-Bericht' }); return 'geteilt'; } } catch (e) { if (e.name === 'AbortError') return 'abgebrochen'; }
  const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10_000);
  return 'geladen';
}
