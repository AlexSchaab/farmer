// Welche Flächen sind an einem Tag gemäht, und welche muss jemand noch wenden? Reines Rechnen ohne Oberfläche, die Blätter stehen in app.js.
// Gerechnet wird aus den gespeicherten Fahrten. Was die App nicht wissen kann (ohne Handy gemäht), hakt der Landwirt selbst an.
import { packe } from './austausch.js';
import { GERAETE, getan } from './geraete.js';
import { flaeche, hektar, her, inFlaeche, innenpunkt, kasten } from './geo.js';

const WENIG = .15; // Darunter ist man nur über die Fläche gefahren, etwa zur nächsten
export const GANZ = .7; // Ab hier gilt sie als fertig. Vorgewende und Überlappung machen die Rechnung ungenau
const LUECKE = 40; // m: Größere Sprünge sind GPS-Aussetzer, keine gefahrene Strecke

/** Kalendertag als Text, vor: so viele Tage früher */
export const tagVon = (t = Date.now(), vor = 0) => { const d = new Date(t); d.setDate(d.getDate() - vor); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); };
/** Was wurde auf der Fahrt gemacht? Fahrten bis Version 21 kennen nur das Gerät, manchmal nur dessen Namen. */
export function wasGetan(fahrt, geraete = []) {
  if (fahrt.getan) return fahrt.getan;
  const g = geraete.find((x) => x.id === fahrt.geraetId) ?? geraete.find((x) => x.name === fahrt.geraet); if (g) return getan([g]);
  const t = GERAETE.find((x) => x.name === fahrt.geraet); return t ? getan([{ typ: t.id }]) : null;
}

const gemerkt = new Map(); // Fahrt und Flächen ändern sich selten, die Startseite wird oft gezeichnet
/** Gefahrene Meter je Fläche: Map aus Kennung und Metern. Eine Fahrt führt oft über mehrere Flächen. */
export function meterJeFlaeche(fahrt, felder) {
  const stand = `${fahrt.weg.length}|${felder.map((f) => `${f.id}:${f.geaendert ?? f.am}`).join()}`, alt = gemerkt.get(fahrt.id); if (alt?.stand === stand) return alt.meter;
  const meter = new Map(), k = felder.map((f) => [f, kasten(f.teile.flat())]); let da = null;
  for (let i = 1; i < fahrt.weg.length; i++) {
    const [a, b] = fahrt.weg[i - 1], p = fahrt.weg[i], [x, y] = p, m = Math.hypot(x - a, y - b); if (m > LUECKE) continue;
    if (!da || !inFlaeche(da, p)) da = k.find(([f, q]) => x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3] && inFlaeche(f, p))?.[0] ?? null;
    if (da) meter.set(da.id, (meter.get(da.id) ?? 0) + m);
  }
  gemerkt.set(fahrt.id, { stand, meter }); return meter;
}
export const qmVon = (f) => f.teile.reduce((s, t) => s + flaeche(t), 0);
/** Bearbeitete Flächen aus Fahrten: [{ feld, anteil, um }], die zuletzt befahrene zuerst. anteil: 1 ist einmal ganz */
export function bearbeitet(fahrten, felder) {
  const alle = new Map();
  for (const f of fahrten) for (const [id, m] of meterJeFlaeche(f, felder)) { const e = alle.get(id) ?? { qm: 0, um: 0 }; e.qm += m * f.breite; e.um = Math.max(e.um, f.ende); alle.set(id, e); }
  return felder.filter((f) => alle.has(f.id)).map((feld) => { const e = alle.get(feld.id); return { feld, anteil: e.qm / Math.max(1, qmVon(feld)), um: e.um }; }).filter((e) => e.anteil >= WENIG).sort((a, b) => b.um - a.um);
}
/**
 * Alle Flächen, die an dem Tag gemäht sind. hand: { dazu: [Kennungen], weg: [Kennungen] }, vom Landwirt selbst an- oder abgehakt.
 * Liefert { feld, anteil (null: von Hand), um, an }. Abgehakte bleiben mit an: false in der Liste, damit man sie zurückholen kann.
 */
