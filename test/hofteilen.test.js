import test from 'node:test';
import assert from 'node:assert/strict';
import speicherDienst, { Hof } from '../hofspeicher/src/index.js';
import { lies, mische, packe } from '../js/austausch.js';
import { anwenden, beende, einladung, gleicheAb, gruende, hole, liesEinladung, neuesGeheimnis, nichts, oeffne, verschliesse } from '../js/hofteilen.js';

const APP = 'https://app.example', URL_ = 'https://hof.example/', quadrat = (x, l = 80) => [[x, 0], [x + l, 0], [x + l, l], [x, l]];
const feld = (id, x, name, am = 1, dazu) => ({ id, name, teile: [quadrat(x)], landwirt: null, am, ...dazu }), st = (id, x, t, dazu) => ({ id, x, y: 5, r: 1, n: 1, am: t, zuletzt: t, ...dazu });
/** Der echte Dienst mit einem Lager im Speicher */
function dienst(t) {
  const hoefe = new Map(), pakete = []; let netz = true, vorher = null;
  const HOEFE = { idFromName: (n) => n, get: (n) => { if (!hoefe.has(n)) { const m = new Map(); hoefe.set(n, new Hof({ storage: { get: async (k) => m.get(k), put: async (o) => { for (const [k, v] of Object.entries(o)) m.set(k, v); }, deleteAll: async () => m.clear() } })); } return hoefe.get(n); } }, env = { APP, HOEFE };
  t.mock.method(globalThis, 'fetch', async (url, o) => { if (!netz) throw new TypeError('kein Netz'); const v = vorher; if (o.method === 'PUT' && v) { vorher = null; await v(); } if (o.body) pakete.push(o.body); return speicherDienst.fetch(new Request(url, { method: o.method, body: o.body, headers: { ...o.headers, origin: APP } }), env); });
  return { env, hoefe, pakete, set netz(n) { netz = n; }, set vorPut(f) { vorher = f; } };
}
/** Ein Handy mit eigenem Bestand */
class Handy {
  constructor(name, b = {}) { this.name = name; this.b = { felder: [], steine: [], geraeumt: [], kategorien: [], landwirte: [], ...b }; this.offen = false; }
  async teile() { this.hof = await gruende(this.b, this.name, URL_); return this; }
  async tritt(bei) { const { paket } = await hole(bei.hof.geheim, 0, URL_); this.b = anwenden(this.b, mische(this.b, paket, { hof: true })); this.hof = { geheim: bei.hof.geheim, stand: 0, marke: '' }; await this.ab(); return this; }
  async ab() { const r = await gleicheAb(this.hof, { bestand: () => this.b, uebernimm: async (m) => { this.b = anwenden(this.b, m); }, darf: () => !this.offen, von: this.name, speicher: URL_ }); this.hof = r.hof; return r; }
  loesche(id, am = Date.now()) { const f = this.b.felder.find((x) => x.id === id); this.b = { ...this.b, felder: this.b.felder.filter((x) => x !== f), geraeumt: [...this.b.geraeumt, ...[f.id, ...(f.auch ?? [])].map((i) => ({ id: i, am, hof: true }))] }; }
  namen() { return this.b.felder.map((f) => f.name).sort(); }
}

