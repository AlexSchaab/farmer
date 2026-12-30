// Steine und Flächen von Gerät zu Gerät: eine Datei packen, prüfen und mit dem eigenen Bestand zusammenführen.
// Reines Rechnen ohne Oberfläche. Dieselbe Datei zweimal einzulesen ändert nichts.
import { drin, kasten } from './geo.js';

const NAH = 2.5; // m: So nah beieinander gilt es als derselbe Stein, wie beim Antippen während der Fahrt
const rund = (v) => Math.round(v * 100) / 100, stein = (s) => s.zuletzt ?? s.am ?? 0, stand = (f) => f.geaendert ?? f.am ?? 0;
/** Unter diesen Kennungen ist das Ding bekannt, auch auf anderen Geräten */
export const kennungen = (x) => [x.id, ...(x.auch ?? [])];

/** Fahrten, Profil und Teststeine bleiben auf dem Gerät. */
export function packe({ felder, steine, geraeumt }, von = '', jetzt = Date.now()) {
  return JSON.stringify({
    app: 'ackerlotse', typ: 'austausch', format: 1, am: jetzt, von,
    felder: felder.map(({ id, auch, name, teile, am, geaendert }) => ({ id, auch, name, teile: teile.map((t) => t.map((p) => p.map(rund))), am, geaendert })),
    steine: steine.filter((s) => !s.test).map((s) => ({ ...s, x: rund(s.x), y: rund(s.y) })),
    geraeumt: geraeumt.map(({ id, am }) => ({ id, am })),
  });
}

const zahl = Number.isFinite, punkt = (p) => Array.isArray(p) && p.length === 2 && p.every(zahl);
/** Liest eine fremde Datei und übernimmt nur bekannte, geprüfte Angaben. Eine Sicherung geht auch. Wirft mit verständlichem Text. */
export function lies(text, jetzt = Date.now()) {
  let d; try { d = JSON.parse(text); } catch { throw new Error('Das ist keine Ackerlotse-Datei.'); }
  if (d?.app !== 'ackerlotse') throw new Error('Das ist keine Ackerlotse-Datei.');
  if (d.typ === 'bericht') throw new Error('Das ist ein Fehlerbericht. Darin sind keine Steine zum Übernehmen.');
  if (d.typ && d.typ !== 'austausch' || d.format !== 1) throw new Error('Die Datei kommt aus einer neueren Version. Bitte zuerst die App aktualisieren.');
  const kaputt = () => { throw new Error('Die Datei ist beschädigt.'); };
  const id = (v) => typeof v === 'string' && v && v.length <= 64 ? v : kaputt();
  const wert = (v) => zahl(v) ? v : kaputt(), zeit = (v) => zahl(v) ? Math.min(v, jetzt) : 0; // eine vorgehende Uhr darf nicht dauerhaft gewinnen
  const reihe = (v) => Array.isArray(v) ? v : kaputt(), auch = (v) => v?.length ? { auch: reihe(v).map(id) } : {};
  return {
    von: typeof d.von === 'string' ? d.von.trim().slice(0, 24) : typeof d.profil?.name === 'string' ? d.profil.name.trim().slice(0, 24) : '',
    felder: reihe(d.felder).map((f) => {
      const teile = reihe(f?.teile); if (!teile.length || !teile.every((t) => Array.isArray(t) && t.length > 2 && t.every(punkt))) kaputt();
      return { id: id(f.id), ...auch(f.auch), name: (typeof f.name === 'string' && f.name.trim().slice(0, 40)) || 'Fläche', teile, am: zeit(f.am), ...(zahl(f.geaendert) && { geaendert: zeit(f.geaendert) }) };
    }),
    steine: reihe(d.steine).filter((s) => !s?.test).map((s) => ({
      id: id(s?.id), ...auch(s.auch), x: wert(s.x), y: wert(s.y), r: zahl(s.r) ? Math.max(.5, Math.min(10, s.r)) : 1, am: zeit(s.am),
      ...(s.art === 'strecke' ? { art: 'strecke', ...(s.gruppe && { gruppe: id(s.gruppe) }) } : { n: zahl(s.n) ? Math.max(1, Math.round(s.n)) : 1, zuletzt: zeit(s.zuletzt ?? s.am) }),
      ...(zahl(s.genau) && { genau: s.genau }), ...(s.hand === true && { hand: true }),
    })),
    geraeumt: reihe(d.geraeumt ?? []).map((g) => ({ id: id(g?.id), am: zeit(g.am) })),
  };
}

/** Beide Flächen decken sich weitgehend, zum Beispiel dasselbe Feld auf zwei Handys angetippt */
export function gleicheFlaeche(f, g) {
  const a = kasten(f.teile.flat()), b = kasten(g.teile.flat()); if (a[0] > b[2] || b[0] > a[2] || a[1] > b[3] || b[1] > a[3]) return false;
  const x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]), x1 = Math.max(a[2], b[2]), y1 = Math.max(a[3], b[3]), N = 24; let beide = 0, eine = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const p = [x0 + (x1 - x0) * (i + .5) / N, y0 + (y1 - y0) * (j + .5) / N], u = f.teile.some((t) => drin(t, p)), v = g.teile.some((t) => drin(t, p));
    if (u && v) beide++; if (u || v) eine++;
  }
  return eine > 0 && beide / eine > .75;
}

