// Liest einen Fehlerbericht aus der App und spielt den Küchentest mit dem aktuellen Rechenweg nach.
// Aufruf: node werkstatt/bericht.mjs datei.txt
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Koppler, blickrichtung } from '../js/schritte.js';

const roh = readFileSync(process.argv[2]), b = JSON.parse(String(roh[0] === 0x1f && roh[1] === 0x8b ? gunzipSync(roh) : roh)); // aus dem Briefkasten kommt er gepackt
if (b.app !== 'ackerlotse' || b.typ !== 'bericht') throw new Error('Das ist kein Ackerlotse-Bericht.');
const lies = (k) => (b.kanaele[k] || '').split(';').filter(Boolean).map((z) => z.split(',').map(Number)), m = (v) => v.toFixed(1);
console.log(`Bericht vom ${new Date(b.am).toLocaleString('de-DE')}, Version ${b.version}, ${b.art}, ${Math.round(b.dauer / 1000)} s`);
console.log(`Gerät: ${b.geraet.kennung}\nNotiz: ${b.notiz || '-'}`);
if (b.masse) console.log(`Gerät am Traktor: ${JSON.stringify(b.masse)}`);
for (const k of Object.keys(b.kanaele)) { const z = lies(k); if (z.length > 1) console.log(`${k}: ${z.length} Werte, ${m((z.length - 1) / Math.max(.001, (z.at(-1)[0] - z[0][0]) / 1000))} je Sekunde`); }
for (const s of b.steine) console.log(`${s.kat ?? 'stein'} ${s.id.slice(0, 6)}: ${s.x} / ${s.y}, ${s.n ?? 1}×`);
if (b.art === 'schritte') {
  const GRAD = Math.PI / 180, k = new Koppler([0, 0], b.schritt), alles = [...lies('bewegung').map((z) => ['b', z]), ...lies('lage').map((z) => ['l', z]), ...lies('kompass').map((z) => ['k', z]), ...b.ereignisse.map((e) => ['e', [e.ms, e]])].sort((x, y) => x[1][0] - y[1][0]), neu = {};
  console.log('Zeit, Schritt, Ort neu gerechnet, Kurs:');
  for (const [art, z] of alles) {
    const t = z[0];
    if (art === 'b') { if (k.bewege(Math.hypot(z[1], z[2], z[3]) / 100, t)) console.log(`${m(t / 1000)} s  ${k.n}  ${m(k.x)} / ${m(k.y)}  ${Math.round(((k.kurs / GRAD) % 360 + 360) % 360)}°`); }
    else if (art === 'e') { const e = z[1]; if (e.was === 'stein') neu[e.id] = [k.x, k.y]; if (e.was === 'abgleich' && neu[e.stein]) { console.log(`   Abgleich: neu gerechnet ${m(Math.hypot(k.x - neu[e.stein][0], k.y - neu[e.stein][1]))} m daneben, in der App ${e.daneben} m`); k.anker(neu[e.stein]); } else console.log(`   ${m(t / 1000)} s ${JSON.stringify(e)}`); }
    else { const r = blickrichtung(z[1] / 10, z[2] / 10, z[3] / 10, z[4]); k.richte(art === 'l' ? r : null, art === 'k' ? r : z[5] >= 0 ? (z[5] / 10 + z[4]) * GRAD : null, t); }
  }
} else for (const e of b.ereignisse) console.log(JSON.stringify(e));