test('Hof: Marie sieht alles von Riccardo, Neues läuft in beide Richtungen, danach ist Ruhe', async (t) => {
  const d = dienst(t), r = await new Handy('Riccardo', { felder: [feld('a', 0, 'Hausacker'), feld('b', 200, 'Wiese')], steine: [st('s', 10, 5), st('test', 1, 1, { test: true })] }).teile();
  const m = await new Handy('Marie', { felder: [feld('m', 600, 'Koppel')] }).tritt(r); assert.deepEqual(m.namen(), ['Hausacker', 'Koppel', 'Wiese']); assert.deepEqual(m.b.steine.map((s) => s.id), ['s']);
  const e = await r.ab(); assert.deepEqual(r.namen(), m.namen()); assert.equal(e.zahlen.felderNeu, 1); assert.equal(e.von, 'Marie');
  r.b.felder.push(feld('c', 400, 'Neu', 9)); await r.ab(); await m.ab(); assert.ok(m.namen().includes('Neu'));
  const n = d.pakete.length; for (const h of [r, m, r, m]) await h.ab(); assert.equal(d.pakete.length, n, 'nichts schaukelt sich auf');
});
test('Hof: dasselbe Feld auf beiden Handys eingetragen, Umbenennen und Löschen kommt trotzdem an', async (t) => {
  const d = dienst(t), r = await new Handy('R', { felder: [feld('a', 0, 'Eins', 1)], steine: [st('x', 10, 5)] }).teile(), m = await new Handy('M', { felder: [feld('z', 1, 'Zwei', 2)], steine: [st('y', 10.5, 6)] }).tritt(r); await r.ab(); await m.ab(); await r.ab();
  assert.equal(r.b.felder.length, 1); assert.deepEqual(r.namen(), m.namen()); assert.equal(r.b.steine.length, 1); assert.equal(r.b.steine[0].x, m.b.steine[0].x);
  const n = d.pakete.length; for (const h of [r, m, r, m]) await h.ab(); assert.equal(d.pakete.length, n);
  m.b.felder = [{ ...m.b.felder[0], name: 'Drei', geaendert: 50 }]; await m.ab(); await r.ab(); assert.deepEqual(r.namen(), ['Drei']); assert.equal(r.b.felder[0].id, 'a');
  m.loesche('z'); await m.ab(); const e = await r.ab(); assert.deepEqual(r.namen(), []); assert.equal(e.zahlen.felderWeg, 1); await m.ab(); assert.deepEqual(m.namen(), []);
});
test('Hof: ohne Netz bleibt alles, später kommt beides zusammen, auch gleichzeitig', async (t) => {
  const d = dienst(t), r = await new Handy('R', { felder: [feld('a', 0, 'A')] }).teile(), m = await new Handy('M').tritt(r);
  d.netz = false; r.b.felder.push(feld('b', 300, 'B')); await assert.rejects(r.ab(), { grund: 'netz' }); assert.deepEqual(r.namen(), ['A', 'B']); d.netz = true;
  m.b.felder.push(feld('c', 600, 'C')); d.vorPut = () => m.ab(); await r.ab(); await m.ab(); assert.deepEqual(r.namen(), ['A', 'B', 'C']); assert.deepEqual(m.namen(), ['A', 'B', 'C']);
});
test('Hof: ist etwas offen, geht Eigenes raus und Fremdes kommt erst danach', async (t) => {
  dienst(t); const r = await new Handy('R', { felder: [feld('a', 0, 'A')] }).teile(), m = await new Handy('M').tritt(r);
  m.b.felder.push(feld('c', 600, 'C')); await m.ab(); r.offen = true; r.b.felder.push(feld('b', 300, 'B')); await r.ab(); assert.deepEqual(r.namen(), ['A', 'B']);
  await m.ab(); assert.deepEqual(m.namen(), ['A', 'B', 'C']); r.offen = false; await r.ab(); assert.deepEqual(r.namen(), ['A', 'B', 'C']);
});
test('Hof: nach dem Löschen geändert bleibt, aus einem Link zurückgeholt bleibt auch', async (t) => {
  dienst(t); const r = await new Handy('R', { felder: [feld('a', 0, 'A'), feld('b', 300, 'B')] }).teile(), m = await new Handy('M').tritt(r), alt = packe(r.b);
  m.loesche('a', 100); r.b.felder[0] = { ...r.b.felder[0], name: 'A neu', geaendert: 200 }; await m.ab(); await r.ab(); await m.ab(); assert.deepEqual(m.namen(), ['A neu', 'B']); assert.deepEqual(r.namen(), ['A neu', 'B']);
  m.loesche('b'); await m.ab(); await r.ab(); assert.deepEqual(r.namen(), ['A neu']);
  await new Promise((f) => setTimeout(f, 5)); m.b = anwenden(m.b, mische(m.b, lies(alt))); await m.ab(); await r.ab(); assert.deepEqual(r.namen(), ['A neu', 'B']);
});
test('Steine teilen per Link löscht weiterhin keine Flächen', () => {
  const b = { felder: [], steine: [], geraeumt: [{ id: 'a', am: 99, hof: true }, { id: 's', am: 99 }] }, p = lies(packe(b)); assert.deepEqual(p.geraeumt, [{ id: 's', am: 99 }]);
  const m = mische({ felder: [feld('a', 0, 'A')], steine: [], geraeumt: [] }, { ...p, geraeumt: [{ id: 'a', am: 99, hof: true }] }); assert.ok(nichts(m));
});
test('Hof: im Speicher steht nichts Lesbares, fremde Schlüssel öffnen nichts', async (t) => {
  const d = dienst(t), r = await new Handy('Riccardo', { felder: [feld('a', 0, 'Geheimacker')] }).teile(), adresse = [...d.hoefe.keys()][0], roh = Buffer.from(d.pakete[0]).toString('latin1');
  assert.ok(!/Geheimacker|Riccardo/.test(roh)); assert.notEqual(adresse, r.hof.geheim); assert.ok(!adresse.includes(r.hof.geheim));
  await assert.rejects(oeffne(d.pakete[0], neuesGeheimnis())); assert.equal(await oeffne(await verschliesse('Grüße', r.hof.geheim), r.hof.geheim), 'Grüße');
  assert.equal(liesEinladung(`Komm dazu:\n${einladung(r.hof.geheim, 'https://x/')}\nGruß`), r.hof.geheim); assert.equal(liesEinladung('https://x/#hof=abc'), null);
  await assert.rejects(hole(neuesGeheimnis(), 0, URL_), { grund: 'weg' });
  await beende(r.hof.geheim, URL_); r.b.felder.push(feld('b', 300, 'B')); await assert.rejects(r.ab(), { grund: 'weg' }); await beende(r.hof.geheim, URL_);
});
test('Hofspeicher: fremde Herkunft, Unsinn, zu viel und zu oft werden abgewiesen', async (t) => {
  const { env } = dienst(t), ruf = (o = {}, e = env, pfad = '') => speicherDienst.fetch(new Request(URL_ + pfad, { ...o, headers: { origin: APP, authorization: `Hof ${'a'.repeat(43)}`, ...o.headers } }), e);
  assert.equal((await ruf({ headers: { origin: 'https://fremd.example' } })).status, 403); assert.equal((await ruf({ method: 'PUT', headers: { authorization: 'Hof x' }, body: 'x' })).status, 400); assert.equal((await ruf()).status, 404);
  assert.equal((await ruf({ method: 'PUT', body: new Uint8Array(1_500_001) })).status, 413); assert.equal((await ruf({ method: 'PUT', body: new Uint8Array(5) })).status, 400);
  const p = { method: 'PUT', body: new Uint8Array(50) }; assert.equal((await ruf(p, env, '?stand=3')).status, 404); assert.equal((await ruf(p)).status, 200); assert.equal((await ruf(p)).status, 409, 'überschreibt keinen bestehenden Hof');
  const r = await ruf(); assert.equal(r.headers.get('x-stand'), '1'); assert.equal((await r.arrayBuffer()).byteLength, 50); assert.equal((await ruf({}, env, '?stand=1')).status, 204);
  assert.equal((await ruf({}, { ...env, TEMPO: { limit: async () => ({ success: false }) } })).status, 429);
});
