// Steine und Flächen von Gerät zu Gerät: eine Datei packen, prüfen und mit dem eigenen Bestand zusammenführen.
// Reines Rechnen ohne Oberfläche. Dieselbe Datei zweimal einzulesen ändert nichts.
import { FARBEN, katVon } from './arten.js';
import { drin, kasten } from './geo.js';

const NAH = 2.5; // m: So nah beieinander gilt es als derselbe Stein, wie beim Antippen während der Fahrt
const rund = (v) => Math.round(v * 100) / 100, stein = (s) => s.zuletzt ?? s.am ?? 0, stand = (f) => f.geaendert ?? f.am ?? 0;
/** Unter diesen Kennungen ist das Ding bekannt, auch auf anderen Geräten */
export const kennungen = (x) => [x.id, ...(x.auch ?? [])];

/** Fahrten, Profil, Teststeine und die Notizen zu Landwirten bleiben auf dem Gerät. hof: für den gemeinsamen Hof, nur dort gelten auch gelöschte Flächen. */
export function packe({ felder, steine, geraeumt, kategorien = [], landwirte = [] }, von = '', jetzt = Date.now(), { hof = false } = {}) {
  return JSON.stringify({
    app: 'ackerlotse', typ: 'austausch', format: 1, am: jetzt, von,
    felder: felder.map(({ id, auch, name, landwirt, teile, am, geaendert }) => ({ id, auch, name, landwirt, teile: teile.map((t) => t.map((p) => p.map(rund))), am, geaendert })),
    steine: steine.filter((s) => !s.test).map((s) => ({ ...s, x: rund(s.x), y: rund(s.y) })),
    geraeumt: geraeumt.filter((g) => hof || !g.hof).map(({ id, am, hof: h }) => ({ id, am, ...(h && { hof: true }) })),
    kategorien: kategorien.map(({ id, name, farbe, am, geaendert, weg }) => ({ id, name, farbe, am, geaendert, weg })),
    landwirte: landwirte.map(({ id, name, farbe, am, geaendert, weg }) => ({ id, name, farbe, am, geaendert, weg })),
  });
}

// ---- Link statt Datei: Der Inhalt steckt gepackt hinter dem #. Diesen Teil schickt der Browser nie an einen Server. ----
const LINK_MAX = 8000, TEXT_MAX = 5_000_000; // Zeichen. Bei sehr langen Links ist nicht sicher, dass Messenger sie ganz antippbar machen.
export const durch = async (daten, strom, max = Infinity) => {
  const teile = []; let n = 0; const r = new Blob([daten]).stream().pipeThrough(strom).getReader();
  for (;;) { const { done, value } = await r.read(); if (done) break; if ((n += value.length) > max) { r.cancel().catch(() => {}); throw new Error('zu groß'); } teile.push(value); }
  return new Uint8Array(await new Blob(teile).arrayBuffer());
};
/** Macht aus packe() einen Link. null, wenn er zu lang würde oder das Gerät nicht packen kann, dann bleibt die Datei. */
export async function alsLink(text, adresse) {
  try {
    const b = await durch(text, new CompressionStream('deflate')); let roh = ''; for (const x of b) roh += String.fromCharCode(x);
    const link = `${adresse}#s=${btoa(roh).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`; return link.length > LINK_MAX ? null : link;
  } catch { return null; }
}
/** Nimmt alles, was ankommt: Link, ganze Nachricht mit Link oder Inhalt einer Datei. Gibt den Inhalt für lies() zurück. */
export async function auspacken(text) {
  if (/^\s*\{/.test(text)) return text;
  const s = text.match(/#s=([\w-]+)/)?.[1]; if (!s) throw new Error('Darin sind keine Steine von Ackerlotse.');
  try { return new TextDecoder().decode(await durch(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)), new DecompressionStream('deflate'), TEXT_MAX)); } catch { throw new Error('Der Link ist nicht vollständig angekommen. Lass dir die Steine als Datei schicken.'); }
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
      return { id: id(f.id), ...auch(f.auch), name: (typeof f.name === 'string' && f.name.trim().slice(0, 40)) || 'Fläche', ...(f.landwirt !== undefined && { landwirt: f.landwirt === null ? null : id(f.landwirt) }), teile, am: zeit(f.am), ...(zahl(f.geaendert) && { geaendert: zeit(f.geaendert) }) };
    }),
    steine: reihe(d.steine).filter((s) => !s?.test).map((s) => ({
      id: id(s?.id), ...auch(s.auch), x: wert(s.x), y: wert(s.y), r: zahl(s.r) ? Math.max(.5, Math.min(10, s.r)) : 1, am: zeit(s.am),
      ...(s.art === 'strecke' ? { art: 'strecke', ...(s.gruppe && { gruppe: id(s.gruppe) }), ...(zahl(s.zuletzt) && { zuletzt: zeit(s.zuletzt) }) } : { n: zahl(s.n) ? Math.max(1, Math.round(s.n)) : 1, zuletzt: zeit(s.zuletzt ?? s.am) }),
      ...(zahl(s.genau) && { genau: s.genau }), ...(s.hand === true && { hand: true }), ...(s.kat != null && { kat: id(s.kat) }),
    })),
    ...(d.wenden && { wenden: { tag: /^\d{4}-\d\d-\d\d$/.test(d.wenden.tag) && !Number.isNaN(Date.parse(d.wenden.tag)) ? d.wenden.tag : kaputt(), felder: reihe(d.wenden.felder).map((f) => ({ id: id(f?.id), ...(f.teil === true && { teil: true }) })) } }), // Liste zum Wenden, siehe gemaeht.js
    geraeumt: reihe(d.geraeumt ?? []).map((g) => ({ id: id(g?.id), am: zeit(g.am), ...(g.hof === true && { hof: true }) })),
    kategorien: reihe(d.kategorien ?? []).filter((k) => typeof k?.name === 'string' && k.name.trim() && String(k.id).startsWith('eigen-')).map((k) => ({
      id: id(k.id), name: k.name.trim().slice(0, 24), farbe: Object.hasOwn(FARBEN, k.farbe) ? k.farbe : 'blau', am: zeit(k.am), geaendert: zeit(k.geaendert ?? k.am), ...(k.weg === true && { weg: true }),
    })),
    landwirte: reihe(d.landwirte ?? []).filter((l) => typeof l?.name === 'string' && l.name.trim() && String(l.id).startsWith('hof-')).map((l) => ({
      id: id(l.id), name: l.name.trim().slice(0, 32), farbe: Object.hasOwn(FARBEN, l.farbe) ? l.farbe : 'blau', am: zeit(l.am), geaendert: zeit(l.geaendert ?? l.am), ...(l.weg === true && { weg: true }),
    })),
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
 * Kategorie: Der neuere Stand gewinnt. Handys mit Version 6 oder älter lassen `kat` weg, dann zählt die Angabe, die es noch gibt.
 * Fläche: Bei gleicher Herkunft gewinnt die letzte Änderung, sonst behält jedes Gerät Namen und Grenze.
 * Landwirt einer Fläche: Handys mit Version 10 oder älter lassen `landwirt` weg, dann zählt die Angabe, die es noch gibt.
 * hof: gemeinsamer Hof. Dann soll überall dasselbe stehen: Gelöschte Flächen verschwinden, und bei Flächen gewinnt immer die letzte Änderung.
 * Ohne hof zählt ein Löschvermerk vom gemeinsamen Hof nicht. Was so zurückkommt, gilt ab jetzt wieder, sonst wäre es beim nächsten Abgleich gleich wieder weg.
 */
