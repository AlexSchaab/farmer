// Gemeinsamer Hof, die Oberfläche: einschalten, einladen, annehmen, aufhören und von selbst abgleichen. Der Rechenteil steht in hofteilen.js.
import { beschreibe, mische } from './austausch.js';
import { kopiereText, teileText } from './datei.js';
import { behalte, beiAenderung, bestand, entferne, setze, uebernimm } from './db.js';
import { beende, einladung, gleicheAb, gruende, hole, istEinladung, kannTeilen, liesEinladung } from './hofteilen.js';
import { el, knopf, melde, speicher, ton } from './kern.js';
import { umgebung } from './rechte.js';
import { ADRESSE } from './teilen.js';
import { tipp } from './tipps.js';

let o = null; // { zeige, schliesse, ansicht, name(), darf(), beschaeftigt(), einfuegen }
const meiner = () => speicher.lies('hof', null), merke = (h) => speicher.setze('hof', h);
export const hofAn = () => !!meiner();
const wieViele = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
const habe = () => `${wieViele(bestand.felder.length, 'Fläche', 'Flächen')} und ${wieViele(bestand.steine.filter((s) => !s.test).length, 'Hindernis', 'Hindernisse')}`;
const GRUND = {
  netz: 'Gerade keine Verbindung. Die App versucht es von selbst wieder.', gross: 'Es sind zu viele Daten für den gemeinsamen Speicher. Schreib uns das bitte über „Was wünschst du dir?“.',
  kaputt: 'Der gemeinsame Stand lässt sich nicht lesen. Schreib uns das bitte über „Was wünschst du dir?“.', neuer: 'Ein anderes Handy hat eine neuere Version. Bitte aktualisiere die App in den Einstellungen.', weg: 'Dieser Hof wird nicht mehr geteilt. Lass dir eine neue Einladung schicken.',
};
const grund = (e) => GRUND[e?.grund] ?? 'Das hat nicht geklappt. Bitte versuch es noch einmal.';
function wann(t) { const min = Math.round((Date.now() - t) / 60_000), d = new Date(t); return min < 2 ? 'gerade eben' : min < 60 ? `vor ${min} Minuten` : `am ${d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })} um ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`; }
const lage = (h) => h.fehler && h.fehler !== 'netz' ? GRUND[h.fehler] : `Zuletzt abgeglichen ${wann(h.am)}.`;

// ---- Abgleichen ----
let laeuft = null, uhr = 0;
/** Gibt null zurück, wenn es geklappt hat, sonst den Fehler. Es läuft immer nur eine Runde. */
export function gleiche() { return laeuft ??= runde().finally(() => { laeuft = null; }); }
async function runde() {
  const h = meiner(); if (!h || o.beschaeftigt()) return null;
  const dabei = () => meiner()?.geheim === h.geheim; // inzwischen ausgestiegen?
  try {
    const r = await gleicheAb(h, { bestand: () => bestand, von: o.name(), darf: () => dabei() && o.darf(), uebernimm });
    if (!dabei()) return null;
    merke({ ...r.hof, fehler: null }); const neu = r.zahlen ? beschreibe(r.zahlen) : [];
    if (r.zahlen && o.darf()) o.ansicht(); if (neu.length) melde(`Vom gemeinsamen Hof: ${neu.join(', ')}`, 5000);
    return null;
  } catch (e) {
    if (!dabei()) return null;
    if (e.grund === 'weg') { merke(null); if (o.darf()) o.ansicht(); melde('Der Hof wird nicht mehr geteilt. Deine Flächen und Steine bleiben auf diesem Handy.', 8000); return e; }
    merke({ ...meiner(), fehler: e.grund ?? 'kaputt' }); return e;
  }
}
const bald = (ms = 3000) => { if (!hofAn()) return; clearTimeout(uhr); uhr = setTimeout(gleiche, ms); };
export function richteHofEin(teile) {
  o = teile; beiAenderung(() => bald());
  addEventListener('online', () => bald(500)); document.addEventListener('visibilitychange', () => { if (hofAn()) gleiche(); }); // beim Weglegen noch schnell senden, beim Öffnen holen
  setInterval(() => { if (!document.hidden && navigator.onLine) bald(0); }, 60_000); bald(0);
}
/** Löscht Flächen und Hindernisse. Im gemeinsamen Hof mit Vermerk, damit sie auch auf den anderen Handys verschwinden und nicht zurückkommen. */
export async function loesche(felder, steine = []) {
  if (hofAn()) { const am = Date.now(); await setze('geraeumt', ...[...felder, ...steine].flatMap((x) => [x.id, ...(x.auch ?? [])]).map((id) => ({ id, am, hof: true }))); }
  if (steine.length) await entferne('steine', ...steine.map((s) => s.id)); if (felder.length) await entferne('felder', ...felder.map((f) => f.id));
}
export const loeschHinweis = () => hofAn() && el('p', 'Ihr teilt euren Hof. Was du hier löschst, verschwindet auch auf den anderen Handys.');

