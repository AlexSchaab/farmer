import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { drin, entpacke, flaeche, her, hin, innenpunkt, vereinfacheRing, weite, weiter } from '../js/geo.js';
import { Filter } from '../js/ortung.js';
import { angehaengt, GERAETE, gespannMasse, getan, GRUPPEN, geraetOrt, inWorten, liesMeter, masse, Nachlauf, neuesGeraet, rat, sauber, TRAKTOR } from '../js/geraete.js';
import { skizze } from '../js/skizze.js';
import { Warner } from '../js/warner.js';
import { daneben, Erkennung } from '../js/erkennung.js';
import { blickrichtung, Koppler, Schrittzaehler } from '../js/schritte.js';
import { baueBericht, Protokoll } from '../js/protokoll.js';
import { art, auswahl, baueKategorie, warnName, zaehle } from '../js/arten.js';
import { bestand } from '../js/db.js';
import { alsLink, auspacken, lies, mische, packe } from '../js/austausch.js';
import { GANZ, gemaehtAm, hake, letzteTage, neuerAuftrag, packeGemaeht, tagVon, wasGetan, wendeStand, wendeText } from '../js/gemaeht.js';
import { hakeAb, kurzeWege, lageVon, naechste, planStand, waehle, wegAdressen } from '../js/route.js';
import { pruefeSicherung } from '../js/db.js';
import { jahr, licht, sauberesProfil, sonne, vorTagen } from '../js/hof.js';

test('Android hält die App nicht für eine andere unter derselben Adresse', () => {
  const m = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url))), seite = 'https://alexschaab.github.io/farmer/';
  assert.equal(new URL(m.id, new URL(m.start_url, seite).origin).href, seite);
});

const quadrat = (x, y, a) => [[x, y], [x + a, y], [x + a, y + a], [x, y + a]];
let same = 7; const zufall = () => (same = same * 16807 % 2147483647) / 2147483647;
const rausch = (s) => s * Math.sqrt(-2 * Math.log(zufall())) * Math.cos(2 * Math.PI * zufall());

import { AB, ersteSchritte, Merker, uebungsStufe } from '../js/anleitung.js';
import { NEUES, seit } from '../js/neues.js';
import { VERSION } from '../js/version.js';
import { anleitung, umgebung } from '../js/rechte.js';
import { baueLandwirt, besitzer, fahrtenFuer, flaechenVon } from '../js/landwirte.js';
import { gespanne, kennung, entfernung, nachGebrauch, sortiert, standort, brauchbar, traktorFuer, zuletztAuf } from '../js/startklar.js';
import { geraet, nochOffen, sendeWege, wunschText } from '../js/wuensche.js';

