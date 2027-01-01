// Ein Hof auf mehreren Handys: verschlüsselt packen, holen, zusammenführen, ablegen. Ohne Oberfläche, die steht in hofblatt.js.
// Jedes Handy behält seine eigene Kopie und rechnet ohne Netz weiter. Der Speicher (hofspeicher/ im Repo) sieht nur Verschlüsseltes.
import { durch, lies, mische, packe } from './austausch.js';

export const HOFSPEICHER = 'https://ackerlotse-hofspeicher.ackerlotse.workers.dev/';
const GROSS = 1_500_000, TEXT_MAX = 20_000_000, IV = 12;
const HOF = { hof: true };

const alsText = (b) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const alsBytes = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
/** Das Geheimnis steckt nur im Einladungslink und auf den Handys. Daraus entstehen Adresse und Schlüssel. */
export const neuesGeheimnis = () => alsText(crypto.getRandomValues(new Uint8Array(32)));
export const einladung = (geheim, adresse) => `${adresse}#hof=${geheim}`;
export const liesEinladung = (text) => text.match(/#hof=([\w-]{43})(?![\w-])/)?.[1] ?? null;
/** Auch eine beim Kopieren abgeschnittene Einladung ist eine */
export const istEinladung = (text) => /#hof=/.test(text);
export const kannTeilen = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined' && !!globalThis.crypto?.subtle;

async function schluessel(geheim) {
  const roh = await crypto.subtle.importKey('raw', alsBytes(geheim), 'HKDF', false, ['deriveBits', 'deriveKey']), aus = (info) => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: new TextEncoder().encode(`ackerlotse ${info}`) });
  return { adresse: alsText(new Uint8Array(await crypto.subtle.deriveBits(aus('adresse'), roh, 256))), inhalt: await crypto.subtle.deriveKey(aus('inhalt'), roh, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) };
}
export async function verschliesse(text, geheim) {
  const { inhalt } = await schluessel(geheim), iv = crypto.getRandomValues(new Uint8Array(IV)), zu = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, inhalt, await durch(text, new CompressionStream('deflate'))));
  const alles = new Uint8Array(IV + zu.length); alles.set(iv); alles.set(zu, IV); return alles;
}
export async function oeffne(bytes, geheim) {
  const { inhalt } = await schluessel(geheim), roh = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, IV) }, inhalt, bytes.subarray(IV));
  return new TextDecoder().decode(await durch(roh, new DecompressionStream('deflate'), TEXT_MAX));
}

/** Kein Netz, Speicher voll, Hof beendet: grund sagt, was los ist. 'netz' | 'weg' | 'gross' | 'kaputt' | 'neuer' */
export class HofFehler extends Error { constructor(grund, text = grund) { super(text); this.grund = grund; } }
async function frage(geheim, methode, stand, body, speicher) {
  const { adresse } = await schluessel(geheim); let r;
  try {
    r = await fetch(`${speicher}?stand=${stand}`, { method: methode, headers: { authorization: `Hof ${adresse}` }, ...(body && { body }), cache: 'no-store', signal: AbortSignal.timeout?.(30_000) });
    if (r.ok) return { status: r.status, stand: Number(r.headers.get('x-stand')), bytes: r.status === 200 && methode === 'GET' ? new Uint8Array(await r.arrayBuffer()) : null };
  } catch { throw new HofFehler('netz'); }
  if (r.status === 409) return { status: 409 };
  throw new HofFehler(r.status === 404 ? 'weg' : r.status === 413 ? 'gross' : 'netz');
}
async function lege(text, geheim, stand, speicher) {
  const paket = await verschliesse(text, geheim); if (paket.length > GROSS) throw new HofFehler('gross');
  return frage(geheim, 'PUT', stand, paket, speicher);
}
/** Holt den gemeinsamen Stand. paket ist null, wenn es nichts Neues gibt. */
export async function hole(geheim, stand = 0, speicher = HOFSPEICHER, jetzt = Date.now()) {
  const r = await frage(geheim, 'GET', stand, null, speicher); if (!r.bytes) return { stand: r.stand, paket: null };
  let text; try { text = await oeffne(r.bytes, geheim); } catch { throw new HofFehler('kaputt'); }
  try { return { stand: r.stand, paket: lies(text, jetzt) }; } catch (e) { throw new HofFehler(/neueren Version/.test(e.message) ? 'neuer' : 'kaputt', e.message); }
}
export const beende = (geheim, speicher = HOFSPEICHER) => frage(geheim, 'DELETE', 0, null, speicher).catch((e) => { if (e.grund !== 'weg') throw e; });