// ---- Blätter ----
export const hofKarte = () => { const h = meiner(); return h && knopf([el('b', 'Gemeinsamer Hof'), el('span', `${lage(h)} Hier lädst du weitere Handys ein.`)], hofBlatt, 'wunschkarte hofkarte'); };
const zuAlt = () => o.zeige('Hof teilen', el('p', 'Das geht auf diesem Handy noch nicht. Bitte aktualisiere zuerst das Handy oder den Browser.'), [['Fertig', o.schliesse, 'haupt']]);
export function hofBlatt() {
  if (!kannTeilen()) return zuAlt();
  const h = meiner(); if (h) return dabeiBlatt(h);
  o.zeige('Hof teilen', [
    el('p', 'Alle Handys auf dem Hof sehen dieselben Flächen und Hindernisse. Trägt einer etwas ein, erscheint es von selbst auch bei den anderen.'), tipp('hof'),
    el('p.matt', `Von diesem Handy kommen ${habe()} dazu, auch die Namen deiner Landwirte und dein Vorname. Fahrten, Geräte und Notizen bleiben hier.`),
    el('p.matt', 'Dafür liegen die Daten verschlüsselt im Internet. Lesen kann sie nur, wer deine Einladung hat. Auf dem Feld geht die App weiter ohne Netz.'),
    el('h3', 'Du hast eine Einladung bekommen?'), el('p.matt', umgebung().system === 'iphone' ? 'Halte die Nachricht gedrückt und kopiere sie. Dann hier tippen.' : 'Tippe in der Nachricht einfach auf den Link. Oder kopiere sie und tippe dann hier.'), el('div.taten', knopf('Einladung einfügen', o.einfuegen)),
  ], [['Hof teilen', schalteEin, 'haupt']]);
}
async function schalteEin(e) {
  const k = e?.currentTarget; if (k) { k.disabled = true; k.textContent = 'Einen Moment …'; }
  try { merke(await gruende(bestand, o.name())); } catch (f) { if (k) { k.disabled = false; k.textContent = 'Hof teilen'; } melde(f.grund === 'netz' ? 'Dafür brauchst du kurz Internet. Bitte versuch es gleich noch einmal.' : grund(f), 6000); return; }
  behalte(); ton.gut(); bald(); o.ansicht();
  o.zeige('Jetzt einladen', [el('p', 'Dein Hof ist bereit. Schick die Einladung an alle, die mitmachen sollen, zum Beispiel über WhatsApp.'), el('p.matt', 'Wer die Einladung hat, kann alles sehen und ändern. Gib sie nur an Leute, denen du vertraust.')], [['Einladung schicken', ladeEin, 'haupt'], ['Später', o.schliesse]]);
}
async function ladeEin() {
  const von = o.name(), text = `${von ? `${von} teilt mit dir` : 'Hier kommt'} ${von ? 'den Hof' : 'ein gemeinsamer Hof'} in Ackerlotse. Zum Mitmachen antippen:\n${einladung(meiner().geheim, ADRESSE)}`;
  const r = await teileText(text, 'ackerlotse-einladung.txt', 'Einladung zu Ackerlotse');
  if (r === 'kopiert') melde('Kopiert. Füg es jetzt in deine Nachricht ein.', 4500); if (r === 'geladen') melde('Die Einladung liegt jetzt in deinen Downloads.', 4500);
}
function dabeiBlatt(h) {
  const stand = el('p', { role: 'status' }, lage(h));
  const jetzt = knopf('Jetzt abgleichen', async () => { jetzt.disabled = true; stand.textContent = 'Wird abgeglichen …'; const e = navigator.onLine ? await gleiche() : { grund: 'netz' }; jetzt.disabled = false; if (!meiner()) { o.schliesse(); return; } stand.textContent = e ? grund(e) : 'Abgeglichen. Was die anderen eingetragen haben, steht auf deiner Karte, sobald du hier zumachst.'; });
  o.zeige('Gemeinsamer Hof', [stand, el('p', `Hier sind ${habe()}.`), el('p.matt', 'Neues kommt von selbst an, solange die App offen ist und Netz hat. Ohne Netz holt sie es später nach. Während einer Fahrt ändert sich nichts.'), el('div.taten', jetzt, knopf('Nicht mehr teilen', aufhoeren, 'rot'))],
    [['Jemanden einladen', ladeEin, 'haupt'], ['Fertig', o.schliesse]], { zu: () => bald(300) });
}
function aufhoeren() {
  const weg = async (text) => { merke(null); await vergissVermerke(); o.schliesse(); o.ansicht(); melde(text, 5000); };
  o.zeige('Nicht mehr teilen?', [el('p', 'Alle Flächen und Steine bleiben auf diesem Handy, auch die von den anderen. Nur Neues kommt nicht mehr an.'), el('p.matt', '„Für alle beenden“ löscht den gemeinsamen Stand im Internet. Jedes Handy behält, was es hat.')], [
    ['Nur auf diesem Handy', () => weg('Dieses Handy macht nicht mehr mit.')],
    ['Für alle beenden', async () => { const h = meiner(); try { await beende(h.geheim); } catch { melde('Dafür brauchst du Internet. Es wird noch geteilt.', 5000); return; } await weg('Der Hof wird nicht mehr geteilt.'); }, 'rot'], ['Weiter teilen', hofBlatt, 'haupt']]);
}
const vergissVermerke = () => entferne('geraeumt', ...bestand.geraeumt.filter((g) => g.hof).map((g) => g.id)); // gelten nur im gemeinsamen Hof