test('Neuerungen: oberster Eintrag passt zur Version, Reihenfolge stimmt', () => {
  assert.equal(NEUES[0].version, VERSION); assert.ok(NEUES.every((n, i) => n.punkte.length && !Number.isNaN(Date.parse(n.am)) && (!i || n.version < NEUES[i - 1].version)));
  assert.deepEqual(seit(VERSION), []); assert.equal(seit(VERSION - 1).length, 1);
});
test('Meter und Grad passen zusammen', () => {
  const p = hin(7.911, 50.5295), [lon, lat] = her(p);
  assert.ok(Math.abs(lon - 7.911) < 1e-9 && Math.abs(lat - 50.5295) < 1e-9);
  // Stockum-Püschen bis Elbingen: Großkreis zum Vergleich
  const a = [7.903, 50.6041], b = [7.911, 50.5295], r = Math.PI / 180, h = Math.sin((b[1] - a[1]) * r / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin((b[0] - a[0]) * r / 2) ** 2;
  assert.ok(Math.abs(weite(hin(...a), hin(...b)) / (2 * 6371000 * Math.asin(Math.sqrt(h))) - 1) < .003);
});
test('Flächen: Größe, innen, nach außen schieben', () => {
  const q = quadrat(100, 100, 50); assert.equal(flaeche(q), 2500);
  assert.ok(drin(q, [120, 120]) && !drin(q, [90, 120]));
  assert.ok(Math.abs(flaeche(weiter(q, 2)) - 54 * 54) < 1e-6);
  assert.ok(Math.abs(flaeche(weiter([...q].reverse(), 2)) - 54 * 54) < 1e-6);
  const l = [[0, 0], [100, 0], [100, 10], [10, 10], [10, 100], [0, 100]]; assert.ok(drin(l, innenpunkt(l)));
  assert.equal(vereinfacheRing([[0, 0], [25, .2], [50, 0], [50, 50], [0, 50]], 1).length, 4);
});
test('Vorerkannte Felder: alle brauchbar, Startorte dabei, Tipp trifft genau ein Feld', () => {
  const d = JSON.parse(readFileSync(new URL('../daten/gebiet.json', import.meta.url)));
  for (const o of ['Stockum-Püschen', 'Elbingen', 'Mähren', 'Roßbach']) assert.ok(d.orte.some(([n]) => n === o), o);
  const ringe = d.felder.map(([, z]) => entpacke(z)); assert.ok(ringe.length > 3000);
  for (const r of ringe) { assert.ok(r.length >= 3 && flaeche(r) > 1000); }
  let doppelt = 0; for (let i = 0; i < ringe.length; i += 12) { const p = innenpunkt(ringe[i]); if (ringe.filter((r) => drin(r, p)).length > 1) doppelt++; } assert.ok(doppelt < 3, `${doppelt} doppelt`);
});

test('Filter: ruhiger und näher dran als rohes GPS, Kurs stimmt', () => {
  const f = new Filter(); let roh = 0, glatt = 0, n = 0;
  for (let t = 1; t <= 90; t++) {
    const wahr = [3 * t * Math.sin(1), 3 * t * Math.cos(1)], m = [wahr[0] + rausch(1.5), wahr[1] + rausch(1.5)];
    f.miss({ x: m[0], y: m[1], t: t * 1000, genau: 4 });
    if (t > 15) { const l = f.lage(t * 1000); roh += weite(m, wahr); glatt += weite([l.x, l.y], wahr); n++; }
  }
  assert.ok(glatt < roh * .85, `${glatt / n} gegen ${roh / n}`);
  assert.ok(Math.abs(f.lage(90_000).kurs - 1) < .25); assert.ok(Math.abs(f.lage(90_000).tempo - 3) < .8);
  const a = f.lage(90_000), b = f.lage(91_000); assert.ok(weite([a.x, a.y], [b.x, b.y]) > 2, 'rechnet zwischen Messungen weiter');
});
test('Filter: ein Ausreißer zählt nicht, ein echter Ortswechsel schon', () => {
  const f = new Filter(); for (let t = 1; t < 20; t++) f.miss({ x: 0, y: 0, t: t * 1000, genau: 4 });
  assert.equal(f.miss({ x: 200, y: 0, t: 20_000, genau: 4 }), false); assert.ok(Math.abs(f.lage(20_000).x) < 1);
  f.miss({ x: 200, y: 0, t: 21_000, genau: 4 }); f.miss({ x: 200, y: 0, t: 22_000, genau: 4 }); assert.ok(Math.abs(f.lage(22_000).x - 200) < 1);
});

const W = { werke: [{ versatz: 0, seite: 0, breite: 3 }], abstand: 25, sekunden: 6 }, lage = (y, kurs = 0, tempo = 2, x = 0) => ({ x, y, kurs, tempo, genau: 2 });
test('Warnung: einmal ab 25 m, nach dem Umdrehen wieder', () => {
  const w = new Warner(), s = [{ id: 'a', x: 0, y: 100, r: 1 }], neu = [];
  for (let y = 0; y <= 115; y++) if (w.pruefe(lage(y), s, W).neu) neu.push(y);
  assert.deepEqual(neu, [75]);
  for (let y = 115; y >= 90; y--) if (w.pruefe(lage(y, Math.PI), s, W).neu) neu.push(-y);
  assert.deepEqual(neu, [75, -115], 'auf dem Rückweg sofort, der Stein ist nur 15 m weg');
});
test('Warnung: Nachbarbahn bleibt still, Seite und Mähwerksversatz stimmen, schnell heißt früher', () => {
  const w = () => new Warner();
  assert.equal(w().pruefe(lage(0), [{ id: 'a', x: 6, y: 15, r: 1 }], W).naechster, null);
  assert.equal(w().pruefe(lage(0), [{ id: 'a', x: -1.5, y: 15, r: 1 }], W).naechster.seite, 'links');
  assert.equal(w().pruefe(lage(0, Math.PI / 2), [{ id: 'a', x: 15, y: -1.5, r: 1 }], W).naechster.seite, 'rechts');
  assert.equal(w().pruefe(lage(0), [{ id: 'a', x: 0, y: 15, r: 1 }], { ...W, werke: [{ versatz: 4, seite: 0, breite: 3 }] }).naechster.weg, 10);
  assert.ok(w().pruefe(lage(0, 0, 6), [{ id: 'a', x: 0, y: 34, r: 1 }], W).neu); assert.ok(!w().pruefe(lage(0, 0, 2), [{ id: 'a', x: 0, y: 34, r: 1 }], W).neu);
});

test('Erkennung: Feld aus der Karte erst nach 25 m, Vorbeifahren stört nicht, bekannte Fläche sofort', () => {
  const v = { id: 1, ring: quadrat(0, 0, 100) }, felder = [], e = new Erkennung({ felder: () => felder, vorschlag: (p) => drin(v.ring, p) ? v : null });
  const fahre = (von, nach) => { const aus = [], n = Math.ceil(weite(von, nach) / 2.5); for (let i = 0; i <= n; i++) { const a = e.punkt([von[0] + (nach[0] - von[0]) * i / n, von[1] + (nach[1] - von[1]) * i / n]); if (a) aus.push(a.art); } return aus; };
  assert.deepEqual(fahre([2, -20], [2, 120]), []); assert.deepEqual(fahre([50, 120], [50, 60]), ['vorschlag']); assert.deepEqual(fahre([50, 60], [50, 20]), []);
  felder.push({ id: 'f', teile: [quadrat(300, 0, 80)] }); assert.deepEqual(fahre([280, 40], [340, 40]), ['feld']);
});
test('Losfahren: Nachfrage nur, wenn der Standort klar nicht zur Fläche passt', () => {
  const ziel = { id: 'z', teile: [quadrat(0, 0, 100), quadrat(500, 0, 100)] }, nachbar = { id: 'n', teile: [quadrat(100, 0, 100)] }, felder = [ziel, nachbar], d = (x, y, genau = 5) => daneben(ziel, [x, y], genau, felder);
  assert.equal(d(50, 50), null, 'drauf'); assert.equal(d(550, 50), null, 'auf der zweiten Teilfläche'); assert.equal(d(-40, 50), null, 'Einfahrt');
  assert.equal(d(-80, 50, 40), null, 'GPS zu ungenau'); assert.deepEqual(d(-80, 50), { weg: 80, auf: null });
  assert.equal(d(112, 50), null, 'Grenze zum Nachbarn'); assert.deepEqual(d(140, 50), { weg: 40, auf: nachbar }); assert.equal(d(140, 50, undefined).weg, 40);
});
test('Erkennung: umfahrene Runde wird zur Fläche, hin und her auf dem Weg nicht', () => {
  const neu = () => new Erkennung({ felder: () => [], vorschlag: () => null, breite: 3 });
  const lauf = (e, ecken) => { for (let i = 1; i < ecken.length; i++) { const [a, b] = [ecken[i - 1], ecken[i]], n = Math.ceil(weite(a, b) / 2.5); for (let k = 0; k < n; k++) { const r = e.punkt([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); if (r) return r; } } return null; };
  const r = lauf(neu(), [[0, 0], [80, 0], [80, 60], [0, 60], [0, -5]]); assert.equal(r.art, 'runde'); assert.ok(Math.abs(flaeche(r.ring) - 83 * 63) < 600, String(flaeche(r.ring)));
  assert.equal(lauf(neu(), [[0, 0], [200, 0], [200, 4], [0, 4]]), null);
});
test('Schritte: Gehen zählt, Stillstand nicht', () => {
  const z = new Schrittzaehler(); let n = 0;
  for (let t = 0; t < 5000; t += 20) if (z.miss(9.81 + rausch(.15), t)) n++; assert.equal(n, 0);
  for (let t = 5000; t < 15_000; t += 20) if (z.miss(9.81 + 2.5 * Math.sin((t - 5000) / 600 * 2 * Math.PI) + rausch(.2), t)) n++;
  assert.ok(n >= 15 && n <= 18, String(n));
});
test('Sicherung: nur passende Dateien', () => {
  assert.throws(() => pruefeSicherung('{}')); assert.throws(() => pruefeSicherung(JSON.stringify({ app: 'ackerlotse', format: 1, felder: [{ id: 'a', name: 'x', teile: [[[0, 0]]] }], steine: [], fahrten: [] })));
  assert.ok(pruefeSicherung(JSON.stringify({ app: 'ackerlotse', format: 1, felder: [{ id: 'a', name: 'x', teile: [quadrat(0, 0, 9)] }], steine: [{ id: 's', x: 1, y: 2 }], fahrten: [] })));
});
test('Sonne: Sommer, Winter und Licht der Tageszeit', () => {
  const nah = (d, soll) => assert.ok(Math.abs(d - Date.parse(soll)) < 6 * 60_000, `${d.toISOString()} statt ${soll}`);
  const w = sonne(new Date('2026-12-21T12:00:00Z')), s = sonne(new Date('2026-06-21T12:00:00Z'));
  nah(w.auf, '2026-12-21T07:30:00Z'); nah(w.unter, '2026-12-21T15:26:00Z'); nah(s.auf, '2026-06-21T03:15:00Z'); nah(s.unter, '2026-06-21T19:43:00Z');
  assert.deepEqual(['T03:00', 'T07:40', 'T12:00', 'T15:00', 'T20:00'].map((t) => licht(new Date(`2026-12-21${t}:00Z`))), ['nacht', 'morgen', 'tag', 'abend', 'nacht']);
});
test('Startseite: Jahr, Tage und Profil', () => {
  const am = (j, m, t, h = 12) => +new Date(j, m, t, h);
  assert.deepEqual(jahr([{ start: am(2026, 4, 1), ende: am(2026, 4, 1, 14), meter: 1000, breite: 3 }, { start: am(2025, 4, 1), ende: am(2025, 4, 1, 14), meter: 9, breite: 3 }], 2026), { fahrten: 1, qm: 3000, meter: 1000, ms: 7_200_000 });
  assert.equal(vorTagen(am(2026, 4, 1, 23), new Date(2026, 4, 2, 1)), 'gestern'); assert.equal(vorTagen(am(2026, 2, 28), new Date(2026, 2, 30, 1)), 'vor 2 Tagen');
  assert.deepEqual(sauberesProfil({ name: ' Anna ', hof: 5, pferd: 'x'.repeat(99), boese: 1 }), { name: 'Anna', hof: '', pferd: 'x'.repeat(24), fell: '' });
});
test('Stempel passt zum Stand der Dateien', () => { execFileSync(process.execPath, ['stempel.mjs', '--pruefen'], { cwd: new URL('..', import.meta.url) }); });

test('Blickrichtung: Neigen ändert die Richtung nicht', () => {
  const g = Math.PI / 180, nah = (a, b) => assert.ok(Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < .02, `${a / g} statt ${b / g}`);
  for (const kurs of [0, 90, 200]) for (const beta of [0, 30, 60, 85]) nah(blickrichtung(360 - kurs, beta, 0), kurs * g);
  nah(blickrichtung(0, 0, 0, 90), 90 * g); // quer gehalten zeigt die rechte Kante nach vorn
});
test('Küchentest: Der Stein bleibt nach zehnmal hin und her an seinem Platz, auch wenn Metall den Kompass verbiegt', () => {
  const g = Math.PI / 180, k = new Koppler([0, 0], 3.5); let t = 0, kurs = 0, drift = 0;
  const lauf = (sek, geht, drehe = 0) => { for (let i = 0; i < sek * 50; i++) {
    t += 20; kurs += drehe * .02; drift += 2 * g / 60 * .02; // Kreisel läuft 2 Grad je Minute weg
    const pendel = geht ? 6 * g * Math.sin(t / 1200 * 2 * Math.PI) : 0;
    k.richte(kurs + drift + pendel + 1, kurs + 30 * g * Math.sin(kurs + 1.2) + rausch(3 * g), t); // Kompass bis 30 Grad falsch, je nach Richtung
    k.bewege(9.81 + (geht ? 2.5 * Math.sin(t / 600 * 2 * Math.PI) : 0) + rausch(.2), t);
  } };
  lauf(1, false);
  for (let r = 0; r < 10; r++) { lauf(3.6, true); lauf(1.2, true, Math.PI / 1.2); lauf(3.6, true); lauf(1.2, true, Math.PI / 1.2); }
  assert.ok(Math.hypot(k.x, k.y) < 8, `${k.x.toFixed(1)} / ${k.y.toFixed(1)}`);
  k.anker([1, 2]); assert.deepEqual([k.x, k.y, k.seitAnker], [1, 2, 0]);
});
test('Bericht: Küchentest ohne echten Standort, Fahrt nur mit nahen Steinen', () => {
  const p = new Protokoll({ art: 'schritte', minuten: 6, mitte: [5000, -3000], schritt: 3.5 }); p.nimm('ort', p.t0, 50_035, -30_000, 0, 0); p.nimm('gps', p.t0, 71_234, 61_234, 90, -1, -1, 5); p.sag('stein', { id: 's', x: 5003.5, y: -3000 });
  const b = baueBericht(p, [{ id: 's', x: 5003.5, y: -3000, test: true }, { id: 'echt', x: 5000, y: -3000 }]);
  assert.deepEqual(b.steine.map((s) => [s.id, s.x, s.y]), [['s', 3.5, 0]]); assert.equal(b.kanaele.ort, '0,35,0,0,0'); assert.ok(!/5000|5003|3000|71234|61234/.test(JSON.stringify([b.steine, b.kanaele, b.ereignisse])));
  const f = new Protokoll({ art: 'fahrt', minuten: 60 }); f.nimm('ort', f.t0, 0, 0, 0, 0); assert.deepEqual(baueBericht(f, [{ id: 'nah', x: 20, y: 0 }, { id: 'fern', x: 900, y: 0 }, { id: 'test', x: 1, y: 0, test: true }]).steine.map((s) => s.id), ['nah']);
});

const leer = () => ({ felder: [], steine: [], geraeumt: [] });
const st = (id, x, t, dazu) => ({ id, x, y: 0, r: 1, n: 1, am: t, zuletzt: t, ...dazu });
/** Schickt den Bestand von a als Datei an b und gibt den neuen Bestand von b zurück */
const schicke = (a, b) => {
  const m = mische(b, lies(packe(a))), setz = (alt, neu) => [...new Map([...alt, ...neu].map((x) => [x.id, x])).values()];
  return { zahlen: m.zahlen, steine: setz(b.steine, m.steine).filter((s) => !m.entfernt.includes(s.id)), felder: setz(b.felder, m.felder), geraeumt: setz(b.geraeumt, m.geraeumt) };
};
const still = (z) => assert.ok(Object.values(z).every((n) => n === 0), JSON.stringify(z));
test('Austausch: beide Geräte haben danach dasselbe, zweimal einlesen ändert nichts', () => {
  const f = (id, x, name) => ({ id, name, teile: [quadrat(x, 0, 80)], am: 1 });
  let a = { ...leer(), felder: [f('fa', 0, 'Hausacker')], steine: [st('a1', 10, 10), st('a2', 11, 11), st('a3', 60, 12), st('t', 5, 5, { test: true })] };
  let b = { ...leer(), felder: [f('fb', 2, 'Hinterm Haus'), f('fc', 500, 'Weit weg')], steine: [st('b1', 10.8, 20), st('b2', 510, 21)] };
  b = schicke(a, b);
  assert.deepEqual([b.steine.length, b.felder.length], [4, 2], 'gleicher Stein und gleiches Feld nur einmal, Teststein bleibt da');
  assert.equal(b.steine.find((s) => s.id === 'b1').n, 2); assert.equal(b.felder[0].name, 'Hinterm Haus');
  still(schicke(a, b).zahlen);
  a = schicke(b, a); assert.deepEqual([a.steine.filter((s) => !s.test).length, a.felder.length, a.felder[0].name], [4, 2, 'Hausacker']);
  const orte = (d) => d.steine.filter((s) => !s.test).map((s) => s.x.toFixed(1)).sort(); assert.deepEqual(orte(a), orte(b));
  still(schicke(b, a).zahlen); still(schicke(a, b).zahlen);
});
test('Austausch: geräumt gilt auch drüben, ein späterer Treffer zählt wieder, der neuere Stand gewinnt', () => {
  const b = { ...leer(), steine: [st('x', 0, 10, { auch: ['y'] }), st('z', 50, 30)] }, a = { ...leer(), geraeumt: [{ id: 'y', am: 20 }, { id: 'z', am: 20 }] };
  const nach = schicke(a, b); assert.deepEqual(nach.steine.map((s) => s.id), ['z']);
  assert.deepEqual(schicke({ ...leer(), steine: [st('x', 0, 10)] }, { ...leer(), geraeumt: [{ id: 'x', am: 20 }] }).steine, [], 'kommt nicht zurück');
  assert.equal(schicke({ ...leer(), steine: [st('z', 51, 40, { n: 2 })] }, b).steine.find((s) => s.id === 'z').x, 51);
  assert.equal(schicke({ ...leer(), steine: [st('z', 51, 5)] }, b).steine.find((s) => s.id === 'z').x, 50);
});
test('Austausch: fremde Dateien werden geprüft', () => {
  for (const t of ['hallo', '{}', '{"app":"ackerlotse","typ":"bericht","format":1}', '{"app":"ackerlotse","format":2}', '{"app":"ackerlotse","format":1,"felder":[],"steine":[{"id":"a","x":"1","y":2}]}', '{"app":"ackerlotse","format":1,"felder":[{"id":"f","teile":[]}],"steine":[]}']) assert.throws(() => lies(t));
  const d = lies(JSON.stringify({ app: 'ackerlotse', typ: 'austausch', format: 1, felder: [], steine: [{ id: 'a', x: 1, y: 2, am: 9e15, boese: 1 }] }), 100);
  assert.deepEqual(d.steine, [{ id: 'a', x: 1, y: 2, r: 1, am: 100, n: 1, zuletzt: 100 }]);
});

test('Kategorien: ohne Angabe Stein, Unbekanntes bleibt Hindernis, eigene mit eindeutigem Namen', () => {
  assert.equal(zaehle([{}, { kat: 'stein' }, { kat: 'kanaldeckel' }]), '2 Steine, 1 Kanaldeckel'); assert.equal(art('gibtsnicht').id, 'sonst');
  const k = baueKategorie('  Vieh  tränke ', 'rot', null, 5); assert.deepEqual([k.id, k.name, k.farbe], ['eigen-vieh tränke', 'Vieh tränke', 'rot']);
  try {
    bestand.kategorien = [k]; assert.equal(auswahl()[1].name, 'Vieh tränke'); for (const n of ['vieh tränke', 'MAST', ' ']) assert.throws(() => baueKategorie(n, 'rot'));
    bestand.kategorien = [baueKategorie('Tränke', 'rot', k, 6)]; assert.equal(bestand.kategorien[0].id, k.id); assert.notEqual(baueKategorie('Vieh tränke', 'rot', null, 7).id, k.id);
    bestand.kategorien = [{ ...k, weg: true }]; assert.equal(art(k.id).name, 'Vieh tränke'); assert.equal(auswahl().length, 13); assert.equal(baueKategorie('Vieh tränke', 'rot').id, k.id);
  } finally { bestand.kategorien = []; }
});
test('Warnung nennt, was kommt', () => {
  const n = (...s) => { const w = new Warner().pruefe(lage(0), s, W); return warnName(w.naechster.stein.kat ?? 'stein', w.kats, w.anzahl > 1); }, p = (id, y, kat) => ({ id, x: 0, y, r: 1, kat });
  assert.equal(n(p('a', 10)), 'Stein'); assert.equal(n(p('a', 10), p('b', 14, 'stein')), 'Steine'); assert.equal(n(p('a', 14), p('b', 10, 'mast')), 'Mast und mehr');
});
test('Austausch: Kategorien kommen mit und überleben ein Handy mit alter Version', () => {
  const k = { id: 'eigen-tränke', name: 'Tränke', farbe: 'rot', am: 5, geaendert: 5 }, a = { ...leer(), steine: [st('d', 0, 10, { kat: 'kanaldeckel' }), st('e', 1, 10, { kat: k.id })], kategorien: [k] };
  const m = mische({ ...leer(), steine: [st('s', 0, 9)], kategorien: [] }, lies(packe(a))); assert.deepEqual([m.zahlen.steineNeu, m.zahlen.katNeu, m.kategorien], [2, 1, [k]], 'Kanaldeckel und Stein daneben bleiben getrennt');
  still(mische(a, lies(packe(a))).zahlen);
  const ohne = (t) => ({ ...leer(), steine: [st('d', 0, t)] }); // Version 6 lässt kat weg
  assert.equal(schicke(ohne(20), a).steine.find((s) => s.id === 'd').kat, 'kanaldeckel'); assert.equal(schicke(a, ohne(10)).steine.find((s) => s.id === 'd').kat, 'kanaldeckel');
  assert.equal(schicke({ ...leer(), steine: [st('d', 0, 20, { kat: 'stein' })] }, a).steine.find((s) => s.id === 'd').kat, 'stein');
  const boese = lies(JSON.stringify({ app: 'ackerlotse', typ: 'austausch', format: 1, felder: [], steine: [], kategorien: [{ id: 'stein', name: 'x' }, { id: 'eigen-a', name: 'A', farbe: 'url(x)', am: 1 }] }), 100);
  assert.deepEqual(boese.kategorien, [{ id: 'eigen-a', name: 'A', farbe: 'blau', am: 1, geaendert: 1 }]);
});

test('Wünsche: lesbarer Text, älteste zuerst, Sicherung prüft sie', () => {
  const a = { id: 'a', art: 'wunsch', text: ' Düngen eintragen ', am: Date.UTC(2026, 11, 30, 12), version: 9, geteilt: null }, b = { ...a, id: 'b', art: 'unbekannt', text: 'Größere Knöpfe', am: a.am - 86_400_000, geteilt: 5 };
  assert.equal(wunschText([a], 'Karl', 'Android'), 'Rückmeldung zu Ackerlotse von Karl (Android)\n\nWunsch, 30. Dezember 2026, Version 9:\nDüngen eintragen');
  const t = wunschText([a, b], '', 'iPhone'); assert.ok(t.startsWith('Rückmeldung zu Ackerlotse (iPhone)') && t.indexOf('1. Wunsch, 29.') < t.indexOf('2. Wunsch, 30.') && t.indexOf('1. Wunsch') > 0);
  const w = sendeWege('Größe & Maß\nzwei'); assert.equal(new URL(w.whatsapp).searchParams.get('text'), 'Größe & Maß\nzwei'); assert.equal(new URL(w.mail).searchParams.get('body'), 'Größe & Maß\r\nzwei'); assert.equal(sendeWege('x'.repeat(7000)).mail, null);
  assert.deepEqual(nochOffen([a, b]), [a]); assert.equal(geraet('Mozilla/5.0 (Macintosh)', 5), 'iPad'); assert.equal(geraet('Mozilla/5.0 (Macintosh)', 0), 'Computer');
  const s = { app: 'ackerlotse', format: 1, felder: [], steine: [], fahrten: [] };
  assert.equal(pruefeSicherung(JSON.stringify({ ...s, wuensche: [a] })).wuensche.length, 1); assert.ok(pruefeSicherung(JSON.stringify(s))); assert.throws(() => pruefeSicherung(JSON.stringify({ ...s, wuensche: [{ id: 'x' }] })));
});

test('Landwirte: eindeutiger Name, Flächen und Fahrten zugeordnet, gelöscht heißt eigener Hof', () => {
  const k = baueLandwirt({ name: ' Karl  Müller ', farbe: 'rot', notiz: ' Tel ' }, null, 5); assert.deepEqual(k, { id: 'hof-karl müller', name: 'Karl Müller', farbe: 'rot', notiz: 'Tel', am: 5, geaendert: 5 });
  const vorher = { ...bestand };
  try {
    Object.assign(bestand, { landwirte: [k], felder: [{ id: 'a' }, { id: 'b', landwirt: k.id }, { id: 'c', landwirt: null }], fahrten: [{ id: '1' }, { id: '2', landwirt: k.id }] });
    for (const name of ['karl müller', ' ']) assert.throws(() => baueLandwirt({ name, farbe: 'rot' })); assert.equal(baueLandwirt({ name: 'Karl', farbe: 'x' }, k, 6).id, k.id);
    assert.deepEqual([flaechenVon(null).map((f) => f.id), flaechenVon(k.id).map((f) => f.id), fahrtenFuer(k.id).length], [['a', 'c'], ['b'], 1]);
    bestand.landwirte = [{ ...k, weg: true }]; assert.equal(besitzer(bestand.felder[1]), null); assert.equal(flaechenVon(null).length, 3); assert.equal(fahrtenFuer(null).length, 1);
  } finally { Object.assign(bestand, vorher); }
});
test('Austausch: Landwirte kommen ohne Notiz mit, die Zuordnung überlebt ein Handy mit alter Version', () => {
  const k = { id: 'hof-karl', name: 'Karl', farbe: 'rot', notiz: 'geheim', am: 5, geaendert: 5 }, f = (am, dazu) => ({ id: 'f', name: 'Wiese', teile: [quadrat(0, 0, 80)], am, ...dazu }), a = { ...leer(), felder: [f(1, { landwirt: k.id })], landwirte: [k] };
  assert.ok(!packe(a).includes('geheim')); const neu = mische(leer(), lies(packe(a))); assert.deepEqual([neu.zahlen.landNeu, neu.zahlen.felderNeu, neu.felder[0].landwirt], [1, 1, k.id]);
  still(mische(a, lies(packe(a))).zahlen);
  const von = (eigen, paket) => schicke({ ...leer(), felder: [paket] }, { ...leer(), felder: [eigen] }).felder[0].landwirt;
  assert.equal(von(a.felder[0], f(1, { geaendert: 9 })), k.id, 'alte Version ändert die Fläche'); assert.equal(von(f(1), a.felder[0]), k.id, 'war noch nicht zugeordnet');
  assert.equal(von(a.felder[0], f(1, { geaendert: 9, landwirt: null })), null, 'bewusst zurück zum eigenen Hof'); assert.equal(von(f(1, { landwirt: null }), a.felder[0]), null);
  assert.deepEqual(mische({ ...leer(), landwirte: [k] }, lies(packe({ ...leer(), landwirte: [{ ...k, name: 'Karl M.', notiz: 'x', geaendert: 9 }] }))).landwirte, [{ ...k, name: 'Karl M.', geaendert: 9 }], 'eigene Notiz bleibt');
});
test('Geräte: Maße vom Handy aus, vorn, hinten, seitlich und zwischen den Achsen', () => {
  const t = { vorn: 3, hinten: 1.5, breite: 2.4, handy: .4 }, g = (dazu) => ({ ...neuesGeraet('frontmaehwerk', 'g'), breite: 3, laenge: 1, seite: 0, ...dazu });
  const ort = (x, kurs) => { const o = geraetOrt({ x: 100, y: 200, kurs }, masse(t, x)); return [o.x, o.y].map((v) => Math.round((v) * 100) / 100); };
  assert.deepEqual(ort(g(), 0), [99.6, 204], 'Norden: 4 m voraus, 40 cm links vom Handy');
  assert.deepEqual(ort(g(), Math.PI / 2), [104, 200.4], 'Osten: links ist Norden');
  assert.deepEqual(ort(g({ lage: 'hinten', seite: 2.4 }), 0), [102, 197.5]); assert.deepEqual(ort(g({ lage: 'hinten', seite: 2.4 }), Math.PI), [98, 202.5]);
  assert.equal(masse(t, g({ lage: 'mitte', laenge: .8 })).versatz, .8); assert.deepEqual(ort(g(), null), [100, 200], 'ohne Richtung beim Handy');
  assert.equal(masse(t, neuesGeraet('duengerstreuer', 'd')).flaeche, 12); assert.equal(masse(t, neuesGeraet('duengerstreuer', 'd')).breite, 2.4);
  assert.deepEqual(inWorten(masse(t, g())), { laengs: '4 m vor dem Handy', quer: 'von 1,9 m links bis 1,1 m rechts' });
});
test('Geräte: gezogen folgt der Kupplung, geradeaus wie starr, in der Kurve weiter innen', () => {
  const t = { vorn: 3, hinten: 1.5, breite: 2.4, handy: 0 }, m = masse(t, { ...neuesGeraet('rundballen', 'r'), laenge: 4 }), n = new Nachlauf(); let l;
  for (let y = 0; y < 30; y++) n.folge(l = { x: 0, y, kurs: 0 }, m);
  let o = geraetOrt(l, m, n.knick); assert.ok(Math.abs(o.x) < 1e-6 && Math.abs(o.y - (29 - 5.5)) < 1e-6);
  for (let i = 0; i <= 400; i++) { const w = i / 400 * Math.PI * 2; n.folge(l = { x: 8 - 8 * Math.cos(w), y: 29 + 8 * Math.sin(w), kurs: w }, m); }
  o = geraetOrt(l, m, n.knick); const radius = weite([o.x, o.y], [8, 29]), soll = Math.sqrt(8 * 8 + 1.5 * 1.5 - 4 * 4); // Lehrbuch: r² = R² + Kupplung² - Deichsel²
  assert.ok(Math.abs(radius - soll) < .05, `${radius} statt ${soll}`);
});
test('Geräte: jede Art ist vollständig, Gespeichertes wird geprüft, alte Einstellung bleibt am selben Ort', () => {
  assert.equal(new Set(GERAETE.map((g) => g.id)).size, GERAETE.length);
  for (const a of GERAETE) { assert.ok(GRUPPEN[a.gruppe] && a.name && a.auch && /^(zu|zur|zum) /.test(a.punkt), a.id); const g = { ...neuesGeraet(a.id, 'x'), name: a.name }; assert.deepEqual(sauber({ traktor: TRAKTOR, geraete: [g], aktiv: 'x' }).geraete, [g], a.id); for (const was of ['geraet', 'alles', 'traktor']) assert.ok(!/NaN|undefined|Infinity/.test(skizze(TRAKTOR, [g], was)), a.id); }
  for (const versatz of [3, 0, .5, -2.5, -.5, 7.5]) { const m = sauber(null, { breite: 4.5, versatz }), x = masse(m.traktor, m.geraete[0]); assert.deepEqual([x.versatz, x.seite, x.breite], [versatz, 0, 4.5]); assert.ok(!m.geraete[0].gemessen); }
  const b = sauber({ traktor: { vorn: 'x', breite: 99 }, geraete: [{ id: 'a', typ: 'gibtsnicht', name: 5, breite: NaN, gezogen: 'ja' }, null], aktiv: 'weg' }); assert.deepEqual([b.traktor.vorn, b.traktor.breite, b.geraete.length, b.geraete[0].typ, b.geraete[0].gezogen, b.aktiv], [3, 4, 1, 'anderes', false, 'a']);
  assert.deepEqual(['3,20', ' 3.2 m', '1e3', '', '3,2,1', '-1'].map(liesMeter), [3.2, 3.2, null, null, null, -1]);
});
test('Traktoren: ein alter Stand wird zu einem Traktor, mehrere bleiben erhalten, ältere Versionen lesen den gewählten', () => {
  const g = neuesGeraet('mulcher', 'm'), alt = sauber({ traktor: { ...TRAKTOR, vorn: 2.5, gemessen: true }, geraete: [g], aktiv: 'm' });
  assert.deepEqual([alt.traktoren.length, alt.traktor.vorn, alt.traktor.gemessen, alt.faehrt, alt.traktor.name], [1, 2.5, true, 'erster', 'Traktor']); assert.deepEqual(sauber(alt), alt);
  const m = sauber({ ...alt, traktoren: [...alt.traktoren, { ...TRAKTOR, id: 'b', name: ' Fendt ', vorn: 99 }, null], faehrt: 'b', geraete: [{ ...g, traktor: 'b', zuletzt: 5 }, { ...g, id: 'n', traktor: 'weg' }] });
  assert.deepEqual([m.traktor.name, m.traktor.vorn, m.geraete[0].traktor, m.geraete[0].zuletzt, 'traktor' in m.geraete[1]], ['Fendt', 8, 'b', 5, false]); assert.equal(sauber(JSON.parse(JSON.stringify(m))).traktor.id, 'b');
  assert.equal(sauber({ ...m, traktoren: m.traktoren.slice(0, 1) }).faehrt, 'erster', 'gelöschter Traktor');
});
test('Losfahren: Fläche, Gerät und Traktor werden richtig erraten', () => {
  const a = { id: 'a', am: 1, zuletzt: 9, teile: [quadrat(0, 0, 100)] }, b = { id: 'b', am: 5, teile: [quadrat(300, 0, 100)] }, f = [b, a], v = { id: 'v' };
  assert.deepEqual(standort([50, 50], f, () => v), { art: 'hier', feld: a }); assert.deepEqual(standort([250, 50], f), { art: 'nah', feld: b, weg: 50 });
  assert.equal(standort([200, 50], f, () => v).vorschlag, v, 'unbekanntes Feld geht vor Nachbar'); assert.equal(standort([5000, 0], f).art, 'offen'); assert.equal(standort(null, f).art, 'offen'); assert.equal(standort([0, 0], []).art, 'offen');
  assert.deepEqual([sortiert(f, [250, 50]).map(([x]) => x.id), sortiert(f, null).map(([x, w]) => [x.id, w])], [['b', 'a'], [['a', null], ['b', null]]]); assert.equal(entfernung(a, [50, 50]), 0);
  assert.deepEqual([brauchbar(null), brauchbar({ x: 1, y: 2, alter: 0, genau: 5 }), brauchbar({ x: 1, y: 2, alter: 0, genau: 80 }), brauchbar({ x: 1, y: 2, alter: 60_000, genau: 5 })], [null, [1, 2], null, null]);
  const geraete = [{ id: 'neu', name: 'N' }, { id: 'x', name: 'X', zuletzt: 1, traktor: 't2' }, { id: 'y', name: 'Y', zuletzt: 2, traktor: 'weg' }], m = { geraete, traktoren: [{ id: 't1' }, { id: 't2' }], faehrt: 't1' };
  assert.deepEqual(nachGebrauch(geraete).map((g) => g.id), ['y', 'x', 'neu']);
  assert.deepEqual([traktorFuer(m, 'x', false), traktorFuer(m, 'x', true), traktorFuer(m, 'y', false), traktorFuer(m, 'neu', false)], ['t2', 't1', 't1', 't1']);
  const fahrten = [{ feld: 'a', start: 2, geraet: 'X' }, { feld: 'a', start: 1, geraetId: 'y' }, { feld: 'b', start: 3, geraetId: 'geloescht', geraet: 'X' }]; assert.deepEqual(['a', 'b', 'c'].map((i) => zuletztAuf(i, fahrten, geraete)), ['x', null, null]);
});
test('Warnung: seitliches Gerät warnt nur in seiner Spur, Masten auch vor dem Traktor', () => {
  const m = { ...gespannMasse({ vorn: 3, hinten: 1.5, breite: 2.4, handy: 0 }, [{ ...neuesGeraet('boeschung', 'b'), breite: 1.6, laenge: 1, seite: 4 }]), abstand: 25, sekunden: 6 }, w = (x, y, kat) => new Warner().pruefe({ ...lage(0), genau: 0 }, [{ id: 'a', x, y, r: 1, kat }], m).naechster;
  assert.equal(w(4, 10).weg, 11.5); assert.equal(w(0, 10), null, 'Stein unter dem Traktor trifft das Gerät nicht'); assert.equal(w(0, 10, 'mast').weg, 6, 'ab der Traktorfront'); assert.equal(w(0, 1, 'mast'), null); assert.ok(w(4, 0, 'mast'), 'am Traktor vorbei, das Gerät kommt noch');
});

test('Mehrere Geräte: gemeinsame Breite ohne doppelte Überlappung, Reihenfolge, Tätigkeit, alte Stände', () => {
  const t = { ...TRAKTOR, handy: 0 }, front = neuesGeraet('frontmaehwerk', 'f'), heck = neuesGeraet('heckmaehwerk', 'h'), schmett = neuesGeraet('schmetterling', 's'), egge = neuesGeraet('kreiselegge', 'e'), saat = neuesGeraet('saemaschine', 'd');
  const b = (...g) => { const m = gespannMasse(t, g); return [m.flaeche, m.aussen.breite, m.aussen.seite]; };
  assert.deepEqual(b(front), [3, 3, 0]); assert.deepEqual(b(front, schmett), [8.6, 8.6, 0]); assert.deepEqual(b(schmett, front), [8.6, 8.6, 0]); assert.deepEqual(b(front, heck), [5.1, 5.1, 1.05], 'von 1,5 links bis 3,6 rechts');
  assert.deepEqual(b({ ...front, breite: 1 }, { ...heck, seite: 4 }), [3.8, 5.9, 2.45], 'die Lücke dazwischen ist nicht bearbeitet');
  assert.deepEqual([getan([front, schmett]), getan([front, neuesGeraet('wender', 'w')]), getan([egge, saat]), getan([egge])], ['gemäht', 'gemäht', 'gesät', 'bearbeitet']); assert.equal(rat([front, schmett]), 'Mähwerk anheben.'); assert.equal(rat([egge, saat]), 'Egge anheben. Sämaschine anheben.');
  const hof = { traktor: TRAKTOR, geraete: [schmett, front, heck], aktiv: 's', dazu: ['f', 's', 'weg', 'f'] }, m = sauber(hof); assert.deepEqual([m.aktiv, m.dazu, angehaengt(m).map((g) => g.id)], ['s', ['f'], ['f', 's']]); assert.deepEqual(sauber(m), m);
  assert.deepEqual([sauber({ ...hof, dazu: undefined }).dazu, sauber({ ...hof, aktiv: 'weg' }).aktiv, sauber({ ...hof, dazu: 'x' }).dazu], [[], 'f', []], 'gelöschtes Gerät: das andere bleibt dran');
  assert.ok(!/NaN|undefined|Infinity/.test(skizze(TRAKTOR, [front, schmett], 'alles')));
});
test('Mehrere Geräte: gewarnt wird in jeder Spur und bis das letzte vorbei ist', () => {
  const t = { ...TRAKTOR, handy: 0 }, m = { ...gespannMasse(t, [neuesGeraet('frontmaehwerk', 'f'), neuesGeraet('schmetterling', 's')]), abstand: 25, sekunden: 6 }, stein = (x, y, kat) => [{ id: 'a', x, y, r: 1, kat }];
  const w = (x, y, kat) => { const n = new Warner().pruefe({ ...lage(0), genau: 0 }, stein(x, y, kat), m).naechster; return n && [Math.round(n.weg * 10) / 10, n.werke]; };
  assert.deepEqual(w(0, 20), [15.1, [0, 1]], 'in der Mitte treffen ihn beide, das Frontmähwerk zuerst'); assert.deepEqual(w(4, 20), [22.3, [1]], 'außen nur das Schmetterlingsmähwerk'); assert.equal(w(7, 20), null);
  assert.deepEqual(w(0, 1), [3.3, [1]], 'vorn vorbei, hinten kommt noch'); assert.equal(w(0, -5), null); assert.deepEqual(w(0, 20, 'mast'), [15.1, [0, 1]]);
  const warner = new Warner(), neu = []; for (let y = 0; y <= 40; y++) if (warner.pruefe(lage(y), stein(0, 30), m).neu) neu.push(y); assert.deepEqual(neu, [2], 'eine Ansage für beide Geräte, nicht zwei');
});
test('Mehrere Geräte: gefahrene Kombinationen kommen wieder', () => {
  const geraete = ['f', 's', 'w'].map((id) => ({ id, name: id })), f = (start, feld, ...ids) => ({ start, feld, geraetId: ids[0], ...(ids.length > 1 && { geraetIds: ids }) });
  const fahrten = [f(1, 'a', 'f', 's'), f(2, 'a', 'w'), f(3, 'b', 's', 'f'), f(4, 'c', 'f', 'geloescht'), f(5, 'a', 'w', 'f')];
  assert.deepEqual(gespanne(fahrten, geraete), [{ ids: ['w', 'f'], zuletzt: 5 }, { ids: ['s', 'f'], zuletzt: 3 }]);
  assert.deepEqual(['a', 'b', 'c'].map((x) => zuletztAuf(x, fahrten, geraete)), ['f+w', 'f+s', null]); assert.equal(kennung(['x']), 'x');
});

test('Hinweise: ab dem fünften Mal abschaltbar, neu gezeichnet zählt nicht, zurückholen geht', () => {
  let lager = {}, t = 1e9, an = true; const m = new Merker({ laden: () => lager, sichern: (s) => { lager = s; }, an: () => an, jetzt: () => t });
  for (let i = 1; i <= AB; i++) { assert.deepEqual(m.zeige('a'), { n: i, abschaltbar: i === AB }); t += 1000; assert.equal(m.zeige('a').n, i); t += 60_000; }
  m.verstanden('a'); assert.equal(m.zeige('a'), null); t += 11 * 60_000; assert.ok(m.zeige('a').abschaltbar);
  m.nieWieder('a'); t += 1e9; assert.equal(m.zeige('a'), null); assert.ok(m.zeige('b'));
  an = false; assert.equal(m.zeige('b'), null); an = true; m.vonVorn(); assert.equal(m.zeige('a').n, 1);
});
test('Erste Schritte: der nächste offene ist dran, Überspringen geht weiter', () => {
  const leer = { name: '', flaechen: 0, gemessen: false, geuebt: false, fahrten: 0 };
  assert.equal(ersteSchritte(leer).dran.id, 'name'); assert.equal(ersteSchritte(leer, ['name']).dran.id, 'flaeche');
  assert.equal(ersteSchritte({ ...leer, name: 'A', flaechen: 1, geuebt: true }).dran.id, 'geraet');
  assert.equal(ersteSchritte({ name: 'A', flaechen: 1, gemessen: true, geuebt: true, fahrten: 1 }).dran, null);
});
test('Küchentest führt vom Merken über das Weggehen bis zur Warnung', () => {
  const s = (stufe, weg, warnt = false) => uebungsStufe(stufe, { weg, warnt });
  assert.deepEqual([s(0, null), s(0, 0), s(1, 5), s(1, 3, true), s(1, 14), s(2, 9), s(2, 9, true), s(2, null), s(3, null)], [0, 1, 1, 1, 2, 2, 3, 0, 3]);
});
test('Rechte: Gerät richtig erkannt, jede Anleitung vollständig', () => {
  const ios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1', droid = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Mobile Safari/537.36';
  assert.deepEqual(umgebung(ios, 5, true), { system: 'iphone', app: true, browser: 'safari' }); assert.deepEqual(umgebung(droid, 5, false), { system: 'android', app: false, browser: 'chrome' });
  assert.equal(umgebung('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15', 5, true).system, 'iphone', 'iPad'); assert.equal(umgebung(droid.replace('Chrome/', 'SamsungBrowser/28.0 Chrome/'), 5, true).browser, 'anderer');
  for (const r of ['standort', 'mitteilungen', 'bewegung']) for (const system of ['iphone', 'android', 'rechner']) for (const browser of ['safari', 'chrome', 'anderer']) for (const app of [true, false]) { const a = anleitung(r, { system, browser, app }, 'hof.example'); assert.ok(a.schritte.length >= 3 && !/undefined/.test(a.schritte.join()), `${r} ${system}`); }
});
test('Gemähte Flächen: jede Fläche einer Fahrt zählt, Überfahren und andere Geräte nicht, Haken von Hand gelten', () => {
  const am = new Date(2026, 5, 10, 14).getTime(), felder = ['a', 'b', 'c', 'd'].map((id, i) => ({ id, name: id, am: 1, teile: [quadrat(i * 120, 0, 100)] }));
  const bahnen = (x, n) => Array.from({ length: n * 11 }, (_, i) => { const r = Math.floor(i / 11), k = i % 11; return [x + 5 + r * 10, (r % 2 ? 10 - k : k) * 9.9 + .5]; }), quer = Array.from({ length: 48 }, (_, i) => [i * 10 + 1, 50]);
  const f = (id, weg, mehr = {}) => ({ id, start: am, ende: am + 1000, breite: 10, weg, getan: 'gemäht', ...mehr }), fahrten = [f('1', [...bahnen(0, 10), ...bahnen(120, 4)]), f('2', quer), f('3', bahnen(360, 10), { getan: undefined, geraet: 'Mulchgerät' })], tag = tagVon(am);
  const l = gemaehtAm(tag, { fahrten, felder }); assert.deepEqual(l.map((e) => e.feld.id).sort(), ['a', 'b']); assert.ok(l.find((e) => e.feld.id === 'a').anteil > .9); assert.ok(l.find((e) => e.feld.id === 'b').anteil < GANZ);
  assert.equal(gemaehtAm(tagVon(am, 1), { fahrten, felder }).length, 0);
  let hand = hake({}, 'a', false, true); hand = hake(hand, 'c', true, false); assert.deepEqual(gemaehtAm(tag, { fahrten, felder, hand }).filter((e) => e.an).map((e) => e.feld.id), ['b', 'c']); assert.deepEqual(hake(hake(hand, 'a', true, true), 'c', false, false), { dazu: [], weg: [] });
  assert.deepEqual([wasGetan({ geraetId: 'g' }, [{ id: 'g', typ: 'schmetterling' }]), wasGetan({ geraet: 'Heuwender' }), wasGetan({ geraet: 'weg' })], ['gemäht', 'gewendet', null]);
  assert.deepEqual(Object.keys(letzteTage({ '2026-06-01': 1, '2026-06-09': 2 }, am)), ['2026-06-09']);
});
test('Liste zum Wenden: nur die gemähten Flächen gehen mit, beim Empfänger hakt Fahren oder Antippen ab', async () => {
  const felder = [{ id: 'a', name: 'Hinterm Hof', am: 1, landwirt: 'hof-karl', teile: [quadrat(0, 0, 100)] }, { id: 'b', name: 'Geheim', am: 1, teile: [quadrat(300, 0, 100)] }], b = { ...leer(), felder, steine: [st('drauf', 50, 10), st('woanders', 350, 10)].map((s) => ({ ...s, y: 50 })), landwirte: [{ id: 'hof-karl', name: 'Karl', farbe: 'blau', notiz: 'geheim', am: 1 }, { id: 'hof-x', name: 'Xaver', farbe: 'rot', am: 1 }] }, liste = [{ feld: felder[0], anteil: .4 }];
  const roh = packeGemaeht(liste, '2026-06-10', b, 'Alex'), text = wendeText(liste, '2026-06-10', { von: 'Alex', link: await alsLink(roh, 'https://hof.example/'), wem: () => 'Karl' });
  assert.ok(!/Geheim|geheim|Xaver|woanders/.test(roh)); assert.match(text, /10\. Juni von Alex/); assert.match(text, /1\. Hinterm Hof, 1,00 ha, Karl \(erst zum Teil gemäht\)\nhttps:\/\/www\.google\.com\/maps\/search\/\?api=1&query=50\.565\d*,7\.800\d*/);
  const paket = lies(await auspacken(text)); assert.deepEqual(paket.wenden, { tag: '2026-06-10', felder: [{ id: 'a', teil: true }] }); assert.deepEqual([paket.felder.length, paket.steine.length], [1, 1]); assert.throws(() => lies(JSON.stringify({ ...JSON.parse(roh), wenden: { tag: 'x', felder: [] } })), /beschädigt/);
  const auftrag = neuerAuftrag(paket, ['hier'], 1000), hier = [{ ...felder[0], id: 'hier' }], weg = Array.from({ length: 110 }, (_, i) => [5 + Math.floor(i / 11) * 10, (i % 11) * 9.9 + .5]), stand = (x, getan = 'gewendet', ende = 2000) => wendeStand(x, { felder: hier, fahrten: [{ id: `w${getan}${ende}`, start: 0, ende, breite: 10, weg, getan }] })[0].fertig;
  assert.deepEqual([stand(auftrag), stand(auftrag, 'gemäht'), stand(auftrag, 'gewendet', 500), stand({ ...auftrag, hand: { hier: false } }), stand({ ...auftrag, hand: { hier: true } }, 'gemäht')], [true, false, false, false, true]);
});
test('Austausch als Link: kommt aus der ganzen Nachricht heil an, zu groß wird Datei, Abgeschnittenes fällt auf', async () => {
  const t = packe({ ...leer(), felder: [{ id: 'f', name: 'Größe & Söhne', teile: [quadrat(0, 0, 80)], am: 1 }], steine: [st('a', 1.25, 10)] }, 'Jörg'), link = await alsLink(t, 'https://hof.example/');
  assert.match(link, /^https:\/\/hof\.example\/#s=[\w-]+$/); assert.equal(await auspacken(`Steine von Jörg:\n${link}\nGruß`), t); assert.equal(await auspacken(t), t);
  await assert.rejects(auspacken(link.slice(0, -20)), /nicht vollständig/); await assert.rejects(auspacken('Hallo'), /keine Steine/);
  const viele = (n) => packe({ ...leer(), steine: Array.from({ length: n }, (_, i) => st(crypto.randomUUID(), zufall() * 3000, 1.7e12 + i * 7919)) }); assert.ok(await alsLink(viele(100), 'x')); assert.equal(await alsLink(viele(900), 'x'), null);
});

test('Was steht an: Reihenfolge, Abhaken durch Fahren oder Antippen, dann das Wenden nach Nähe', () => {
  const feld = (id, x) => ({ id, name: id, teile: [[[x, 0], [x + 100, 0], [x + 100, 100], [x, 100]]] }), felder = [feld('a', 0), feld('b', 1000), feld('c', 300)];
  const weg = Array.from({ length: 110 }, (_, i) => [5 + Math.floor(i / 11) * 10, (i % 11) * 9.9 + .5]), fahrt = (start) => ({ id: `r${start}`, start, ende: start + 9, breite: 10, weg });
  let plan = waehle(waehle(waehle([], 'a', 100), 'b', 100), 'c', 100); const offen = (fahrten = [], p = plan) => planStand(p, { fahrten, felder }).filter((e) => !e.fertig).map((e) => ({ feld: e.feld, liste: null }));
  assert.deepEqual(offen().map((e) => e.feld.id), ['a', 'b', 'c']); assert.deepEqual(offen([fahrt(200)]).map((e) => e.feld.id), ['b', 'c']); assert.equal(offen([fahrt(50)]).length, 3, 'vorher gefahren zählt nicht');
  assert.deepEqual(offen([fahrt(200)], hakeAb(hakeAb(plan, 'a', false), 'b', true)).map((e) => e.feld.id), ['a', 'c']); assert.equal(offen([], [...plan, { id: 'weg', am: 1 }]).length, 3);
  const n = naechste(offen(), { p: [50, 50], ohne: ['a'] }); assert.deepEqual([n.feld.id, n.weg, n.wohin], ['b', 950, 'Osten']);
  const wenden = felder.slice(1).map((f) => ({ feld: f, liste: 7 })); assert.equal(naechste(wenden, { p: [50, 50] }).feld.id, 'c'); assert.equal(naechste(wenden).weg, null); assert.equal(naechste([...wenden, ...offen()], { p: [320, 50] }).feld.id, 'a'); assert.equal(naechste(offen(), { ohne: ['a', 'b', 'c'] }), null);
  assert.deepEqual(kurzeWege(plan, felder).map((e) => e.id), ['a', 'c', 'b']); assert.deepEqual(kurzeWege(plan, felder, [1200, 50]).map((e) => e.id), ['b', 'c', 'a']); plan = waehle(plan, 'b'); assert.deepEqual(plan.map((e) => e.id), ['a', 'c']);
  assert.equal(lageVon(felder[0], [50, 900]).wohin, 'Süden'); assert.equal(lageVon(felder[1], [0, 1100]).wohin, 'Südosten'); assert.equal(lageVon(felder[0], [50, 50]).weg, 0);
});
test('Weg dorthin: Adressen mit Breite vor Länge, mitten auf der größten Teilfläche', () => {
  const [x, y] = hin(7.9, 50.56), q = (r) => [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]], f = { teile: [q(1).map(([a, b]) => [a + 900, b]), q(50)] };
  assert.deepEqual(wegAdressen(f), { google: 'https://www.google.com/maps/dir/?api=1&destination=50.56000%2C7.90000&travelmode=driving', apple: 'https://maps.apple.com/directions?destination=50.56000,7.90000&mode=driving' });
});
