// Briefkasten: nimmt Wünsche und Fehlerberichte aus der App an und legt sie als Issue im Repo REPO ab.
// Der GitHub-Schlüssel (GITHUB_TOKEN) liegt nur hier, nie in der App. Ist REPO öffentlich, bleiben Vorname und Messdaten weg.
const ARTEN = { wunsch: 'Wunsch', problem: 'Problem', lob: 'Lob', fehlerbericht: 'Fehlerbericht' };
const GROSS = 1_600_000; // Zeichen je Sendung. Mehr schafft der kostenlose Tarif mit 10 ms Rechenzeit nicht sicher
const BREMSE = 30; // so viele Issues je Stunde, danach nimmt der Briefkasten nichts mehr an

const kurz = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const zeile = (v, max) => kurz(v, max).replace(/[^\p{L}\p{N} .,:/()_-]/gu, ''); // für Angaben außerhalb des Textblocks: kein Markdown, kein @
/** Fremder Text kommt nur als Codeblock ins Issue: keine Erwähnungen, Bilder oder Links */
export function block(text) { const zaun = '`'.repeat(Math.max(3, ...[...text.matchAll(/`+/g)].map((m) => m[0].length + 1))); return `${zaun}text\n${text}\n${zaun}`; }

/** Prüft die Sendung und übernimmt nur Bekanntes. null: passt nicht */
export function pruefe(d) {
  if (!d || typeof d !== 'object' || !Object.hasOwn(ARTEN, d.art) || typeof d.schluessel !== 'string' || !/^[\w-]{8,80}$/.test(d.schluessel)) return null;
  const text = kurz(d.text, 2000), datei = d.art === 'fehlerbericht' && typeof d.datei === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(d.datei) ? d.datei : null;
  if (!text && !datei) return null;
  return { art: d.art, schluessel: d.schluessel, text, datei, gepackt: d.gepackt === true, von: zeile(d.von, 24), geraet: zeile(d.geraet, 20), version: Number.isInteger(d.version) ? d.version : 0, am: Number.isFinite(d.am) && Math.abs(d.am) < 8e15 ? new Date(d.am).toISOString().slice(0, 16).replace('T', ' ') : '' };
}
const marke = (s) => `<!-- ackerlotse:${s} -->`;
export function issue(d, { privat, datei }) {
  const anfang = d.text.split('\n')[0], titel = `${ARTEN[d.art]}: ${anfang.length > 70 ? `${anfang.slice(0, 69)}…` : anfang || 'ohne Notiz'}`;
  const angaben = [privat && d.von && `Von: ${d.von}`, `Version: ${d.version}`, d.geraet && `Gerät: ${d.geraet}`, d.am && `Aufgeschrieben: ${d.am} UTC`, datei && `Messdaten: \`${datei}\``, d.datei && !datei && 'Messdaten: nicht gespeichert, weil dieses Repo öffentlich ist'].filter(Boolean);
  return { title: titel, body: [d.text && block(d.text), angaben.map((a) => `- ${a}`).join('\n'), marke(d.schluessel)].filter(Boolean).join('\n\n'), labels: [d.art] };
}

async function github(env, pfad, methode = 'GET', inhalt) {
  return fetch(`${env.GITHUB_API ?? 'https://api.github.com'}/repos/${env.REPO}${pfad}`, { method: methode, headers: { authorization: `Bearer ${env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'ackerlotse-briefkasten', 'x-github-api-version': '2022-11-28', ...(inhalt && { 'content-type': 'application/json' }) }, ...(inhalt && { body: JSON.stringify(inhalt) }) });
}
async function muss(antwort) { if (!antwort.ok) throw new Error(`GitHub ${antwort.status}`); return antwort.json(); }

async function lege(env, d) {
  const [repo, letzte] = await Promise.all([github(env, '').then(muss), github(env, '/issues?state=all&sort=created&direction=desc&per_page=30').then(muss)]);
  const schon = letzte.find((i) => i.body?.includes(marke(d.schluessel))); if (schon) return { nummer: schon.number }; // Antwort ging unterwegs verloren
  if (letzte.length >= BREMSE && Date.now() - Date.parse(letzte.at(-1).created_at) < 3_600_000) return { voll: true };
  let datei = null;
  if (d.datei && repo.private === true) {
    datei = `berichte/${d.schluessel}.txt${d.gepackt ? '.gz' : ''}`;
    const r = await github(env, `/contents/${datei}`, 'PUT', { message: 'Fehlerbericht aus der App', content: d.datei });
    if (!r.ok && !(r.status === 422 && (await github(env, `/contents/${datei}`)).ok)) throw new Error(`GitHub ${r.status}`); // 422: beim ersten Versuch schon abgelegt
  }
  return { nummer: (await muss(await github(env, '/issues', 'POST', issue(d, { privat: repo.private === true, datei })))).number };
}

export default {
  async fetch(anfrage, env) {
    const herkunft = anfrage.headers.get('origin'), erlaubt = herkunft === env.APP;
    const kopf = { vary: 'origin', ...(erlaubt && { 'access-control-allow-origin': herkunft, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST', 'access-control-max-age': '86400' }) };
    const sag = (status, inhalt) => Response.json(inhalt, { status, headers: kopf });
    if (anfrage.method === 'OPTIONS') return new Response(null, { status: 204, headers: kopf });
    if (env.TEMPO && !(await env.TEMPO.limit({ key: anfrage.headers.get('cf-connecting-ip') ?? '' })).success) return sag(429, { fehler: 'voll' });
    if (anfrage.method === 'GET') { // im Browser geöffnet: Steht alles richtig?
      const r = env.GITHUB_TOKEN ? await github(env, '').catch(() => null) : null;
      return new Response(r?.ok ? 'Der Briefkasten ist bereit.' : env.GITHUB_TOKEN ? 'Der Briefkasten läuft, kommt aber nicht an das Repo. Bitte den GitHub-Schlüssel prüfen.' : 'Der Briefkasten läuft, der GitHub-Schlüssel fehlt noch.', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    if (anfrage.method !== 'POST' || !erlaubt) return sag(403, { fehler: 'nicht erlaubt' });
    if (Number(anfrage.headers.get('content-length')) > GROSS) return sag(413, { fehler: 'zu groß' });
    const roh = await anfrage.text(); if (roh.length > GROSS) return sag(413, { fehler: 'zu groß' });
    let d; try { d = pruefe(JSON.parse(roh)); } catch { d = null; }
    if (!d) return sag(400, { fehler: 'passt nicht' });
    try { const r = await lege(env, d); return r.voll ? sag(429, { fehler: 'voll' }) : sag(200, r); } catch (e) { console.error(e.message); return sag(502, { fehler: 'GitHub nicht erreichbar' }); }
  },
};