// ---- Einladung annehmen ----
export { istEinladung };
/** ausLink: im Browser angetippt. Auf dem iPhone hat der andere Daten als die App auf dem Home-Bildschirm. */
export async function nimmEinladung(roh, ausLink) {
  if (!kannTeilen()) return zuAlt();
  const geheim = liesEinladung(roh); if (!geheim) { melde('Die Einladung ist nicht vollständig angekommen. Lass sie dir noch einmal schicken.', 6000); return; }
  const u = umgebung(), h = meiner(); if (ausLink && u.system === 'iphone' && !u.app && !h) return umweg(roh, geheim);
  if (h?.geheim === geheim) return hofBlatt();
  if (h) { o.zeige('Du teilst schon einen Hof', el('p', 'Das Handy kann nur bei einem Hof mitmachen. Hör zuerst beim jetzigen auf und öffne die Einladung dann noch einmal. Deine Flächen und Steine bleiben dabei erhalten.'), [['Zum jetzigen Hof', hofBlatt, 'haupt'], ['Abbrechen', o.schliesse]]); return; }
  return frageAn(geheim);
}
function umweg(roh, geheim) {
  const kopiere = async () => {
    const r = await kopiereText(roh, 'ackerlotse-einladung.txt', 'Einladung zu Ackerlotse'); if (r !== 'kopiert') return;
    ton.gut(); o.zeige('Kopiert', [el('ol', el('li', 'Öffne Ackerlotse auf deinem Home-Bildschirm.'), el('li', 'Tippe auf der Startseite auf „Hof teilen“.'), el('li', 'Tippe auf „Einladung einfügen“. Fragt das iPhone nach, tippe auf „Einsetzen“.'))], [['Fertig', o.schliesse, 'haupt']]);
  };
  o.zeige('Einladung zum gemeinsamen Hof', [el('p', 'Das iPhone öffnet Links im Browser statt in der App. Mit „Kopieren“ nimmst du die Einladung mit hinüber.'), el('p.matt', 'Du nutzt Ackerlotse nur hier im Browser? Dann mach gleich hier mit.')], [['Kopieren', kopiere, 'haupt'], ['Hier mitmachen', () => frageAn(geheim)]]);
}
/** Zeigt erst, was dazukommt. Gespeichert wird nach dem Tipp. */
async function frageAn(geheim) {
  const blatt = o.zeige('Einladung zum gemeinsamen Hof', el('p', 'Die Flächen werden geladen …'), [['Abbrechen', o.schliesse]]); let paket;
  try { ({ paket } = await hole(geheim)); } catch (e) { if (blatt.isConnected) o.zeige('Einladung zum gemeinsamen Hof', el('p', e.grund === 'netz' ? 'Dafür brauchst du kurz Internet. Schau nach deiner Verbindung und versuch es noch einmal.' : grund(e)), [['Nochmal versuchen', () => frageAn(geheim), 'haupt'], ['Abbrechen', o.schliesse]]); return; }
  if (!blatt.isConnected) return;
  const punkte = beschreibe(mische(bestand, paket, { hof: true }).zahlen), eigenes = bestand.felder.length + bestand.steine.filter((s) => !s.test).length > 0;
  const los = async () => {
    try { await uebernimm(mische(bestand, paket, { hof: true })); } catch { melde('Speichern hat nicht geklappt. Es wurde nichts geändert.', 6000); return; }
    merke({ geheim, stand: 0, marke: '', am: Date.now() }); behalte(); ton.gut(); o.schliesse(); o.ansicht(true); bald(0);
    o.zeige('Du bist dabei', [el('p', `Auf deiner Karte sind jetzt ${habe()}.`), el('p.matt', 'Was die anderen eintragen, kommt ab jetzt von selbst an. Was du einträgst, sehen auch sie.')], [['Zur Karte', () => { o.schliesse(); o.karte(); }, 'haupt'], ['Fertig', o.schliesse]]);
  };
  o.zeige(paket.von ? `Gemeinsamer Hof mit ${paket.von}` : 'Gemeinsamer Hof', [punkte.length ? [el('p', 'Das kommt auf deine Karte:'), el('ul', punkte.map((p) => el('li', p)))] : el('p', 'Hier ist schon alles drin. Ab jetzt kommt Neues von selbst an.'),
    el('p.matt', `${eigenes ? `Deine eigenen Einträge (${habe()}) sehen dann auch die anderen. ` : ''}Was ihr eintragt, ändert oder löscht, gilt auf allen Handys. Die Daten liegen verschlüsselt im Internet, lesen kann sie nur, wer die Einladung hat.`)], [['Mitmachen', los, 'haupt'], ['Abbrechen', o.schliesse]]);
}
