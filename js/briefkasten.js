// Schickt Wünsche und Fehlerberichte an den Briefkasten (briefkasten/ im Repo), der sie als Issue ablegt.
// Die Adresse ist kein Geheimnis, der GitHub-Schlüssel liegt nur im Briefkasten. Leer: Die App nutzt das Teilen-Menü wie vorher.
import { geraet } from './wuensche.js';

export const BRIEFKASTEN = 'https://ackerlotse-briefkasten.ackerlotse.workers.dev/';
const GROSS = 1_400_000; // Zeichen, etwas unter der Grenze des Briefkastens

/** Gleicher Eintrag mit gleichem Text ergibt denselben Schlüssel, so legt der Briefkasten nichts doppelt an. */
export function schluessel(id, text) { let h = 0x811c9dc5; for (const z of text) h = Math.imul(h ^ z.codePointAt(0), 0x01000193) >>> 0; return `${id}-${h.toString(36)}`; }
export const wunschSendung = (w, von = '') => ({ art: w.art, schluessel: schluessel(w.id, `${w.art} ${w.text.trim()}`), text: w.text.trim(), von, geraet: geraet(), version: w.version, am: w.am });

const alsText = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); };
/** Fehlerbericht mit gepackten Messdaten. Sind sie zu groß, geht nur die Notiz. */
export async function berichtSendung(b, von = '') {
  const { wartet, gesendet, ...rein } = b, roh = new Blob([JSON.stringify(rein)]); let datei, gepackt = false;
  try { datei = alsText(new Uint8Array(await new Response(roh.stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer())); gepackt = true; } catch { datei = alsText(new Uint8Array(await roh.arrayBuffer())); }
  const passt = datei.length < GROSS, notiz = (b.notiz ?? '').trim();
  return { art: 'fehlerbericht', schluessel: schluessel(b.id, notiz), text: [notiz, !passt && '(Messdaten waren zu groß zum Senden)'].filter(Boolean).join('\n'), von, geraet: geraet(), version: b.version, am: b.am, ...(passt && { datei, gepackt }) };
}
/** 'da': angekommen. 'nie': wird so nie angenommen. 'spaeter': kein Netz oder Briefkasten gerade voll, noch einmal versuchen */
export async function sende(sendung, adresse = BRIEFKASTEN) {
  try {
    const r = await fetch(adresse, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(sendung), signal: AbortSignal.timeout?.(30_000) });
    return r.ok ? 'da' : r.status === 400 || r.status === 413 ? 'nie' : 'spaeter';
  } catch { return 'spaeter'; }
}