export function mische(eigen, paket, { hof = false, jetzt = Date.now() } = {}) {
  const alt = new Map(eigen.geraeumt.map((g) => [g.id, g])), vermerke = new Map(alt);
  for (const g of paket.geraeumt) if ((hof || !g.hof) && g.am > (vermerke.get(g.id)?.am ?? -1)) vermerke.set(g.id, g);
  const geraeumt = [...vermerke.values()].filter((g) => alt.get(g.id) !== g), weg = new Map([...vermerke].filter(([, g]) => hof || !g.hof).map(([id, g]) => [id, g.am]));
  const istWeg = (s, t = stein(s)) => kennungen(s).some((i) => weg.has(i) && weg.get(i) >= t);
  const zurueck = (x, t) => !hof && kennungen(x).some((i) => alt.get(i)?.hof && alt.get(i).am >= t);
  const zahlen = { steineNeu: 0, steineNeuer: 0, steineWeg: 0, felderNeu: 0, felderNeuer: 0, felderWeg: 0, katNeu: 0, katNeuer: 0, landNeu: 0, landNeuer: 0 };

  const meine = eigen.steine.filter((s) => !s.test), bekannt = verzeichnis(meine), steine = new Map();
  const vergeben = new Set(paket.steine.map((s) => finde(bekannt, s)?.id).filter(Boolean));
  for (let s of paket.steine) {
    let e = finde(bekannt, s); e = e && (steine.get(e.id) ?? e);
    if (e) {
      const neuer = stein(s) > stein(e) || (stein(s) === stein(e) && (s.n ?? 1) > (e.n ?? 1)), auch = verbinde(e, s);
      if (neuer) { if (meine.some((m) => m.id === e.id)) zahlen.steineNeuer++; steine.set(e.id, { ...e, ...s, id: e.id, ...auch }); } else if ((auch.auch?.length ?? 0) > (e.auch?.length ?? 0) || (!e.kat && s.kat)) steine.set(e.id, { ...e, ...(!e.kat && s.kat && { kat: s.kat }), ...auch });
      continue;
    }
    if (istWeg(s)) continue; if (zurueck(s, stein(s))) s = { ...s, zuletzt: jetzt };
    // Auf beiden Geräten einzeln gemerkt: Ort mitteln. Steine aus derselben Datei bleiben getrennt.
    let nah = null, w = NAH;
    if (s.art !== 'strecke') for (const m of meine) { if (m.art === 'strecke' || katVon(m) !== katVon(s) || vergeben.has(m.id) || istWeg(m)) continue; const d = Math.hypot(m.x - s.x, m.y - s.y); if (d < w) { w = d; nah = m; } }
    if (nah) {
      const a = nah.n ?? 1, b = s.n ?? 1; vergeben.add(nah.id); zahlen.steineNeuer++;
      steine.set(nah.id, { ...nah, x: (nah.x * a + s.x * b) / (a + b), y: (nah.y * a + s.y * b) / (a + b), n: a + b, am: Math.min(nah.am, s.am), zuletzt: Math.max(stein(nah), stein(s)), ...verbinde(nah, s) });
    } else { zahlen.steineNeu++; steine.set(s.id, s); for (const i of kennungen(s)) bekannt.set(i, s); }
  }
  const entfernt = meine.filter((m) => istWeg(steine.get(m.id) ?? m)).map((m) => m.id); zahlen.steineWeg = entfernt.length;
  for (const id of entfernt) steine.delete(id);

  const felder = new Map(), bekannteFelder = verzeichnis(eigen.felder);
  for (let f of paket.felder) {
    let e = finde(bekannteFelder, f) ?? eigen.felder.find((x) => gleicheFlaeche(x, f)); e = e && (felder.get(e.id) ?? e);
    if (!e) { if (hof && istWeg(f, stand(f))) continue; if (zurueck(f, stand(f))) f = { ...f, geaendert: jetzt }; zahlen.felderNeu++; felder.set(f.id, f); for (const i of kennungen(f)) bekannteFelder.set(i, f); continue; }
    const auch = verbinde(e, f);
    if ((hof || e.id === f.id) && stand(f) > stand(e)) { if (eigen.felder.some((x) => x.id === e.id)) zahlen.felderNeuer++; const n = { ...e, ...f, id: e.id, ...auch }; delete n.punkt; felder.set(e.id, n); }
    else if (e.landwirt === undefined && f.landwirt !== undefined) { if (f.landwirt) zahlen.felderNeuer++; felder.set(e.id, { ...e, landwirt: f.landwirt, ...auch }); }
    else if ((auch.auch?.length ?? 0) > (e.auch?.length ?? 0)) felder.set(e.id, { ...e, ...auch });
  }
  const felderWeg = hof ? eigen.felder.filter((f) => { const n = felder.get(f.id) ?? f; return istWeg(n, stand(n)); }).map((f) => f.id) : []; zahlen.felderWeg = felderWeg.length;
  for (const id of felderWeg) felder.delete(id);

  const kategorien = [], meineKat = new Map((eigen.kategorien ?? []).map((k) => [k.id, k]));
  for (const k of paket.kategorien ?? []) { const e = meineKat.get(k.id); if (e && stand(e) >= stand(k)) continue; kategorien.push(k); if (!k.weg) zahlen[e ? 'katNeuer' : 'katNeu']++; }
  const landwirte = [], meineLand = new Map((eigen.landwirte ?? []).map((l) => [l.id, l]));
  for (const l of paket.landwirte ?? []) { const e = meineLand.get(l.id); if (e && stand(e) >= stand(l)) continue; landwirte.push({ ...(e?.notiz && { notiz: e.notiz }), ...l }); if (!l.weg) zahlen[e ? 'landNeuer' : 'landNeu']++; }
  return { steine: [...steine.values()], felder: [...felder.values()], geraeumt, kategorien, landwirte, entfernt, felderWeg, zahlen };
}

/** Was die App vor dem Übernehmen zeigt, eine Zeile je Punkt. Leer heißt: nichts Neues. */
export function beschreibe(z) {
  const n = (k, eins, viele) => k ? [`${k} ${k === 1 ? eins : viele}`] : [];
  return [...n(z.steineNeu, 'neues Hindernis', 'neue Hindernisse'), ...n(z.steineNeuer, 'Hindernis wird genauer oder neuer', 'Hindernisse werden genauer oder neuer'), ...n(z.steineWeg, 'geräumtes Hindernis verschwindet', 'geräumte Hindernisse verschwinden'), ...n(z.felderNeu, 'neue Fläche', 'neue Flächen'), ...n(z.felderNeuer, 'geänderte Fläche', 'geänderte Flächen'), ...n(z.felderWeg, 'gelöschte Fläche verschwindet', 'gelöschte Flächen verschwinden'), ...n(z.katNeu, 'neue Kategorie', 'neue Kategorien'), ...n(z.katNeuer, 'geänderte Kategorie', 'geänderte Kategorien'), ...n(z.landNeu, 'neuer Landwirt', 'neue Landwirte'), ...n(z.landNeuer, 'geänderter Landwirt', 'geänderte Landwirte')];
}