export function gemaehtAm(tag, { fahrten, felder, geraete = [], hand = {} }) {
  const von = bearbeitet(fahrten.filter((f) => tagVon(f.start) === tag && wasGetan(f, geraete) === 'gemäht'), felder), weg = hand.weg ?? [], dazu = hand.dazu ?? [];
  return [...von.map((e) => ({ ...e, an: !weg.includes(e.feld.id) })), ...felder.filter((f) => dazu.includes(f.id) && !von.some((e) => e.feld.id === f.id)).map((feld) => ({ feld, anteil: null, um: null, an: true }))];
}
/** Neue Angaben von Hand, wenn eine Fläche angetippt wurde. erkannt: Die App hat sie selbst gefunden */
export function hake(hand, id, an, erkannt) {
  const ohne = (l) => (l ?? []).filter((x) => x !== id), neu = { dazu: ohne(hand?.dazu), weg: ohne(hand?.weg) };
  if (an && !erkannt) neu.dazu.push(id); if (!an && erkannt) neu.weg.push(id); return neu;
}
/** Nur die letzten Tage aufheben */
export const letzteTage = (alle, jetzt = Date.now(), tage = 7) => Object.fromEntries(Object.entries(alle).filter(([t]) => t >= tagVon(jetzt, tage)));

// ---- Weitergeben ----
/** Nur die gemähten Flächen, dazu was darauf liegt und wem sie gehören. Ältere Versionen lesen es als gewöhnliches Steine-Paket. */
export function packeGemaeht(liste, tag, bestand, von = '', mitSteinen = true) {
  const felder = liste.map((e) => e.feld), wem = new Set(felder.map((f) => f.landwirt)), steine = mitSteinen ? bestand.steine.filter((s) => felder.some((f) => inFlaeche(f, [s.x, s.y]))) : [];
  const d = JSON.parse(packe({ felder, steine, geraeumt: [], kategorien: (bestand.kategorien ?? []).filter((k) => steine.some((s) => s.kat === k.id)), landwirte: (bestand.landwirte ?? []).filter((l) => wem.has(l.id)) }, von));
  return JSON.stringify({ ...d, wenden: { tag, felder: liste.map((e) => ({ id: e.feld.id, ...(e.anteil != null && e.anteil < GANZ && { teil: true }) })) } });
}
const ort = (f) => { const [lon, lat] = her(innenpunkt(f.teile.reduce((a, b) => flaeche(b) > flaeche(a) ? b : a))); return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(5)},${lon.toFixed(5)}`; };
/** Tag in Worten */
export const tagText = (tag) => new Date(`${tag}T12:00`).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
/** Nachricht, die auch ohne die App hilft: Name, Größe und Ort jeder Fläche. link: null, wenn er zu lang wäre */
export function wendeText(liste, tag, { von = '', link = null, wem = () => null } = {}) {
  const n = liste.length, zeilen = liste.map(({ feld, anteil }, i) => `${i + 1}. ${feld.name}, ${hektar(qmVon(feld))}${wem(feld) ? `, ${wem(feld)}` : ''}${anteil != null && anteil < GANZ ? ' (erst zum Teil gemäht)' : ''}\n${ort(feld)}`);
  return [`Gemäht am ${tagText(tag)}${von ? ` von ${von}` : ''}. ${n === 1 ? 'Diese Fläche muss' : `Diese ${n} Flächen müssen`} gewendet werden:`, ...zeilen, `Zusammen ${hektar(liste.reduce((s, e) => s + qmVon(e.feld), 0))}.`, link && `Mit Ackerlotse alle auf der Karte sehen:\n${link}`].filter(Boolean).join('\n\n');
}

// ---- Beim Empfänger ----
/** Neue Liste zum Wenden. ids: Kennungen, unter denen die Flächen hier gespeichert sind */
export const neuerAuftrag = (paket, ids, jetzt = Date.now()) => ({ von: paket.von, tag: paket.wenden.tag, am: jetzt, felder: paket.wenden.felder.map((f, i) => ({ id: ids[i], ...(f.teil && { teil: true }) })).filter((f, i, a) => f.id && a.findIndex((x) => x.id === f.id) === i), hand: {} });
/** Stand der Liste: { feld, teil, fertig }. Fertig ist, was man abhakt oder seit dem Empfang mit dem Wender befahren hat. */
export function wendeStand(auftrag, { fahrten, felder, geraete = [] }) {
  const da = auftrag.felder.map((x) => ({ x, feld: felder.find((f) => f.id === x.id) })).filter((e) => e.feld);
  const selbst = bearbeitet(fahrten.filter((f) => f.ende > auftrag.am && wasGetan(f, geraete) === 'gewendet'), da.map((e) => e.feld));
  return da.map(({ x, feld }) => ({ feld, teil: !!x.teil, fertig: auftrag.hand[feld.id] ?? selbst.some((e) => e.feld.id === feld.id && e.anteil >= GANZ) }));
}
