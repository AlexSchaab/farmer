// Alles bleibt auf dem Gerät, in IndexedDB. Zum schnellen Rechnen liegt eine Kopie im Speicher.
const LAGER = ['felder', 'steine', 'fahrten', 'geraeumt', 'kategorien', 'landwirte', 'wuensche']; // was in die Sicherung gehört. geraeumt: { id, am } je geräumtem Stein, damit er beim Austausch nicht wiederkommt. Mit hof: true sind es gelöschte Flächen und ihre Hindernisse, das gilt nur im gemeinsamen Hof. kategorien: eigene, siehe arten.js. weg: gelöscht, der Name bleibt für alte Punkte. landwirte: siehe landwirte.js. wuensche: siehe wuensche.js
const ALLE = [...LAGER, 'berichte'];
let offen;
function auf() {
  offen ??= new Promise((ja, nein) => {
    const r = indexedDB.open('ackerlotse', 6);
    r.onupgradeneeded = () => { for (const l of ALLE) if (!r.result.objectStoreNames.contains(l)) r.result.createObjectStore(l, { keyPath: 'id' }); };
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ja(r.result); }; r.onerror = () => nein(r.error);
  });
  return offen;
}
async function tu(lager, art, arbeit) {
  const db = await auf();
  return new Promise((ja, nein) => { const t = db.transaction(lager, art), r = arbeit(t); t.oncomplete = () => ja(r?.result); t.onabort = t.onerror = () => nein(t.error); });
}
export const bestand = { felder: [], steine: [], fahrten: [], geraeumt: [], kategorien: [], landwirte: [], wuensche: [], berichte: [] };
let fehler = () => {};
export const beiFehler = (f) => { fehler = f; };
let geaendert = () => {};
/** f() nach jeder Änderung an etwas, das zum gemeinsamen Hof gehört */
export const beiAenderung = (f) => { geaendert = f; };
const GETEILT = ['felder', 'steine', 'geraeumt', 'kategorien', 'landwirte'];
export const neueId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export async function ladeAlles() { for (const l of ALLE) bestand[l] = await tu(l, 'readonly', (t) => t.objectStore(l).getAll()); }
export function setze(lager, ...dinge) {
  for (const d of dinge) { const i = bestand[lager].findIndex((x) => x.id === d.id); if (i < 0) bestand[lager].push(d); else bestand[lager][i] = d; }
  return tu(lager, 'readwrite', (t) => { for (const d of dinge) t.objectStore(lager).put(d); }).then((r) => { if (GETEILT.includes(lager)) geaendert(); return r; }).catch(fehler);
}
export function entferne(lager, ...ids) {
  const weg = new Set(ids); bestand[lager] = bestand[lager].filter((x) => !weg.has(x.id));
  return tu(lager, 'readwrite', (t) => { for (const id of ids) t.objectStore(lager).delete(id); }).then((r) => { if (GETEILT.includes(lager)) geaendert(); return r; }).catch(fehler);
}
/** Bittet den Browser, die Daten nicht von selbst wegzuräumen */
export const behalte = () => navigator.storage?.persist?.().catch(() => false);

export const sicherung = (dazu = {}) => JSON.stringify({ app: 'ackerlotse', format: 1, am: new Date().toISOString(), ...Object.fromEntries(LAGER.map((l) => [l, bestand[l]])), ...dazu });
const zahl = Number.isFinite, punkt = (p) => Array.isArray(p) && p.length === 2 && p.every(zahl);
/** Prüft eine Sicherungsdatei. Wirft, wenn sie nicht passt. */
export function pruefeSicherung(text) {
  const d = JSON.parse(text);
  if (d?.app !== 'ackerlotse' || d.format !== 1) throw new Error('Keine Ackerlotse-Sicherung');
  const id = (x) => typeof x?.id === 'string';
  if (!d.felder?.every((f) => id(f) && typeof f.name === 'string' && f.teile?.length && f.teile.every((t) => t.length > 2 && t.every(punkt)))
    || !d.steine?.every((s) => id(s) && zahl(s.x) && zahl(s.y)) || !d.fahrten?.every((f) => id(f) && Array.isArray(f.weg) && f.weg.every(punkt))
    || !(d.geraeumt ?? []).every((g) => id(g) && zahl(g.am)) || !(d.kategorien ?? []).every((k) => id(k) && typeof k.name === 'string' && k.name.trim())
    || !(d.landwirte ?? []).every((l) => id(l) && typeof l.name === 'string' && l.name.trim())
    || !(d.wuensche ?? []).every((w) => id(w) && typeof w.text === 'string' && zahl(w.am))) throw new Error('Die Datei ist beschädigt');
  return d;
}
export async function spieleEin(text) {
  const d = pruefeSicherung(text), jetzt = Date.now(), vermerkt = new Map(bestand.geraeumt.map((g) => [g.id, g.am]));
  // Bewusst zurückgeholt: gilt ab jetzt wieder, sonst verschwindet es beim nächsten Abgleich mit dem gemeinsamen Hof.
  const gilt = (x, t, feld) => [x.id, ...(x.auch ?? [])].some((i) => vermerkt.get(i) >= t) ? { ...x, [feld]: jetzt } : x;
  d.felder = d.felder.map((f) => gilt(f, f.geaendert ?? f.am ?? 0, 'geaendert')); d.steine = d.steine.map((s) => gilt(s, s.zuletzt ?? s.am ?? 0, 'zuletzt'));
  for (const l of LAGER) if (d[l]?.length) await setze(l, ...d[l]);
  const zurueck = new Set([...d.steine, ...d.felder].flatMap((s) => [s.id, ...(s.auch ?? [])])), doch = bestand.geraeumt.filter((g) => zurueck.has(g.id)); // bewusst zurückgeholt, also nicht mehr geräumt
  if (doch.length) await entferne('geraeumt', ...doch.map((g) => g.id));
  return d;
}
/**
 * Speichert das Ergebnis von mische() in einem Zug: entweder alles oder nichts.
 * Die Kopie im Speicher ändert sich sofort. So baut, was währenddessen dazukommt, schon auf dem neuen Stand auf.
 */
export async function uebernimm({ steine, felder, geraeumt, kategorien, landwirte, entfernt, felderWeg = [] }) {
  const dazu = { steine, felder, geraeumt, kategorien, landwirte }, raus = { steine: entfernt, felder: felderWeg };
  for (const [l, dinge] of Object.entries(dazu)) { const m = new Map(bestand[l].map((x) => [x.id, x])); for (const d of dinge) m.set(d.id, d); for (const id of raus[l] ?? []) m.delete(id); bestand[l] = [...m.values()]; }
  try { await tu(Object.keys(dazu), 'readwrite', (t) => { for (const [l, dinge] of Object.entries(dazu)) for (const d of dinge) t.objectStore(l).put(d); for (const [l, ids] of Object.entries(raus)) for (const id of ids) t.objectStore(l).delete(id); }); } catch (e) { await ladeAlles().catch(() => {}); throw e; }
  geaendert();
}