/** Ändert sich, sobald sich am eigenen Bestand etwas Geteiltes ändert */
export function abdruck(bestand) { let h = 0x811c9dc5, g = 5381; const t = packe(bestand, '', 0, HOF); for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); h = Math.imul(h ^ c, 0x01000193) >>> 0; g = (Math.imul(g, 33) + c) >>> 0; } return `${t.length}-${h.toString(36)}-${g.toString(36)}`; }
export const nichts = (m) => !m.steine.length && !m.felder.length && !m.geraeumt.length && !m.kategorien.length && !m.landwirte.length && !m.entfernt.length && !m.felderWeg.length;
/** Ergebnis von mische() auf einen Bestand im Speicher anwenden */
export function anwenden(b, m) {
  const setz = (alt = [], neu, weg = []) => { const k = new Map(alt.map((x) => [x.id, x])); for (const x of neu) k.set(x.id, x); for (const id of weg) k.delete(id); return [...k.values()]; };
  return { ...b, steine: setz(b.steine, m.steine, m.entfernt), felder: setz(b.felder, m.felder, m.felderWeg), geraeumt: setz(b.geraeumt, m.geraeumt), kategorien: setz(b.kategorien, m.kategorien), landwirte: setz(b.landwirte, m.landwirte) };
}

/** Neuer gemeinsamer Hof mit dem eigenen Bestand. Gibt zurück, was sich das Handy merkt. */
export async function gruende(bestand, von = '', speicher = HOFSPEICHER) {
  const geheim = neuesGeheimnis(), marke = abdruck(bestand), r = await lege(packe(bestand, von, Date.now(), HOF), geheim, 0, speicher);
  if (r.status === 409) throw new HofFehler('netz');
  return { geheim, stand: r.stand, marke, am: Date.now() };
}
/**
 * Eine Runde: holen, hier zusammenführen, Eigenes dazulegen. hof: { geheim, stand, marke }.
 * bestand(): eigener Stand gerade jetzt. uebernimm(m): Ergebnis von mische() hier speichern. darf(): Darf sich hier gerade etwas ändern?
 * Ist etwas offen, geht nur Eigenes raus. Dann bleiben stand und marke alt, und die nächste Runde holt den Rest.
 * Abgelegt wird nur, was dem gemeinsamen Stand fehlt. So schaukeln sich zwei Handys nicht auf.
 */
export async function gleicheAb(hof, { bestand, uebernimm, darf = () => true, von = '', speicher = HOFSPEICHER }) {
  let zahlen = null, wer = '';
  for (let versuch = 0; versuch < 5; versuch++) {
    const unveraendert = hof.marke === abdruck(bestand()), jetzt = Date.now(), { stand, paket } = await hole(hof.geheim, unveraendert ? hof.stand : 0, speicher, jetzt);
    if (!paket) return { hof: { ...hof, am: jetzt }, zahlen, von: wer };
    const frei = darf();
    if (frei) { const m = mische(bestand(), paket, HOF); if (!nichts(m)) { await uebernimm(m); if (!zahlen) { zahlen = m.zahlen; wer = paket.von; } else for (const k in zahlen) zahlen[k] += m.zahlen[k]; } }
    const marke = abdruck(bestand()), dazu = mische(paket, lies(packe(bestand(), von, jetzt, HOF), Date.now()), HOF); let neu = stand;
    if (!nichts(dazu)) {
      const r = await lege(packe(anwenden(paket, dazu), von, Date.now(), HOF), hof.geheim, stand, speicher);
      if (r.status === 409) continue; // jemand war schneller, noch einmal von vorn
      neu = r.stand;
    }
    return { hof: { ...hof, ...(frei && { stand: neu, marke }), am: Date.now() }, zahlen, von: wer };
  }
  throw new HofFehler('netz');
}