const verbinde = (eigen, fremd) => { const a = [...new Set([...kennungen(eigen), ...kennungen(fremd)])].filter((i) => i !== eigen.id); return a.length ? { auch: a } : {}; };
const verzeichnis = (dinge) => { const m = new Map(); for (const d of dinge) for (const i of kennungen(d)) if (!m.has(i) || i === d.id) m.set(i, d); return m; };
const finde = (m, x) => { for (const i of kennungen(x)) if (m.has(i)) return m.get(i); return null; };

/**
 * Rechnet aus, was sich durch das Paket ändert, ohne etwas zu speichern.
 * Stein: Der neuere Stand gewinnt. Geräumt gewinnt, außer der Stein wurde danach noch einmal getroffen.
 * Fläche: Bei gleicher Herkunft gewinnt die letzte Änderung, sonst behält jedes Gerät Namen und Grenze.
 */
export function mische(eigen, paket) {
  const weg = new Map(); for (const g of [...eigen.geraeumt, ...paket.geraeumt]) weg.set(g.id, Math.max(g.am, weg.get(g.id) ?? 0));
  const alt = new Map(eigen.geraeumt.map((g) => [g.id, g.am])), geraeumt = [...weg].filter(([id, am]) => alt.get(id) !== am).map(([id, am]) => ({ id, am }));
  const istWeg = (s) => kennungen(s).some((i) => weg.has(i) && weg.get(i) >= stein(s));
  const zahlen = { steineNeu: 0, steineNeuer: 0, steineWeg: 0, felderNeu: 0, felderNeuer: 0 };

  const meine = eigen.steine.filter((s) => !s.test), bekannt = verzeichnis(meine), steine = new Map();
  const vergeben = new Set(paket.steine.map((s) => finde(bekannt, s)?.id).filter(Boolean));
  for (const s of paket.steine) {
    let e = finde(bekannt, s); e = e && (steine.get(e.id) ?? e);
    if (e) {
      const neuer = stein(s) > stein(e) || (stein(s) === stein(e) && (s.n ?? 1) > (e.n ?? 1)), auch = verbinde(e, s);
      if (neuer) { if (meine.some((m) => m.id === e.id)) zahlen.steineNeuer++; steine.set(e.id, { ...e, ...s, id: e.id, ...auch }); } else if ((auch.auch?.length ?? 0) > (e.auch?.length ?? 0)) steine.set(e.id, { ...e, ...auch });
      continue;
    }
    if (istWeg(s)) continue;
    // Auf beiden Geräten einzeln gemerkt: Ort mitteln. Steine aus derselben Datei bleiben getrennt.
    let nah = null, w = NAH;
    if (s.art !== 'strecke') for (const m of meine) { if (m.art === 'strecke' || vergeben.has(m.id) || istWeg(m)) continue; const d = Math.hypot(m.x - s.x, m.y - s.y); if (d < w) { w = d; nah = m; } }
    if (nah) {
      const a = nah.n ?? 1, b = s.n ?? 1; vergeben.add(nah.id); zahlen.steineNeuer++;
      steine.set(nah.id, { ...nah, x: (nah.x * a + s.x * b) / (a + b), y: (nah.y * a + s.y * b) / (a + b), n: a + b, am: Math.min(nah.am, s.am), zuletzt: Math.max(stein(nah), stein(s)), ...verbinde(nah, s) });
    } else { zahlen.steineNeu++; steine.set(s.id, s); for (const i of kennungen(s)) bekannt.set(i, s); }
  }
  const entfernt = meine.filter((m) => istWeg(steine.get(m.id) ?? m)).map((m) => m.id); zahlen.steineWeg = entfernt.length;
  for (const id of entfernt) steine.delete(id);

  const felder = new Map(), bekannteFelder = verzeichnis(eigen.felder);
  for (const f of paket.felder) {
    let e = finde(bekannteFelder, f) ?? eigen.felder.find((x) => gleicheFlaeche(x, f)); e = e && (felder.get(e.id) ?? e);
    if (!e) { zahlen.felderNeu++; felder.set(f.id, f); for (const i of kennungen(f)) bekannteFelder.set(i, f); continue; }
    const auch = verbinde(e, f);
    if (e.id === f.id && stand(f) > stand(e)) { zahlen.felderNeuer++; const n = { ...e, ...f, ...auch }; delete n.punkt; felder.set(e.id, n); } else if ((auch.auch?.length ?? 0) > (e.auch?.length ?? 0)) felder.set(e.id, { ...e, ...auch });
  }
  return { steine: [...steine.values()], felder: [...felder.values()], geraeumt, entfernt, zahlen };
}

/** Was die App vor dem Übernehmen zeigt, eine Zeile je Punkt. Leer heißt: nichts Neues. */
export function beschreibe(z) {
  const n = (k, eins, viele) => k ? [`${k} ${k === 1 ? eins : viele}`] : [];
  return [...n(z.steineNeu, 'neuer Steinpunkt', 'neue Steinpunkte'), ...n(z.steineNeuer, 'Steinpunkt wird genauer oder neuer', 'Steinpunkte werden genauer oder neuer'), ...n(z.steineWeg, 'geräumter Steinpunkt verschwindet', 'geräumte Steinpunkte verschwinden'), ...n(z.felderNeu, 'neue Fläche', 'neue Flächen'), ...n(z.felderNeuer, 'geänderte Fläche', 'geänderte Flächen')];
}
