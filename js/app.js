// Oberfläche: Startseite, Karte, Flächen eintragen, Fahrt starten, Küchentest, Einstellungen.
import { ersteSchritte, HILFE } from './anleitung.js';
import { art, auswahl, baueKategorie, eigene, katVon, zaehle } from './arten.js';
import { artKacheln, artZeichen, farbWahl } from './artwahl.js';
import { alsLink, auspacken, beschreibe, kennungen, lies, mische, packe } from './austausch.js';
import { BRIEFKASTEN, berichtSendung, sende as sendePost, wunschSendung } from './briefkasten.js';
import { kopiereText, teileDatei, teileText, zeitName } from './datei.js';
import { behalte, beiFehler, bestand, entferne, ladeAlles, neueId, setze, sicherung, spieleEin, uebernimm } from './db.js';
import { Fahrt } from './fahrt.js';
import { GANZ, gemaehtAm, hake, letzteTage, neuerAuftrag, packeGemaeht, qmVon, tagText, tagVon, wendeStand, wendeText } from './gemaeht.js';
import { flaeche, hektar, inFlaeche, innenpunkt, kasten, vereinfacheRing, weite, zurStrecke } from './geo.js';
import { Gebiet, Karte } from './karte.js';
import { aktiveMasse, anhaengeBlatt, dran, geprueft, geraeteBlatt, geraetKacheln, geraetWahl, gespannText, maschinen, merkeGespann, richteEin, traktorWahl, uebernimmMaschinen } from './geraetblatt.js';
import { hofBlatt, hofKarte, istEinladung, loesche, loeschHinweis, nimmEinladung, richteHofEin } from './hofblatt.js';
import { jahr, sauberesProfil } from './hof.js';
import { baueLandwirt, besitzer, fahrtenFuer, flaechenVon, freieFarbe, landFarbe, landwirt, landwirte } from './landwirte.js';
import { audio, el, knopf, melde, speicher, stelle, ton, werte } from './kern.js';
import { erlaube, stand, teileMit } from './mitteilung.js';
import { umgebung } from './rechte.js';
import { hakeAb, kurzeWege, lageVon, naechste, planStand, waehle, wegAdressen } from './route.js';
import { mitteilungKnopf, rechtBlatt, richteRechteEin, standortZeile } from './rechteblatt.js';
import { NEUES, seit } from './neues.js';
import { gps } from './ortung.js';
import { baueBericht, Protokoll, teileBericht } from './protokoll.js';
import { lenkOrtung, schrittOrtung, sensorenErlaubt } from './schritte.js';
import { flaechenKarte, jahresBand, kopf, startseite } from './start.js';
import { brauchbar, sortiert, standort, zuletztAuf } from './startklar.js';
import { ADRESSE, teilen } from './teilen.js';
import { erklaerung, merker, nieKnopf, tipp as tippKasten } from './tipps.js';
import { wacheUpdates } from './update.js';
import { VERSION } from './version.js';
import { nochOffen, sendeWege, WUNSCHARTEN, wunschArt, wunschText } from './wuensche.js';

const app = document.getElementById('app'), blatt = document.getElementById('blatt');
const ZEICHEN = {
  start: '<path d="M3 11 12 4l9 7M6 9v11h12V9"/>',
  ort: '<path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="6"/>',
  luft: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  mehr: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.2"/><circle cx="8" cy="17" r="2.2"/>',
  liste: '<path d="M4 4h7v9H4zM14 4h6v5h-6zM14 12h6v8h-6zM4 16h7v4H4z"/>',
  stift: '<path d="M5 19 3 5l11-2 7 9-6 8z"/><circle cx="5" cy="19" r="1.6"/><circle cx="14" cy="3.4" r="1.6"/><circle cx="21" cy="12" r="1.6"/>',
};
ZEICHEN.hilfe = '<circle cx="12" cy="12" r="9.5"/><path d="M9.2 9.3a2.9 2.9 0 1 1 4 2.7c-.8.4-1.2.9-1.2 1.9"/><circle cx="12" cy="17" r=".6"/>';
const bild = (n) => el('span.zeichen', { html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ZEICHEN[n]}</svg>` });

/** Knopf am Kartenrand. Das Wort steht dabei, ein Zeichen allein versteht nicht jeder. */
const randKnopf = (zeichen, wort, tippe, klasse = '', attrs = {}) => knopf([bild(zeichen), el('small', wort)], tippe, `rund wort${klasse}`, attrs);
let karte, gebiet, fahrt = null, hausGps = null, folge = false, wahl = null, zeichnung = null, modus = null, updates = null, installieren = null, ort = 'start', fuer = null; // fuer: Landwirt, für den gerade Flächen eingetragen werden
const steineIn = (f) => bestand.steine.filter((s) => !s.test && inFlaeche(f, [s.x, s.y]));
const grenzen = (teile) => kasten(teile.flat());
const anzahl = (n) => n === 1 ? '1 Hindernis' : `${n} Hindernisse`;
const datum = (t) => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });

// ---- Blatt von unten ----
function schliesse() {
  // Erst die Tastatur zu, dann das Blatt weg. Sonst kann das Handy die Seite verschoben stehen lassen.
  if (blatt.contains(document.activeElement)) { document.activeElement.blur(); scrollTo(0, 0); }
  const z = blatt.zu; blatt.zu = null; blatt.replaceChildren(); blatt.className = ''; if (wahl) { wahl = null; karte?.neu(); } z?.();
}
/** knoepfe: [[Text, Aktion, Klasse]]. offen: Karte bleibt bedienbar, gehört deshalb nur auf die Karte und nie auf die Startseite. */
function zeige(titel, inhalt, knoepfe = [], { zu, offen = false } = {}) {
  if (offen && ort === 'start') return; // kam verspätet, die Karte ist schon zu
  sichereZurueck(); blatt.zu = zu ?? null; blatt.className = offen ? 'kartenblatt' : '';
  const kasten2 = el('section.kasten', { role: 'dialog', 'aria-label': titel, tabindex: '-1' }, el('header', el('h2', titel), knopf('×', schliesse, 'schliessen', { 'aria-label': 'Schließen' })), el('div.inhalt', inhalt), knoepfe.length > 0 && el('footer', knoepfe.map(([t, a, k = '']) => knopf(t, a, k))));
  blatt.replaceChildren(...(offen ? [] : [el('div.decke', { onclick: schliesse })]), kasten2); kasten2.focus({ preventScroll: true });
  return kasten2;
}

// ---- Landwirte ----
const eigenerHof = () => profil.hof || 'Mein Hof', hofName = (l) => l?.name ?? eigenerHof();
const wem = (f, hell) => { const l = besitzer(f); return l && { name: l.name, farbe: landFarbe(l, hell) }; };
const wieViele = (n) => `${n} ${n === 1 ? 'Fläche' : 'Flächen'}`;
const landZeichen = (l) => artZeichen(l ? { wert: landFarbe(l, false), buchstabe: [...l.name][0].toUpperCase() } : { wert: '#17683f', bild: 'M3 11 12 4l9 7M6 9v11h12V9' });
const landZeile = (l, tippe, attrs = {}) => { const f = flaechenVon(l?.id ?? null); return knopf([el('b.artname', landZeichen(l), hofName(l)), el('span', f.length ? `${wieViele(f.length)} · ${hektar(f.reduce((s, x) => s + qmVon(x), 0))}` : 'Noch keine Fläche')], () => tippe(l), '', attrs); };
const landListe = (tippe, gewaehlt) => el('div.liste', [null, ...landwirte()].map((l) => landZeile(l, tippe, gewaehlt === undefined ? {} : { 'aria-pressed': (l?.id ?? null) === gewaehlt })));
/** Landwirte als kleine Knöpfe. gewaehlt: Landwirt, null für den eigenen Hof, undefined für keinen. tippe(l) */
const landChips = (gewaehlt, tippe, titel) => { const box = el('div.wer', { role: 'group', 'aria-label': titel }, [null, ...landwirte()].map((l) => { const k = knopf([landZeichen(l), hofName(l)], () => { for (const x of box.children) x.setAttribute('aria-pressed', x === k); tippe(l); }, '', { 'aria-pressed': gewaehlt !== undefined && (l?.id ?? null) === (gewaehlt?.id ?? null) }); return k; })); return box; };
/** Eigener Hof oder ein Landwirt. tippe(l), l ist null für den eigenen Hof. gewaehlt: Kennung, null oder weglassen */
function landWahl(titel, tippe, gewaehlt) { zeige(titel, landListe(tippe, gewaehlt), [['Neuen Landwirt anlegen', () => landAnlegen(null, tippe)]]); }
/** Anlegen oder ändern. danach(l) nach dem Speichern */
function landAnlegen(l, danach) {
  const name = el('input', { type: 'text', value: l?.name ?? '', maxlength: '32', placeholder: 'Zum Beispiel Karl Müller', 'aria-label': 'Name des Landwirts', enterkeyhint: 'done', autocomplete: 'off' }), farbe = farbWahl(l?.farbe ?? freieFarbe());
  const notiz = el('textarea', { rows: '2', maxlength: '600', placeholder: 'Telefon, Absprachen, Zufahrt', 'aria-label': 'Notiz' }); notiz.value = l?.notiz ?? '';
  const fertig = async () => { let neu; try { neu = baueLandwirt({ name: name.value, farbe: farbe.wert, notiz: notiz.value }, l); } catch (e) { melde(e.message); name.focus(); return; } await setze('landwirte', neu); behalte(); ton.gut(); schliesse(); if (ort === 'start') start(); danach(neu); };
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter') fertig(); });
  zeige(l ? 'Landwirt ändern' : 'Neuer Landwirt', [name, el('h3', 'Farbe seiner Flächen auf der Karte'), farbe, el('h3', 'Notiz'), notiz, el('p.matt', 'Die Notiz bleibt auf diesem Gerät, auch wenn du Steine teilst.')], [['Speichern', fertig, 'haupt'], ...(l ? [['Löschen', () => landLoeschen(l), 'rot']] : [])]);
  if (!l) name.focus({ preventScroll: true });
}
function landLoeschen(l) {
  const felder = flaechenVon(l.id), steine = bestand.steine.filter((s) => felder.some((f) => inFlaeche(f, [s.x, s.y])));
  const weg = async (mit) => {
    if (mit) await loesche(felder, steine); else await setze('felder', ...felder.map((f) => ({ ...f, landwirt: null, geaendert: Date.now() })));
    await setze('landwirte', { ...l, notiz: '', weg: true, geaendert: Date.now() }); if (fuer?.id === l.id) fuer = null; schliesse(); ansicht(); melde('Gelöscht');
  };
  zeige(`„${l.name}“ löschen?`, [el('p', felder.length ? `${wieViele(felder.length)} mit ${anzahl(steine.length)} ${felder.length === 1 ? 'gehört' : 'gehören'} dazu.` : 'Es sind keine Flächen zugeordnet.'), loeschHinweis()], [...(felder.length ? [[`Flächen zu „${eigenerHof()}“ übernehmen`, () => weg(false)], ['Flächen und Hindernisse mitlöschen', () => weg(true), 'rot']] : [['Löschen', () => weg(false), 'rot']]), ['Behalten', () => landBlatt(l)]]);
}
/** Überblick über einen Landwirt, null für den eigenen Hof */
function landBlatt(l) {
  const id = l?.id ?? null, felder = flaechenVon(id).sort((a, b) => (b.zuletzt ?? b.am) - (a.zuletzt ?? a.am)), n = felder.reduce((s, f) => s + steineIn(f).length, 0);
  const alle = fahrtenFuer(id).sort((a, b) => b.start - a.start), j = new Date().getFullYear(), diesJahr = jahr(alle, j), wert = (z, t) => el('span', el('b', z), t);
  zeige(hofName(l), [
    el('div.kacheln', wert(String(felder.length), felder.length === 1 ? 'Fläche' : 'Flächen'), wert(hektar(felder.reduce((s, f) => s + qmVon(f), 0)), 'zusammen'), wert(String(n), n === 1 ? 'Hindernis' : 'Hindernisse')),
    l?.notiz && el('p.notiz', l.notiz),
    el('div.taten', knopf('Fläche eintragen', () => { schliesse(); oeffneKarte(l); }), l ? knopf('Name, Farbe und Notiz', () => landAnlegen(l, landBlatt)) : knopf('Name und Hof ändern', profilBlatt)),
    felder.length > 0 && [el('h3', 'Flächen'), el('div.liste', felder.map((f) => feldZeile(f, () => { oeffneKarte(); karte.zeige(grenzen(f.teile), undefined, 3); feldBlatt(f); })))],
    alle.length > 0 && [el('h3', 'Gefahren'), diesJahr.fahrten > 0 && el('p', `${j}: ${diesJahr.fahrten} ${diesJahr.fahrten === 1 ? 'Fahrt' : 'Fahrten'}, ${hektar(diesJahr.qm)} bearbeitet (grob), ${Math.max(1, Math.round(diesJahr.ms / 60_000))} min`),
      el('ul', alle.slice(0, 5).map((f) => el('li', `${datum(f.start)}: ${bestand.felder.find((x) => x.id === f.feld)?.name ?? 'ohne Fläche'}, ${hektar(f.meter * f.breite)}${f.geraet ? `, ${f.geraet}` : ''}`)))],
  ], [[l ? `Für ${l.name} losfahren` : 'Losfahren', () => losfahren({ landwirt: l }), 'haupt']]);
}
function landwirteBlatt() { zeige('Landwirte', [landListe(landBlatt), !landwirte().length && el('p.matt', 'Leg Kollegen an, für die du fährst. Ihre Flächen und Hindernisse stehen dann unter ihrem Namen.')], [['Neuen Landwirt anlegen', () => landAnlegen(null, landBlatt), 'haupt']]); }
const landTeil = () => landwirte().length ? el('section', el('h2', 'Landwirte'), landListe(landBlatt), knopf('Neuen Landwirt anlegen', () => landAnlegen(null, landBlatt), 'neuer')) : knopf([el('b', 'Du fährst auch für andere?'), el('span', 'Leg Landwirte an und ordne ihnen ihre Flächen zu.')], () => landAnlegen(null, landBlatt), 'wunschkarte');

richteEin({ zeige, schliesse, beiWechsel: (nurWahl) => { if (fahrt || !karte) return; if (nurWahl && ort === 'start') frischeStartkarte(); else ansicht(); } });

richteRechteEin({ zeige, schliesse });

// ---- An die Hand nehmen: erste Schritte und „Wie geht das?“ ----
/** Zeigt nach und nach, was als Nächstes zu tun ist. Verschwindet, wenn alles erledigt ist. */
function schritteKarte() {
  const weg = speicher.lies('schritteWeg', []), { alle, dran } = ersteSchritte({ name: profil.name, flaechen: bestand.felder.length, gemessen: geprueft(), geuebt: speicher.lies('geuebt', false), fahrten: bestand.fahrten.length }, weg);
  const stand = dran && merker.zeige('ersteSchritte'); if (!stand) return null;
  const tue = { name: profilBlatt, flaeche: () => oeffneKarte(), ueben: kuechenWahl, geraet: geraeteBlatt, fahrt: () => losfahren() }[dran.id];
  return el('section.schritte', { 'aria-label': 'Erste Schritte' }, el('h2', 'Deine ersten Schritte'),
    el('ol', alle.map((s, i) => el(`li${s === dran ? '.dran' : s.erledigt ? '.fertig' : ''}`, s === dran ? { 'aria-current': 'step' } : {}, el('i', { 'aria-hidden': 'true' }, s.erledigt ? '✓' : String(i + 1)), el('div', el('b', s.name), s === dran && [el('p', s.text), knopf(s.knopf, tue, 'haupt'), s.kann && knopf('Später, weiter zum nächsten', () => { speicher.setze('schritteWeg', [...weg, s.id]); start(); }, 'tippknopf')])))),
    nieKnopf('ersteSchritte', stand, start));
}
function willkommen() {
  zeige('Willkommen beim Ackerlotsen', [el('p', 'Die App merkt sich, wo auf deinen Feldern Steine liegen, und warnt dich beim nächsten Mal, bevor du sie triffst.'),
    el('ol', el('li', 'Du tippst einmal auf dein Feld.'), el('li', 'Beim Mähen tippst du auf STEIN, wenn du einen triffst.'), el('li', 'Beim nächsten Mal warnt dich die App rechtzeitig.')),
    el('p', 'Du kannst nichts kaputt machen. Auf der Startseite steht immer, was als Nächstes kommt, und unter „Wie geht das?“ findest du Hilfe.'), el('p.matt', 'Kein Konto, kein Passwort. Alles bleibt auf deinem Handy, bis du selbst etwas teilst.')], [['Los geht’s', () => { schliesse(); start(); }, 'haupt']]);
}
const hilfeKarte = () => knopf([el('b', 'Wie geht das?'), el('span', 'Kurze Anleitungen zu allem, was die App kann')], hilfeBlatt, 'wunschkarte');
/** auf: Kennung der Frage, die gleich aufgeklappt ist */
function hilfeBlatt(auf) {
  const ziele = { karte: () => { schliesse(); if (ort !== 'karte') oeffneKarte(); }, fahren: () => { schliesse(); losfahren(); }, geraete: geraeteBlatt, landwirte: landwirteBlatt, teilen: austauschBlatt, hof: hofBlatt, gemaeht: () => gemaehtBlatt(), route: () => planBlatt(), einstellungen };
  zeige('Wie geht das?', el('div.fragen', HILFE.map((h) => el('details', { name: 'hilfe', open: h.id && h.id === auf }, el('summary', h.frage), el('ol', h.schritte.map((s) => el('li', s))), h.ziel && knopf(h.knopf, ziele[h.ziel], 'tippknopf')))), [['Fertig', schliesse, 'haupt'], ['Frage stellen', () => wunschBlatt()]]);
}

// ---- Startseite ----
const echteSteine = () => bestand.steine.filter((s) => !s.test);
let profil = sauberesProfil(speicher.lies('profil', {}));
const hofKopf = () => kopf(profil, { beiProfil: profilBlatt, beiEinstellungen: einstellungen, zeichen: bild('mehr') });
/** Erstes Modul der Startseite. Weitere Module kommen als gleiche Beschreibung in die Liste in start(). */
function ackerlotse() {
  const felder = [...bestand.felder].sort((a, b) => (b.zuletzt ?? b.am) - (a.zuletzt ?? a.am)), steine = echteSteine(), j = new Date().getFullYear(), oben = [weiterPlatz(), ...wendeKarten(), schritteKarte()].filter(Boolean);
  return {
    name: 'Ackerlotse', satz: felder.length ? 'Deine Steinkarte' : 'Tippe auf der Karte auf dein erstes Feld', quelle: '© OpenStreetMap-Mitwirkende', vorab: oben.length ? oben : null,
    vorschau: (c) => karte.vorschau(c, felder.length ? alles() : [1000, -1600, 4000, 1400], felder, steine, felder.length ? 1.2 : 6),
    zahlen: felder.length ? [[String(felder.length), felder.length === 1 ? 'Fläche' : 'Flächen'], [hektar(felder.reduce((s, f) => s + qmVon(f), 0)), 'zusammen'], [String(steine.length), steine.length === 1 ? 'Hindernis' : 'Hindernisse']] : [],
    oeffne: () => oeffneKarte(), start: felder.length || bestand.fahrten.length ? startKarte() : null, haupt: ['Losfahren', () => losfahren()], taten: [['Karte öffnen', () => oeffneKarte()], ['Küchentest', kuechenWahl], ...(felder.length ? [['Was steht an?', () => planBlatt()], ['Gemähte Flächen', () => gemaehtBlatt()]] : []), ['Hof teilen', hofBlatt], ['Steine teilen', austauschBlatt], ...(iphoneApp() ? [['Steine einfügen', fuegeEin]] : []), ['Traktor und Geräte', geraeteBlatt]],
    mehr: [hofKarte(), planEinladung(), gemaehtKarte(), hilfeKarte(), landTeil(), felder.length > 0 && el('section', el('h2', landwirte().length ? 'Alle Flächen' : 'Deine Flächen'), el('div.flaechen', felder.map((f) => flaechenKarte(f, steine, () => { oeffneKarte(); karte.zeige(grenzen(f.teile), undefined, 3); feldBlatt(f); }, wem(f, karte.dunkel))))), jahresBand(jahr(bestand.fahrten, j), j)],
  };
}
function start() {
  if (ort !== 'start') { schliesse(); wahl = null; clearTimeout(gpsWeg); gpsWeg = null; document.getElementById('hinweis').className = ''; } // von der Karte bleibt nichts liegen
  fahrt = null; zeichnung = null; modus = null; fuer = null; ort = 'start'; folge = false; if (standortFrei) hausOrtung(); else hausStopp(); karte.male = null; document.body.classList.add('daheim');
  const oben = app.querySelector('.start')?.scrollTop ?? 0, k = hofKopf(), seite = startseite(k, [ackerlotse()], [wunschKarte(), knopf(`Version ${VERSION} · Was ist neu?`, () => neuesBlatt(), 'versionszeile')]);
  app.replaceChildren(seite); seite.scrollTop = oben; himmel(k.himmel); zeigeGewaehltes();
}
const himmel = (farbe) => { document.querySelector('meta[name=theme-color]').content = farbe; };
function lichtWechsel() { const alt = app.querySelector('.hof'); if (!alt || document.hidden) return; const k = hofKopf(); if (alt.dataset.licht === k.dataset.licht) alt.querySelector('.gruss').replaceWith(k.querySelector('.gruss')); else { alt.replaceWith(k); himmel(k.himmel); } }
setInterval(lichtWechsel, 60_000); document.addEventListener('visibilitychange', lichtWechsel);
function oeffneKarte(l = null) { fuer = l; haus(); if (standortFrei) hausOrtung(); }
const ansicht = () => ort === 'start' ? start() : haus();
function profilBlatt() {
  const feld = (k, text, platz, max) => el('label.eingabe', text, el('input', { type: 'text', id: `profil-${k}`, value: profil[k], placeholder: platz, maxlength: max, autocomplete: 'off', enterkeyhint: 'done' }));
  const felder = [feld('name', 'Wie heißt du?', 'Vorname', 24), feld('hof', 'Wie heißt dein Hof?', 'Mein Hof', 32), feld('pferd', 'Wie heißt dein Pferd?', 'Name', 24)];
  const fertig = () => { profil = sauberesProfil({ ...profil, ...Object.fromEntries(['name', 'hof', 'pferd'].map((k, i) => [k, felder[i].querySelector('input').value])) }); speicher.setze('profil', profil); ton.gut(); schliesse(); ansicht(); };
  for (const f of felder) f.addEventListener('keydown', (e) => { if (e.key === 'Enter') fertig(); });
  zeige('Dein Hof, dein Pferd', [...felder, el('p.matt', 'Das bleibt auf diesem Gerät.')], [['Speichern', fertig, 'haupt']]);
}

// ---- Karte des Ackerlotsen ----
function haus() {
  zurKarte();
  fahrt = null; zeichnung = null; modus = null;
  const leer = !bestand.felder.length, hinweis = fuer ? null : tippKasten(leer ? 'karteLeer' : 'karte', { verstanden: true, danach: haus });
  app.replaceChildren(el('div.haus',
    el('div.kopfleiste', knopf(bild('start'), start, 'rund', { 'aria-label': 'Zur Startseite' }), el('div.marke', el('b', fuer ? `Für ${fuer.name}` : 'Ackerlotse'), el('span', fuer ? 'Tippe auf der Karte auf die Fläche' : leer ? 'Tippe auf der Karte auf dein Feld' : `${bestand.felder.length} ${bestand.felder.length === 1 ? 'Fläche' : 'Flächen'}, ${anzahl(echteSteine().length)}`))),
    el('div.leiste', randKnopf('ort', 'Wo bin ich', findeMich), randKnopf('luft', 'Luftbild', schalteLuft, werte.luftbild ? ' an' : '', { 'aria-pressed': werte.luftbild }), randKnopf('hilfe', 'Hilfe', hilfeBlatt), randKnopf('mehr', 'Mehr', einstellungen, '', { 'aria-label': 'Mehr, Einstellungen' })),
    el('div.fuss', hinweis, el('div.reihe', !leer && knopf([bild('liste'), 'Flächen'], liste, 'glas'), knopf([bild('stift'), 'Selbst einzeichnen'], () => zeichneNeu(), 'glas')), !leer && knopf([el('span', el('b', gespannText()), el('small', geprueft() ? 'Ist gerade dran' : 'Maße bitte prüfen')), el('span', 'Wechseln')], () => geraetWahl(), 'glas geraetknopf'), knopf('Losfahren', () => losfahren(), leer ? 'glas' : 'haupt gross'), !leer && !hinweis && knopf('Küchentest', kuechenWahl, 'leise'))));
  karte.gesperrt = false; karte.luftbild = werte.luftbild; karte.male = maleHaus; karte.neu();
}
function maleHaus() {
  karte.grund(); karte.meine(bestand.felder, wahl?.feld);
  if (wahl?.ringe) karte.auswahl(wahl.ringe);
  if (zeichnung) maleZeichnung(); else karte.steine(bestand.steine.filter((s) => !s.test));
  const l = hausGps?.lage(); if (l) karte.ich([l.x, l.y], l.kurs, l.genau);
  karte.ortsnamen();
}
const alles = () => bestand.felder.length ? grenzen(bestand.felder.flatMap((f) => f.teile)) : gebiet?.rahmen ?? [-1000, -1000, 1000, 1000];

function gpsMeldung(art) {
  if (art === 'da') standortFrei = true;
  if (ort === 'start' && !fahrt) { clearTimeout(gpsWeg); gpsWeg = null; return; } // die Startseite kommt auch ohne Ort aus
  if (art === 'verboten') { clearTimeout(gpsWeg); gpsWeg = null; standortBlatt(); }
  if (art === 'weg') gpsWeg ??= setTimeout(() => melde('Gerade kein GPS-Signal.'), 5000); // kurze Aussetzer nicht melden
  else { clearTimeout(gpsWeg); gpsWeg = null; }
}
/** Während der Fahrt oder auf der Karte: Sobald der Standort erlaubt ist, läuft die Ortung ohne neuen Tipp weiter. */
const standortBlatt = () => rechtBlatt('standort', { danach: () => (fahrt?.quelle ?? hausGps)?.neu?.() });
let gpsWeg = null, standortFrei = false;
function hausOrtung() { if (!hausGps) hausGps = gps(gpsMeldung); }
function hausStopp() { hausGps?.stopp(); hausGps = null; folge = false; clearTimeout(gpsWeg); gpsWeg = null; }
function findeMich() {
  if (hausGps?.verboten) hausGps.neu(); else hausOrtung();
  folge = true; const l = hausGps.lage();
  if (l) springe(l); else melde('Suche deinen Standort …');
}
function springe(l) {
  folge = false;
  if (gebiet && !gebiet.drinnen([l.x, l.y])) { melde('Du bist außerhalb des Startgebiets im Westerwald. Hier gibt es noch keine Karte.', 5000); if (!karte.luftbild) return; }
  karte.mitte = [l.x, l.y]; karte.s = Math.max(karte.s, 1.2); karte.neu();
}
setInterval(() => { if (ort === 'start' && !fahrt && hausGps && !document.hidden) zeigeWo(); if (fahrt || ort === 'start' || !hausGps || document.hidden) return; const l = hausGps.lage(); if (!l) return; if (folge) springe(l); karte.neu(); }, 500);
function schalteLuft() { stelle('luftbild', !werte.luftbild); if (werte.luftbild && !navigator.onLine) melde('Das Luftbild braucht Internet.'); haus(); }

// ---- Tippen auf die Karte ----
function tipp(p, nah) {
  if (fahrt) return;
  if (zeichnung) return tippZeichnung(p, nah);
  if (modus?.art === 'stein') { const s = { id: neueId(), x: p[0], y: p[1], kat: modus.kat, r: art(modus.kat).r, n: 1, am: Date.now(), zuletzt: Date.now(), hand: true }; setze('steine', s); ton.stein(); karte.neu(); modus.liste.push(s.id); return; }
  if (modus?.art === 'teil') return tippTeil(p);
  if (karte.s > .09) {
    const stein = bestand.steine.filter((s) => !s.test).map((s) => [weite([s.x, s.y], p), s]).sort((a, b) => a[0] - b[0])[0];
    if (stein && stein[0] < nah) return steinBlatt(stein[1]);
  }
  const f = bestand.felder.find((x) => inFlaeche(x, p)); if (f) return feldBlatt(f);
  const v = gebiet?.feldBei(p); if (v && karte.s > .035) { if (karte.s < .2) karte.zeige(v.kasten, undefined, 2); return vorschlagBlatt(v); }
  if (blatt.firstChild) schliesse();
}
const ART = ['Feld', 'Wiese', 'Acker', 'Obstwiese'];
function nameFuer(ring) { const ort = gebiet?.naherOrt(innenpunkt(ring)) ?? 'Fläche'; let n = 1; while (bestand.felder.some((f) => f.name === `${ort} ${n}`)) n++; return `${ort} ${n}`; }
function vorschlagBlatt(v) {
  const ort = gebiet.naherOrt(innenpunkt(v.ring));
  zeige(`${ART[v.art]}${ort ? ` bei ${ort}` : ''}`, [el('p.gross', hektar(flaeche(v.ring))), el('p.matt', 'Die Grenze kommt aus Satellitenbildern und OpenStreetMap. Du kannst sie nach dem Eintragen anpassen.')], [[fuer ? `Für ${fuer.name} eintragen` : 'Als Fläche eintragen', () => benenne([v.ring]), 'haupt']], { offen: true });
  wahl = { ringe: [v.ring] }; karte.neu();
}
/** Fragt nach dem Namen und speichert. danach(feld) statt des Feldblatts. */
function benenne(teile, { feld = null, danach } = {}) {
  const eingabe = el('input', { type: 'text', value: feld?.name ?? nameFuer(teile[0]), maxlength: '40', 'aria-label': 'Name der Fläche', enterkeyhint: 'done', autocomplete: 'off' });
  let wer = fuer; const werWahl = !feld && landwirte().length > 0 && landChips(wer, (l) => { wer = l; }, 'Wem gehört die Fläche?');
  const fertig = async () => {
    const f = { landwirt: wer?.id ?? null, ...feld, id: feld?.id ?? neueId(), name: eingabe.value.trim() || nameFuer(teile[0]), teile, am: feld?.am ?? Date.now(), ...(feld && { geaendert: Date.now() }) }; delete f.punkt;
    await setze('felder', f); behalte(); ton.gut(); schliesse(); melde(feld ? 'Gespeichert' : `„${f.name}“ ist ${wer ? `für ${wer.name} ` : ''}eingetragen`);
    if (danach) danach(f); else { haus(); feldBlatt(f); }
  };
  eingabe.addEventListener('keydown', (e) => { if (e.key === 'Enter') fertig(); });
  zeige('Wie heißt die Fläche?', [eingabe, el('p.matt', hektar(teile.reduce((s, t) => s + flaeche(t), 0))), werWahl && [el('h3', 'Gehört zu'), werWahl]], [['Speichern', fertig, 'haupt']]);
  wahl = { ringe: teile }; if (!fahrt) karte.neu(); eingabe.select();
}
function feldBlatt(f) {
  const steine = steineIn(f), einzeln = steine.filter((s) => s.art !== 'strecke'), n = einzeln.length, strecken = new Set(steine.map((s) => s.gruppe).filter(Boolean)).size;
  if (karte.s < .15) karte.zeige(grenzen(f.teile), undefined, 3);
  zeige(f.name, [
    el('div.kacheln', el('span', el('b', hektar(qmVon(f))), 'Größe'), el('span', el('b', String(n)), n === 1 ? 'Hindernis' : 'Hindernisse'), el('span', el('b', String(strecken)), strecken === 1 ? 'Strecke' : 'Strecken')),
    besitzer(f) && el('p', `Gehört zu ${besitzer(f).name}`),
    n > 0 && el('p', zaehle(einzeln)),
    tippKasten('flaeche'),
    el('p.matt', f.zuletzt ? `Zuletzt befahren am ${datum(f.zuletzt)}` : 'Noch nicht befahren'),
    el('div.taten', knopf('Weg dorthin', () => wegBlatt(f)), knopf('Hindernisse von Hand setzen', () => steineSetzen(f)), knopf('Grenze anpassen', () => zeichneNeu(f)), knopf('Teilfläche dazunehmen', () => teilDazu(f)), knopf('Umbenennen', () => benenne(f.teile, { feld: f })), knopf(besitzer(f) ? 'Landwirt ändern' : 'Landwirt zuordnen', () => landWahl('Wem gehört die Fläche?', (l) => ordneZu(f, l), besitzer(f)?.id ?? null)), knopf('Löschen', () => loescheFeld(f), 'rot')),
  ], [['Hier losfahren', () => losfahren({ feld: f }), 'haupt'], ['Küchentest', () => kuechenBlatt(f)]], { offen: true });
  wahl = { feld: f }; karte.neu();
}
async function ordneZu(f, l) { const neu = { ...f, landwirt: l?.id ?? null, geaendert: Date.now() }; await setze('felder', neu); ton.gut(); schliesse(); feldBlatt(neu); melde(`„${f.name}“ gehört jetzt zu ${hofName(l)}`); }
function loescheFeld(f) {
  const steine = bestand.steine.filter((s) => inFlaeche(f, [s.x, s.y]));
  const weg = async (mit) => { await loesche([f], mit ? steine : []); schliesse(); haus(); melde('Gelöscht'); };
  zeige(`„${f.name}“ löschen?`, [el('p', steine.length ? `Auf der Fläche sind ${anzahl(steine.length)} gemerkt.` : 'Das lässt sich nicht rückgängig machen.'), loeschHinweis()], [...(steine.length ? [['Nur die Fläche löschen', () => weg(false), 'rot'], ['Fläche und Hindernisse löschen', () => weg(true), 'rot']] : [['Löschen', () => weg(false), 'rot']]), ['Behalten', () => feldBlatt(f)]]);
}
function steinBlatt(s) {
  const gruppe = s.gruppe ? bestand.steine.filter((x) => x.gruppe === s.gruppe) : [s];
  const a = art(katVon(s)), stein = a.id === 'stein';
  zeige(s.gruppe ? stein ? 'Steinige Strecke' : `Strecke: ${a.name}` : a.name, [el('p', s.gruppe ? `Gemerkt am ${datum(s.am)}, etwa ${gruppe.length * 3} m lang.` : `Gemerkt am ${datum(s.am)}${s.n > 1 ? `, schon ${s.n}× ${stein ? 'getroffen' : 'gemerkt'}` : ''}${s.hand ? ', von Hand gesetzt' : s.genau ? `, GPS ±${Math.round(s.genau)} m` : ''}.`), el('div.taten', knopf('Ist etwas anderes', () => artBlatt('Was ist es?', a.id, (id) => aendereArt(gruppe, id))))],
    [[stein ? 'Geräumt, weg damit' : 'Nicht mehr da', async () => { const am = Date.now(); await setze('geraeumt', ...gruppe.flatMap(kennungen).map((id) => ({ id, am }))); await entferne('steine', ...gruppe.map((x) => x.id)); schliesse(); haus(); melde('Entfernt'); }, 'haupt'], [stein ? 'Bleibt liegen' : 'Bleibt', schliesse]], { offen: true });
  wahl = { stein: s };
}
/** Neue Kategorie für einen Punkt oder eine ganze Strecke. Zählt als neuester Stand, damit sie beim Teilen gewinnt. */
async function aendereArt(gruppe, kat) {
  const zuletzt = Date.now(); await setze('steine', ...gruppe.map((s) => ({ ...s, kat, zuletzt, ...(s.art !== 'strecke' && { r: art(kat).r }) })));
  schliesse(); karte.neu(); steinBlatt(bestand.steine.find((s) => s.id === gruppe[0].id)); melde(`Jetzt: ${art(kat).name}`);
}

// ---- Kategorien ----
function artBlatt(titel, gewaehlt, tippe) {
  zeige(titel, artKacheln(auswahl(), tippe, gewaehlt), [['Eigene Kategorie anlegen', () => kategorieBlatt(null, (k) => tippe(k.id))]]);
}
/** Anlegen oder ändern. danach(k) nach dem Speichern */
function kategorieBlatt(k, danach) {
  const eingabe = el('input', { type: 'text', value: k?.name ?? '', maxlength: '24', placeholder: 'Zum Beispiel Viehtränke', 'aria-label': 'Name der Kategorie', enterkeyhint: 'done', autocomplete: 'off' }), farbe = farbWahl(k?.farbe ?? 'blau');
  const fertig = async () => { let neu; try { neu = baueKategorie(eingabe.value, farbe.wert, k); } catch (e) { melde(e.message); eingabe.focus(); return; } await setze('kategorien', neu); behalte(); ton.gut(); schliesse(); danach(neu); };
  eingabe.addEventListener('keydown', (e) => { if (e.key === 'Enter') fertig(); });
  const weg = async () => { await setze('kategorien', { ...k, weg: true, geaendert: Date.now() }); schliesse(); melde('Gelöscht'); kategorienBlatt(); };
  const n = k ? bestand.steine.filter((s) => s.kat === k.id).length : 0;
  zeige(k ? 'Kategorie ändern' : 'Eigene Kategorie', [eingabe, el('h3', 'Farbe auf der Karte'), farbe, el('p.matt', k && n ? `${anzahl(n)} mit dieser Kategorie. Löschst du sie, bleiben sie auf der Karte und warnen weiter, die Kategorie steht nur nicht mehr zur Auswahl.` : 'Auf der Karte steht der Anfangsbuchstabe. Die Warnung sagt den Namen an.')], [['Speichern', fertig, 'haupt'], ...(k ? [['Löschen', weg, 'rot']] : [])]);
  eingabe.focus({ preventScroll: true });
}
function kategorienBlatt() {
  const meine = eigene();
  zeige('Eigene Kategorien', meine.length ? el('div.liste', meine.map((k) => knopf([el('b.artname', artZeichen(art(k.id)), k.name), el('span', 'Ändern')], () => kategorieBlatt(k, kategorienBlatt)))) : el('p', 'Lege an, was in der Vorauswahl fehlt, zum Beispiel eine Viehtränke. Beim Fahren findest du es unter „Etwas anderes“ ganz oben.'), [['Neue Kategorie', () => kategorieBlatt(null, kategorienBlatt), 'haupt'], ['Fertig', schliesse]]);
}
const feldZeile = (f, tippe) => knopf([el('b', f.name), el('span', `${hektar(qmVon(f))} · ${anzahl(steineIn(f).length)}`)], tippe);
function liste() {
  const f = [...bestand.felder].sort((a, b) => (b.zuletzt ?? b.am) - (a.zuletzt ?? a.am));
  const zeilen = (x) => el('div.liste', x.map((y) => feldZeile(y, () => { karte.zeige(grenzen(y.teile), undefined, 3); feldBlatt(y); }))), gruppen = [null, ...landwirte()].map((l) => [l, f.filter((x) => (besitzer(x)?.id ?? null) === (l?.id ?? null))]).filter(([, x]) => x.length);
  zeige(landwirte().length ? 'Alle Flächen' : 'Meine Flächen', f.length ? [el('p.matt', `Zusammen ${hektar(f.reduce((s, x) => s + qmVon(x), 0))}`), landwirte().length ? gruppen.map(([l, x]) => [el('h3', hofName(l)), zeilen(x)]) : zeilen(f)]
    : [el('p', 'Noch keine Fläche eingetragen.'), el('p.matt', 'Tippe auf der Karte auf dein Feld. Die Grenzen sind für das Gebiet zwischen Stockum-Püschen, Elbingen, Mähren und Roßbach schon da.')], [['Zur Karte', schliesse, 'haupt']]);
}

// ---- Werkzeuge auf der Karte ----
/** hinweis: Kennung aus TIPPS */
function werkzeug(text, hinweis, ...knoepfe) { schliesse(); app.replaceChildren(el('div.haus', el('div.marke.lang', text), el('div.leiste', randKnopf('luft', 'Luftbild', () => { stelle('luftbild', !werte.luftbild); karte.luftbild = werte.luftbild; karte.neu(); })), el('div.fuss', hinweis && tippKasten(hinweis, { verstanden: true }), el('div.reihe', knoepfe)))); karte.neu(); }
function steineSetzen(f) { modus = { art: 'stein', kat: 'stein', liste: [] }; karte.zeige(grenzen(f.teile), [90, 30, 130, 30], 6); setzLeiste(f); }
function setzLeiste(f) {
  const a = art(modus.kat);
  werkzeug('Wähle, was du setzt, und tippe auf die Stelle.', 'setzen', knopf([artZeichen(a), a.kurz ?? a.name], () => artBlatt('Was willst du setzen?', modus.kat, (id) => { modus.kat = id; setzLeiste(f); }), 'glas breit', { 'aria-label': `${a.name}, andere Kategorie wählen` }), knopf('Letzten zurück', async () => { const id = modus.liste.pop(); if (id) { await entferne('steine', id); karte.neu(); } }, 'glas'), knopf('Fertig', () => { haus(); feldBlatt(f); }, 'haupt'));
}
function teilDazu(f) { modus = { art: 'teil', feld: f }; werkzeug('Tippe auf die Nachbarfläche, die dazugehört.', null, knopf('Fertig', () => { const x = modus.feld; haus(); feldBlatt(x); }, 'haupt')); wahl = { feld: f }; karte.neu(); }
async function tippTeil(p) {
  const v = gebiet?.feldBei(p); if (!v || bestand.felder.some((f) => inFlaeche(f, p))) { melde('Hier ist kein freies Feld erkannt.'); return; }
  const f = { ...modus.feld, teile: [...modus.feld.teile, v.ring], geaendert: Date.now() }; delete f.punkt; await setze('felder', f); modus.feld = f; wahl = { feld: f }; ton.gut(); karte.neu(); melde(`Dazugenommen, jetzt ${hektar(qmVon(f))}`);
}
/** Neue Fläche einzeichnen oder eine bestehende anpassen */
function zeichneNeu(f = null) {
  modus = null; zeichnung = { feld: f, teile: f ? f.teile.map((t) => vereinfacheRing(t, .8).map((p) => [...p])) : [[]], zug: null };
  if (f) karte.zeige(grenzen(f.teile), [90, 40, 130, 40], 6);
  const fertig = () => {
    const t = zeichnung.teile.filter((r) => r.length > 2 && flaeche(r) > 50); if (!t.length) { melde('Setze mindestens drei Ecken.'); return; }
    const alt = zeichnung.feld; zeichnung = null;
    if (alt) { const neu = { ...alt, teile: t, geaendert: Date.now() }; delete neu.punkt; setze('felder', neu); haus(); feldBlatt(neu); melde('Grenze gespeichert'); } else { haus(); benenne(t); }
  };
  werkzeug(f ? 'Ecken ziehen. Kleine Punkte ziehen macht neue Ecken, eine Ecke antippen löscht sie.' : 'Tippe die Ecken deiner Fläche der Reihe nach an.', 'zeichnen', !f && knopf('Letzte Ecke zurück', () => { zeichnung.teile[0].pop(); karte.neu(); }, 'glas'), knopf('Abbrechen', () => { haus(); if (f) feldBlatt(f); }, 'glas'), knopf('Fertig', fertig, 'haupt'));
  if (!f && karte.s < .3) melde('Zoome zuerst nah an dein Feld heran.');
}
const mitten = (r) => r.length < 3 ? [] : r.map((p, i) => { const q = r[(i + 1) % r.length]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; });
function maleZeichnung() {
  for (const r of zeichnung.teile) { if (r.length > 2) karte.auswahl([r]); else if (r.length) karte.linie(r); for (const m of mitten(r)) karte.griff(m, false); for (const p of r) karte.griff(p, true); }
}
function zieheEcke(art, p) {
  if (!zeichnung) return false;
  if (art === 'start') {
    const nah = 24 / karte.s; let best = null;
    for (const r of zeichnung.teile) { r.forEach((q, i) => { const w = weite(q, p); if (w < nah && (!best || w < best.w)) best = { w, r, i }; }); }
    if (!best) for (const r of zeichnung.teile) mitten(r).forEach((q, i) => { const w = weite(q, p); if (w < nah * .7 && (!best || w < best.w)) best = { w, r, i, neu: q }; });
    zeichnung.zug = best; return !!best;
  }
  const z = zeichnung.zug; if (!z) return true;
  if (art === 'zug') { if (z.neu) { z.r.splice(z.i + 1, 0, [...z.neu]); z.i++; z.neu = null; } z.r[z.i] = p; karte.neu(); }
  if (art === 'ende') zeichnung.zug = null;
  return true;
}
function tippZeichnung(p, nah) {
  for (const r of zeichnung.teile) { const i = r.findIndex((q) => weite(q, p) < nah); if (i >= 0) { if (r.length > 3 || !zeichnung.feld) r.splice(i, 1); karte.neu(); return; } }
  if (zeichnung.feld) return;
  const r = zeichnung.teile[0]; ton.tipp();
  // Beim Einzeichnen kommt die Ecke ans Ende, eine nachträgliche auf die nächstgelegene Kante.
  const kante = r.length > 3 ? r.map((q, i) => [zurStrecke(p, q, r[(i + 1) % r.length]), i]).sort((a, b) => a[0] - b[0])[0] : null;
  if (kante && kante[0] < nah * .6) r.splice(kante[1] + 1, 0, p); else r.push(p);
  karte.neu();
}

// ---- Fahren ----
const zurKarte = () => { sichereZurueck(); ort = 'karte'; document.body.classList.remove('daheim'); himmel(getComputedStyle(document.documentElement).getPropertyValue('--grund').trim()); };
/** Vor der Fahrt selbst ausgewählt: { feld: Kennung } oder { landwirt }. Sonst null, dann erkennt die App alles von selbst. */
let vorwahl = null;
const meinOrt = () => brauchbar(hausGps?.lage());
/** Was die App über die nächste Fahrt weiß: feld, landwirt (undefined: folgt der Fläche), dazu Titel und Text für die Startkarte */
function vorhaben() {
  const p = meinOrt(), feld = vorwahl?.feld && bestand.felder.find((f) => f.id === vorwahl.feld), wer = (f) => landwirte().length ? `, für ${hofName(besitzer(f))}` : '';
  if (feld) { const weg = p && sortiert([feld], p)[0][1]; return { feld, da: weg === 0, titel: feld.name, text: `${weg === 0 ? 'Du stehst drauf' : weg ? `Von dir ausgewählt, ${wieWeit(weg)} entfernt` : 'Von dir ausgewählt'}${wer(feld)}` }; }
  if (vorwahl && 'landwirt' in vorwahl) return { landwirt: vorwahl.landwirt, titel: `Für ${hofName(vorwahl.landwirt)}`, text: 'Die Fläche erkennt die App beim Fahren.' };
  const s = standort(p, bestand.felder, (q) => gebiet?.feldBei(q));
  if (s.art === 'hier') return { hier: s.feld, da: true, titel: s.feld.name, text: `Du stehst drauf${wer(s.feld)}` };
  if (s.art === 'nah') return { titel: s.feld.name, text: `${wieWeit(s.weg)} entfernt. Fahr hin, die App erkennt sie.` };
  if (s.art === 'neu') return { titel: `Neue Fläche, ${hektar(flaeche(s.vorschlag.ring))}`, text: 'Noch nicht eingetragen. Die App fragt dich beim Fahren danach.' };
  return { titel: 'Fläche wird erkannt', text: 'Fahr einfach hin. Du musst nichts auswählen.' };
}
/** Startkarte: wo, womit, los. Alles ist schon ausgefüllt, geändert wird nur, was nicht stimmt. */
function startKarte() {
  const v = vorhaben(), ziel = v.feld ?? v.hier;
  return el('section.startkarte', { 'aria-label': 'Losfahren' }, woKnopf(v),
    el('div.womit', el('div.womitkopf', el('h2', 'Was ist gerade dran?'), knopf('Mehrere anhängen', () => anhaengeBlatt(), 'tippknopf')), traktorWahl(frischeStartkarte), geraetKacheln(() => {}, { mehr: true, hier: ziel && zuletztAuf(ziel.id, bestand.fahrten, maschinen().geraete) })),
    !geprueft() && knopf('Maße noch nicht nachgemessen. Jetzt messen', geraeteBlatt, 'messen'),
    knopf('Losfahren', () => losfahren(), 'haupt gross'), bestand.fahrten.length > 0 && tippKasten('startkarte', { verstanden: true }));
}
const woKnopf = (v) => knopf([bild('ort'), el('span', el('b', v.titel), el('small', v.text)), el('span', 'Ändern')], woBlatt, `wo${v.da ? ' da' : ''}`, { 'data-stand': `${v.titel}|${v.text}`, 'data-ziel': zielVon(v) }), zielVon = (v) => (v.feld ?? v.hier)?.id ?? '';
/** Nur neu zeichnen, was sich geändert hat. Sonst träfe ein Tipp ins Leere. */
function zeigeWo() { frischeWeiter(); const alt = app.querySelector('.startkarte .wo'); if (!alt) return; const v = vorhaben(); if (alt.dataset.stand === `${v.titel}|${v.text}`) return; if (alt.dataset.ziel !== zielVon(v)) frischeStartkarte(); else alt.replaceWith(woKnopf(v)); }
function frischeStartkarte() {
  const alt = app.querySelector('.startkarte'); if (!alt) return;
  const x = alt.querySelector('.gespann').scrollLeft, fokus = alt.contains(document.activeElement), neu = startKarte(); alt.replaceWith(neu);
  neu.querySelector('.gespann').scrollLeft = x; zeigeGewaehltes(); if (fokus) neu.querySelector('.geraetkachel[aria-pressed=true]')?.focus({ preventScroll: true });
}
/** Das gewählte Gerät steht immer im Bild, auch bei vielen Geräten */
function zeigeGewaehltes() { const k = app.querySelector('.geraetkachel[aria-pressed=true]'), r = k?.parentElement; if (r && (k.offsetLeft < r.scrollLeft || k.offsetLeft + k.offsetWidth > r.scrollLeft + r.clientWidth)) r.scrollLeft = k.offsetLeft - 16; }
function woBlatt() {
  const p = meinOrt(), nimm = (v) => { vorwahl = v; schliesse(); frischeStartkarte(); };
  zeige('Wo fährst du?', [
    el('div.liste', knopf([el('b', 'Von selbst erkennen'), el('span', 'Empfohlen')], () => nimm(null), '', { 'aria-pressed': !vorwahl })), el('p.matt', 'Die App merkt am Standort, auf welcher Fläche du bist und wem sie gehört.'),
    bestand.felder.length > 0 && [el('h3', p ? 'Fläche selbst wählen, die nächste zuerst' : 'Fläche selbst wählen'), el('div.liste', sortiert(bestand.felder, p).map(([f, weg]) => knopf([el('b', f.name), el('span', [besitzer(f)?.name, weg === 0 ? 'Du stehst drauf' : weg ? wieWeit(weg) : hektar(qmVon(f))].filter(Boolean).join(' · '))], () => nimm({ feld: f.id }), '', { 'aria-pressed': vorwahl?.feld === f.id })))],
    landwirte().length > 0 && [el('h3', 'Oder nur festlegen, für wen du fährst'), landChips(vorwahl && 'landwirt' in vorwahl ? vorwahl.landwirt : undefined, (l) => nimm({ landwirt: l }), 'Für wen fährst du?')],
  ]);
}
/** Fährt los, ohne etwas zu fragen. feld: ausgewählte Fläche. landwirt: nur, wenn er ausdrücklich gewählt ist, sonst folgt er der Fläche. */
function losfahren(plan = vorhaben()) {
  const stand2 = !bestand.fahrten.length && merker.zeige('vorFahrt'); if (!stand2) return fahre(plan);
  // Nur vor der allerersten Fahrt. Danach steht das Wichtigste im Hinweis, solange der Schlepper noch steht.
  const fragt = [!standortFrei && 'deinen Standort', stand() === 'default' && !speicher.lies('mitteilungGefragt', false) && 'Mitteilungen'].filter(Boolean);
  zeige('Bevor es das erste Mal losgeht', [el('ol',
    el('li', 'Steck das Handy fest in die Halterung, mit freier Sicht zum Himmel.'),
    el('li', 'Stell den Ton laut, damit du die Warnung hörst.'),
    el('li', `Dran ist: ${gespannText()}. ${geprueft() ? 'Stimmt das?' : 'Die Maße sind noch nicht nachgemessen, die Warnung kann etwas zu früh oder zu spät kommen.'}`),
    fragt.length > 0 && el('li', `Gleich fragt dein Handy nach ${fragt.join(' und ')}. Tippe auf „Erlauben“. ${standortFrei ? '' : 'Ohne Standort kann die App nicht warnen.'}`),
    el('li', 'Lass die App während der Fahrt offen.')), nieKnopf('vorFahrt', stand2, () => fahre(plan), 'Losfahren und nicht mehr zeigen')],
  [['Losfahren', () => fahre(plan), 'haupt'], [geprueft() ? 'Anderes Gerät' : 'Gerät und Maße', geraeteBlatt]]);
}
function fahre({ feld: f = null, hier = null, landwirt: wer }) {
  const auto = wer === undefined;
  fuer = null; vorwahl = null; zurKarte(); audio(); anstehend = offeneFlaechen(); schliesse(); hausStopp(); app.replaceChildren(); merkeGespann();
  if (stand() === 'default' && !speicher.lies('mitteilungGefragt', false)) { speicher.setze('mitteilungGefragt', true); erlaube(); }
  behalte();
  const geraete = dran(), masse = aktiveMasse(), protokoll = new Protokoll({ art: 'fahrt', minuten: 60, masse: { ...masse, art: geraete.map((g) => g.typ).join('+') } }), gefragt = new Set();
  fahrt = new Fahrt({
    karte, geraete, masse, quelle: gps(gpsMeldung, protokoll), protokoll, beiFehlschlag: () => fehlschlag(protokoll), beiVerboten: standortBlatt, feld: hier, auto, landwirt: auto ? (f ?? hier) && besitzer(f ?? hier) : wer, ziel: werte.ortsfrage ? f : null, beiFern: (d) => frageOrt(f, d, gefragt), beiDa: () => app.querySelector('.frage.ortsfrage')?.remove(),
    beiGeraet: () => geraetWahl({ fahrt: true, danach2: () => { merkeGespann(); fahrt?.setzeGeraete(dran(), aktiveMasse()); } }), beiRollt: () => { if (blatt.querySelector('.geraetwahl')) schliesse(); },
    beiFeld: (x) => { if (app.querySelector('.frage.ortsfrage')) return; const b = besitzer(x), id = b?.id ?? null; if (id === (fahrt.landwirt?.id ?? null) || gefragt.has(id)) return; gefragt.add(id); frageLandwirt(x, b); }, vorschlag: (p) => gebiet?.feldBei(p) ?? null, beiEnde: bilanz, danach: (ohne, p) => naechste(anstehend, { ohne, p })?.feld.name ?? null,
    beiVorschlag: (v) => { ton.gut(); frage(`Neue Fläche: ${ART[v.art]}, ${hektar(flaeche(v.ring))}`, 'Du fährst gerade auf einem Feld, das noch nicht eingetragen ist.', [v.ring]); },
    beiRunde: (ring) => { ton.gut(); frage(`Runde geschlossen: ${hektar(flaeche(ring))}`, 'Du hast eine Fläche umfahren, die noch nicht eingetragen ist.', [ring]); },
  });
  if (!fahrt.lehrer) melde(f && !hier ? `Gute Fahrt! „${f.name}“ wird erkannt, sobald du drauf bist.` : 'Gute Fahrt!', 4000);
}
const wieWeit = (m) => m < 950 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} km`;
/** Der Standort passt nicht zur gewählten Fläche. Bleibt stehen, bis man antwortet oder ankommt. Wer das schon kennt, kann die Frage abstellen. */
function frageOrt(f, { weg, auf }, gefragt) {
  const id = (x) => besitzer(x)?.id ?? null, oft = speicher.lies('ortsfrageOft', 0), zu = () => { box.remove(); if (fahrt) fahrt.ziel = null; };
  const weiter = () => { speicher.setze('ortsfrageOft', oft + 1); if (auf) gefragt.add(id(auf)); zu(); melde(`Gute Fahrt! „${f.name}“ wird erkannt, sobald du drauf bist.`, 5000); };
  const box = el('div.frage.ortsfrage', { role: 'alertdialog', 'aria-label': 'Bist du auf der richtigen Fläche?' },
    el('div', el('b', auf ? `Du stehst auf „${auf.name}“` : `Du bist nicht auf „${f.name}“`), el('span', `${auf ? `Ausgewählt hast du „${f.name}“, das ist` : 'Die Fläche ist'} etwa ${wieWeit(weg)} entfernt. Die Karte zeigt, wo du gerade bist. Willst du trotzdem losfahren?`)),
    auf && knopf(`Auf „${auf.name}“ fahren`, () => { zu(); fahrt?.setzeLandwirt(besitzer(auf)); melde(`Gute Fahrt auf „${auf.name}“!`); }, 'haupt'),
    el('div.reihe', knopf('Abbrechen', () => { zu(); fahrt?.verwirf(); oeffneKarte(); karte.zeige(grenzen(f.teile), undefined, 3); feldBlatt(f); }, 'glas'), knopf('Ja, ich fahre noch hin', weiter, auf ? 'glas' : 'haupt')),
    oft >= 5 && knopf('Nicht mehr fragen', () => { stelle('ortsfrage', false); weiter(); melde('Die App fragt nicht mehr nach. In den Einstellungen kannst du es wieder einschalten.', 6000); }, 'glas'));
  app.querySelector('.frage')?.remove(); app.querySelector('.fahrt')?.append(box); ton.nah();
  document.getElementById('hinweis').className = ''; // der Starthinweis läge sonst über der Frage
}
/** Auf der Fläche eines anderen gelandet: Vielleicht war vor der Fahrt das falsche Profil gewählt. Verschwindet von selbst, falls man nur drüberfährt. */
function frageLandwirt(f, l) {
  const box = el('div.frage', { role: 'alertdialog', 'aria-label': 'Falscher Landwirt?' }, el('div', el('b', `„${f.name}“ gehört zu ${hofName(l)}`), el('span', `Du fährst gerade für ${hofName(fahrt.landwirt)}. Soll die Fahrt umgestellt werden?`)), el('div.reihe', knopf('So lassen', () => box.remove(), 'glas'), knopf(`Für ${hofName(l)}`, () => { box.remove(); fahrt?.setzeLandwirt(l); melde(`Du fährst jetzt für ${hofName(l)}`); }, 'haupt')));
  app.querySelector('.frage')?.remove(); app.querySelector('.fahrt')?.append(box); setTimeout(() => box.remove(), 20_000);
}
/** Kleine Frage während der Fahrt. Ein Tipp trägt die Fläche ein, umbenennen geht später in Ruhe. */
function frage(titel, text, teile) {
  const name = nameFuer(teile[0]), l = fahrt.landwirt, offen = fahrt.auto && landwirte().length > 0; let wer = offen ? null : l;
  const karteUnten = el('div.frage', { role: 'alertdialog', 'aria-label': titel }, el('div', el('b', titel), el('span', offen ? `${text} Wem gehört sie?` : l ? `${text} Sie kommt zu ${l.name}.` : text)), offen && landChips(null, (x) => { wer = x; }, 'Wem gehört die Fläche?'), el('div.reihe', knopf('Nein', () => karteUnten.remove(), 'glas'), knopf(`Als „${name}“ eintragen`, async () => {
    const f = { id: neueId(), name, landwirt: wer?.id ?? null, teile, am: Date.now() }; karteUnten.remove(); await setze('felder', f); fahrt?.setzeFeld(f); ton.gut(); melde(`„${name}“ ist eingetragen`);
  }, 'haupt')));
  app.querySelector('.frage')?.remove(); app.querySelector('.fahrt')?.append(karteUnten);
}
function bilanz(b) {
  haus(); if (b.ort) { karte.mitte = [b.ort.x, b.ort.y]; karte.s = 1.5; karte.neu(); }
  const schon = berichte().find((x) => x.am >= b.protokoll.start); // aus dieser Fahrt schon festgehalten
  const klage = schon ? [BRIEFKASTEN ? 'Bericht senden' : 'Bericht teilen', () => berichtBlatt(schon)] : ['Hat nicht geklappt', async () => { await fehlschlag(b.protokoll); berichtBlatt(berichte()[0]); }];
  const min = Math.max(1, Math.round(b.dauer / 60_000)), wert = (z, t) => el('span', el('b', z), t);
  if (b.test) {
    if (b.steine) speicher.setze('geuebt', true);
    const test = bestand.steine.filter((s) => s.test);
    zeige('Test beendet', [b.steine > 0 && tippKasten('bilanzTest'), el('p', test.length ? `Teststeine auf der Karte: ${test.length}. Sie erscheinen nur im Küchentest, nie bei einer echten Fahrt.` : 'Es liegen keine Teststeine.')], [['Nochmal', () => kuechenBlatt(b.feld), 'haupt'], ...(test.length ? [['Teststeine löschen', async () => { await entferne('steine', ...test.map((s) => s.id)); schliesse(); melde('Teststeine gelöscht'); }]] : []), klage, ['Fertig', schliesse]]);
    return;
  }
  const f = b.feld && bestand.felder.find((x) => x.id === b.feld.id), gemerkt = bestand.fahrten.find((x) => x.id === b.id);
  const anders = () => landWahl('Für wen war die Fahrt?', async (l) => { await setze('fahrten', { ...gemerkt, landwirt: l?.id ?? null }); schliesse(); bilanz({ ...b, landwirt: l }); }, b.landwirt?.id ?? null);
  const weiter = weiterNach(f, b.ort && [b.ort.x, b.ort.y]);
  zeige('Fahrt beendet', [el('div.kacheln', wert(hektar(b.qm), `${b.getan}, grob`), wert(String(b.steine), 'neu gemerkt'), wert(`${min} min`, 'Dauer')), gemerkt && landwirte().length > 0 && el('div.zeile', `Gefahren für ${hofName(b.landwirt)}`, el('div.taten', knopf('Ändern', anders))), weiter, b.steine > 0 && tippKasten('bilanz'), el('p.matt', 'Alles ist auf diesem Gerät gespeichert.')], [['Fertig', schliesse, weiter?.querySelector('.haupt') ? '' : 'haupt'], ...(f ? [['Zur Fläche', () => feldBlatt(f)]] : []), ...(f && gemerkt?.getan === 'gemäht' ? [['Heute gemähte Flächen', () => gemaehtBlatt()]] : []), klage]);
}

// ---- „Hat nicht geklappt“ ----
/** Hält den Stand sofort fest. Beim echten Fahren bleibt es bei einem Tipp, teilen geht danach. */
async function fehlschlag(protokoll) {
  const b = baueBericht(protokoll, bestand.steine); await setze('berichte', b);
  const alt = [...bestand.berichte].sort((x, y) => y.am - x.am).slice(10); if (alt.length) await entferne('berichte', ...alt.map((x) => x.id));
  ton.gut(); if (!fahrt || !fahrt.test) { melde('Festgehalten. Nach der Fahrt kannst du den Bericht senden.', 4500); return; }
  const box = el('div.frage', { role: 'alertdialog', 'aria-label': 'Fehlerbericht' }, el('div', el('b', 'Festgehalten'), el('span', 'Die Messdaten sind gespeichert. Schick sie jetzt weiter oder später über die Einstellungen.')), el('div.reihe', knopf('Weiter testen', () => box.remove(), 'glas'), knopf(BRIEFKASTEN ? 'Bericht senden' : 'Bericht teilen', () => { box.remove(); fahrt?.ende(); berichtBlatt(b); }, 'haupt')));
  app.querySelector('.frage')?.remove(); app.querySelector('.fahrt')?.append(box);
}
function berichtBlatt(b) {
  const text = el('textarea', { rows: '3', maxlength: '600', placeholder: 'Zum Beispiel: Stein war nach fünfmal hin und her weg', 'aria-label': 'Was ist passiert?' }); text.value = b.notiz ?? '';
  const merke = () => { if (text.value !== b.notiz) { b = { ...b, notiz: text.value, wartet: false, gesendet: null }; setze('berichte', b); } };
  zeige('Was hat nicht geklappt?', [text, el('p.matt', BRIEFKASTEN ? b.art === 'fahrt' ? 'Der Bericht geht direkt an den Entwickler. Er enthält deinen Vornamen, deinen gefahrenen Weg, die Steine in der Nähe, GPS-Messwerte und das Handymodell.' : 'Der Bericht geht direkt an den Entwickler. Er enthält deinen Vornamen, Bewegungsdaten, Teststeine und das Handymodell, aber keinen echten Standort.' : b.art === 'fahrt' ? 'Die Datei enthält deinen gefahrenen Weg, die Steine in der Nähe, GPS-Messwerte und das Handymodell. Schick sie nur Leuten, die das sehen dürfen.' : 'Die Datei enthält Bewegungsdaten, Teststeine und das Handymodell, aber keinen echten Standort.')],
    [BRIEFKASTEN ? [b.gesendet ? 'Nochmal senden' : 'Bericht senden', () => { merke(); schickeDirekt('berichte', [b]); }, 'haupt'] : ['Bericht teilen', async () => { merke(); const r = await teileBericht(b); if (r === 'geladen') melde('Die Datei liegt jetzt in deinen Downloads.', 4500); }, 'haupt'], ['Löschen', async () => { blatt.zu = null; await entferne('berichte', b.id); schliesse(); melde('Bericht gelöscht'); }, 'rot']], { zu: merke });
}
const berichtZeile = (b) => knopf([el('b', b.art === 'fahrt' ? 'Fahrt' : 'Küchentest'), el('span', new Date(b.am).toLocaleString('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + (b.gesendet ? ' · Angekommen' : b.wartet ? ' · Wartet auf Netz' : ''))], () => berichtBlatt(b));
const berichte = () => [...bestand.berichte].sort((a, b) => b.am - a.am);

// ---- Küchentest ----
function kuechenWahl() {
  if (!bestand.felder.length) { zeige('Küchentest', [el('p', 'Such dir zuerst eine Fläche aus: auf der Karte auf ein Feld tippen und eintragen, oder selbst einzeichnen.'), el('p.matt', 'Danach kannst du dort Steine setzen und in der Küche darauf zugehen.')], [['Zur Karte', () => { schliesse(); if (ort !== 'karte') oeffneKarte(); }, 'haupt']]); return; }
  if (bestand.felder.length === 1) return kuechenBlatt(bestand.felder[0]);
  zeige('Küchentest: auf welcher Fläche?', el('div.liste', bestand.felder.map((f) => knopf([el('b', f.name), el('span', [besitzer(f)?.name, hektar(qmVon(f))].filter(Boolean).join(' · '))], () => kuechenBlatt(f)))));
}
function kuechenBlatt(f) {
  const stufen = el('div.wahl', { role: 'group', 'aria-label': 'Meter je Schritt' }, [2, 3.5, 6].map((m) => { const k = knopf(`${String(m).replace('.', ',')} m`, () => { stelle('schritt', m); for (const x of stufen.children) x.setAttribute('aria-pressed', x === k); }, '', { 'aria-pressed': werte.schritt === m }); return k; }));
  zeige('Küchentest', [
    el('p', `Du stehst virtuell mitten auf „${f.name}“. Drinnen ist GPS viel zu ungenau, deshalb zählt die App deine Schritte und misst mit Kreisel, Neigung und Kompass, wohin du dich drehst.`),
    el('ol', el('li', 'Handy flach vor dich halten, oben zeigt nach vorn.'), el('li', 'Ein paar Schritte gehen und auf STEIN tippen.'), el('li', 'Weggehen, umdrehen, wieder darauf zugehen: Die App warnt.'), el('li', 'Passt die Stelle nach vielen Schritten nicht mehr, stell dich auf den Stein und tippe „Ich stehe am Stein“.')),
    el('label.zeile', '1 Schritt zählt als', stufen), el('p.matt', 'Gewarnt wird im Test ab 12 m vor dem Stein.'),
  ], [['Mit Schritten gehen', () => kueche(f, 'schritte'), 'haupt'], ['Mit dem Finger lenken', () => kueche(f, 'lenken')]]);
}
const sensorBlatt = (f) => rechtBlatt('bewegung', { ersatz: ['Mit dem Finger lenken', () => kueche(f, 'lenken')] });
async function kueche(f, art) {
  audio(); const erlaubt = art === 'schritte' ? sensorenErlaubt() : true; // muss noch im Tipp starten
  if (!await erlaubt) { if (typeof DeviceMotionEvent === 'undefined') melde('Ohne Bewegungssensoren geht nur „Mit dem Finger lenken“.', 5000); else sensorBlatt(f); return; }
  zurKarte(); schliesse(); hausStopp(); app.replaceChildren();
  const mitte = innenpunkt(f.teile.reduce((a, b) => flaeche(b) > flaeche(a) ? b : a));
  const protokoll = new Protokoll({ art, minuten: 6, mitte, schritt: werte.schritt });
  const quelle = art === 'schritte' ? schrittOrtung(mitte, werte.schritt, protokoll) : lenkOrtung(mitte), diese = fahrt = new Fahrt({ karte, quelle, test: art, feld: f, vorschlag: () => null, beiEnde: bilanz, protokoll, beiFehlschlag: () => fehlschlag(protokoll) });
  // GPS läuft nur zum Vergleich ins Protokoll mit und nur, wenn der Standort schon erlaubt ist. Für den Ort zählt es drinnen nicht.
  if (art === 'schritte' && standortFrei) { const g = gps(() => {}, protokoll), halt = quelle.stopp; quelle.stopp = () => { g.stopp(); halt(); }; }
  if (art === 'schritte') setTimeout(() => { if (fahrt !== diese || quelle.daten) return; diese.ende(); if (umgebung().system === 'android') { sensorBlatt(f); return; } kuechenBlatt(f); melde('Dieses Gerät meldet keine Bewegung. Nimm „Mit dem Finger lenken“.', 6000); }, 3000);
}

// ---- Steine von Gerät zu Gerät ----
let sendung = null; // Promise auf den Link. Vorher gepackt, weil das Teilen-Menü direkt nach dem Tipp aufgehen muss.
const packeVor = () => { sendung = alsLink(packe(bestand, profil.name), ADRESSE); };
const iphoneApp = () => { const u = umgebung(); return u.system === 'iphone' && u.app; };
function austauschBlatt() {
  const steine = echteSteine().length, felder = bestand.felder.length, leer = !steine && !felder && !bestand.geraeumt.length, u = umgebung();
  packeVor();
  const datei = el('input', { type: 'file', accept: '.txt,.json,text/plain,application/json', hidden: true, 'aria-label': 'Datei mit Steinen', onchange: async () => { const f = datei.files[0]; if (f) nimmAn(await f.text()); } });
  zeige('Steine teilen', [
    el('p', 'Schick deine Steine, alle anderen Hindernisse, eigene Kategorien, Flächen und Landwirte an ein anderes Handy, zum Beispiel über WhatsApp. Dort tippt man auf den Link, und alles wird zusammengeführt. Nichts wird doppelt.'),
    !leer && el('p.matt', `Bereit zum Senden: ${anzahl(steine)} und ${felder} ${felder === 1 ? 'Fläche' : 'Flächen'}. Fahrten und Profil bleiben hier, nur dein Vorname geht mit.${landwirte().length ? ' Die Flächen aller Landwirte gehen mit Namen mit, aber nicht deine Notizen zu ihnen.' : ''} Wer die Nachricht hat, kann alles darin sehen.`),
    el('h3', 'Du hast Steine bekommen?'),
    el('p.matt', u.system === 'iphone' ? 'Tippe in WhatsApp auf den Link und dann auf „Kopieren“. Oder halte die Nachricht gedrückt und kopiere sie. Dann hier auf „Einfügen“ tippen.' : 'Tippe in WhatsApp einfach auf den Link. Eine Datei kannst du dort über „Teilen“ an Ackerlotse schicken, wenn die App installiert ist, oder hier einlesen.'),
    el('div.taten', knopf('Einfügen', fuegeEin), knopf('Datei einlesen', () => datei.click()), !leer && knopf('Als Datei senden', () => sende(true))),
    el('p.matt', 'Beide Handys brauchen die neueste Version.'), datei,
  ], leer ? [] : [['Steine senden', () => sende(), 'haupt']]);
}
async function sende(alsDatei = false) {
  const link = alsDatei ? null : await sendung;
  const r = link ? await teileText(`Steine und Flächen${profil.name ? ` von ${profil.name}` : ''} für Ackerlotse. Zum Übernehmen antippen:\n${link}`, `ackerlotse-steine-${zeitName()}.txt`, 'Ackerlotse-Steine') : await teileDatei(packe(bestand, profil.name), `ackerlotse-steine-${zeitName()}.txt`, 'Ackerlotse-Steine');
  if (r === 'geladen') melde('Die Datei liegt jetzt in deinen Downloads.', 4500); if (r === 'kopiert') melde('Kopiert. Füg es jetzt in deine Nachricht ein.', 4500);
}
/** Liest die kopierte Nachricht. Das iPhone fragt dabei selbst noch einmal mit „Einsetzen“. */
async function fuegeEin() {
  let text = null; try { text = await navigator.clipboard.readText(); } catch { /* nicht erlaubt oder abgelehnt */ }
  if (text?.trim()) return nimmAn(text);
  const feld = el('textarea', { rows: '4', 'aria-label': 'Kopierte Nachricht', placeholder: 'Hier gedrückt halten und einsetzen' });
  feld.addEventListener('input', () => { if (/^\s*\{|#s=|#hof=[\w-]{43}/.test(feld.value)) nimmAn(feld.value); });
  zeige('Nachricht einfügen', [el('p', 'Kopiere in WhatsApp die Nachricht mit dem Link und füg sie hier ein.'), feld], [['Übernehmen', () => nimmAn(feld.value), 'haupt']]);
}
let wartet = null; // kam während einer Fahrt oder beim Einzeichnen an
const beschaeftigt = () => fahrt || zeichnung || modus;
/** Eingang für alles Geteilte: Link, Nachricht oder Datei */
async function nimmAn(roh, ausLink = false) {
  if (beschaeftigt()) { wartet = [roh, ausLink]; melde('Steine sind angekommen. Du siehst sie, sobald du hier fertig bist.', 5000); return; }
  if (istEinladung(roh)) { nimmEinladung(roh, ausLink); return; }
  try {
    const text = await auspacken(roh), u = umgebung();
    if (ausLink && u.system === 'iphone' && !u.app) umweg(roh, text); else empfange(text);
  } catch (e) { melde(e.message, 6000); }
}
setInterval(() => { if (wartet && !beschaeftigt() && !blatt.firstChild) { const w = wartet; wartet = null; nimmAn(...w); } }, 1000);
const paketTitel = (p) => `${p.wenden ? 'Flächen zum Wenden' : 'Steine'}${p.von ? ` von ${p.von}` : p.wenden ? '' : ' empfangen'}`;
/** iPhone: Ein Link öffnet immer den Browser, und der hat andere Daten als die App auf dem Home-Bildschirm. Also über die Zwischenablage. */
function umweg(roh, text) {
  let paket; try { paket = lies(text); } catch (e) { melde(e.message, 6000); return; }
  const kopiere = async () => {
    try { await navigator.clipboard.writeText(roh); } catch { melde('Kopieren ging nicht. Halte die Nachricht in WhatsApp gedrückt und kopiere sie dort.', 7000); return; }
    ton.gut(); zeige('Kopiert', [el('p', 'Öffne jetzt Ackerlotse auf deinem Home-Bildschirm und tippe dort auf „Steine einfügen“.')], [['Fertig', schliesse, 'haupt']]);
  };
  zeige(paketTitel(paket), [
    el('p', `Drin sind ${anzahl(paket.steine.length)} und ${wieViele(paket.felder.length)}${paket.wenden ? ' zum Wenden' : ''}.`),
    el('p', `Das iPhone öffnet Links im Browser statt in der App. Mit „Kopieren“ nimmst du ${paket.wenden ? 'die Liste' : 'die Steine'} mit hinüber.`),
    el('p.matt', 'Du nutzt Ackerlotse nur hier im Browser? Dann übernimm sie gleich hier.'),
  ], [['Kopieren', kopiere, 'haupt'], ['Hier übernehmen', () => empfange(text)]]);
}
/** Zeigt erst, was sich ändern würde. Gespeichert wird nach dem Tipp. */
function empfange(text) {
  let paket; try { paket = lies(text); } catch (e) { melde(e.message, 6000); return; }
  const punkte = beschreibe(mische(bestand, paket).zahlen), titel = paketTitel(paket);
  if (paket.wenden) return empfangeWenden(paket, punkte, titel);
  const los = async () => {
    try { await uebernimm(mische(bestand, paket)); } catch { melde('Speichern hat nicht geklappt. Es wurde nichts geändert.', 6000); return; }
    behalte(); ton.gut(); schliesse(); ansicht(); if (bestand.felder.length) karte.zeige(alles()); packeVor();
    if (punkte.length) zeige('Zusammengeführt', [el('p', `Hier sind jetzt ${anzahl(echteSteine().length)} und ${bestand.felder.length} ${bestand.felder.length === 1 ? 'Fläche' : 'Flächen'}.`), el('p.matt', 'Damit das andere Handy auch deine Hindernisse bekommt, schick deinen Stand zurück.')], [['Fertig', schliesse, 'haupt'], ['Zurückschicken', () => sende()]]);
  };
  if (punkte.length) { zeige(titel, [el('ul', punkte.map((p) => el('li', p))), el('p.matt', 'Deine eigenen Hindernisse und Flächen bleiben erhalten. Nur was als geräumt gemeldet ist, verschwindet.')], [['Zusammenführen', los, 'haupt'], ['Abbrechen', schliesse]]); return; }
  zeige(titel, el('p', 'Hier ist schon alles drin, es gibt nichts Neues.'), [['Fertig', los, 'haupt']]);
}

// ---- Gemähte Flächen: ansehen und an die Person schicken, die wendet ----
const handAm = (tag) => speicher.lies('gemaeht', {})[tag] ?? {};
const gemaehteAm = (tag) => gemaehtAm(tag, { fahrten: bestand.fahrten, felder: bestand.felder, geraete: maschinen().geraete, hand: handAm(tag) });
const summeHa = (felder) => hektar(felder.reduce((s, f) => s + qmVon(f), 0)), uhr = (t) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
/** Auf der Startseite, sobald heute gemäht ist. Am nächsten Tag steht dort noch gestern. */
function gemaehtKarte() {
  for (const [vor, wann] of [[0, 'Heute'], [1, 'Gestern']]) { const tag = tagVon(Date.now(), vor), l = gemaehteAm(tag).filter((e) => e.an).map((e) => e.feld); if (l.length) return knopf([el('b', `${wann} gemäht: ${wieViele(l.length)}`), el('span', `${summeHa(l)}. Ansehen und an den schicken, der wendet.`)], () => gemaehtBlatt(tag), 'wunschkarte'); }
  return null;
}
/** zeichen: steht statt des Hakens im Kästchen, etwa eine Nummer */
const hakenZeile = (f, text, an, tippe, zeichen = '✓') => knopf([el('b.hakenname', el('i.haken', { 'aria-hidden': 'true' }, an ? String(zeichen) : ''), f.name), el('span', text)], tippe, '', { 'aria-pressed': an, 'data-feld': f.id });
/** Flächen auf der Karte hervorheben, unten bleibt ein kurzes Blatt stehen */
function zeigeAufKarte(titel, felder, text, knoepfe) {
  if (!felder.length) { melde('Es ist keine Fläche angehakt.'); return; }
  schliesse(); if (ort !== 'karte') oeffneKarte(); const ringe = felder.flatMap((f) => f.teile);
  zeige(titel, [el('p', text), el('p.matt', `${felder.length === 1 ? 'Die Fläche ist' : 'Die Flächen sind'} auf der Karte gelb ausgefüllt.`)], knoepfe, { offen: true }); wahl = { ringe }; karte.zeige(grenzen(ringe), undefined, 3);
}
function gemaehtBlatt(tag = tagVon()) {
  const heute = tagVon(), gestern = tagVon(Date.now(), 1), box = el('div.gemaeht'); let liste = [], nachricht = null, auf = false;
  const angehakt = () => liste.filter((e) => e.an), wann = () => tag === heute ? 'Heute' : tag === gestern ? 'Gestern' : tagText(tag);
  const setzeHaken = (id, an) => { speicher.setze('gemaeht', letzteTage({ ...speicher.lies('gemaeht', {}), [tag]: hake(handAm(tag), id, an, liste.some((e) => e.feld.id === id && e.anteil != null)) })); male(); box.querySelector(`[data-feld="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }); };
  const male = () => {
    liste = gemaehteAm(tag); const an = angehakt(), andere = bestand.felder.filter((f) => !liste.some((e) => e.feld.id === f.id)).sort((a, b) => a.name.localeCompare(b.name, 'de'));
    nachricht = an.length ? baueWendeText(an, tag) : null; // vorher bauen, weil das Teilen-Menü direkt nach dem Tipp aufgehen muss
    const text = ({ feld, anteil, um }) => [besitzer(feld)?.name, hektar(qmVon(feld)), anteil == null ? 'von dir angehakt' : anteil < GANZ ? `erst etwa ${Math.max(5, Math.round(anteil * 20) * 5)} %` : `bis ${uhr(um)} Uhr`].filter(Boolean).join(' · ');
    box.replaceChildren(el('p.gross', an.length ? `${wieViele(an.length)}, ${summeHa(an.map((e) => e.feld))}` : `${wann()} noch nichts gemäht`), ...(liste.length ? [el('div.liste', liste.map((e) => hakenZeile(e.feld, text(e), e.an, () => setzeHaken(e.feld.id, !e.an))))] : [el('p.matt', 'Fährst du mit einem Mähwerk und der App über eine eingetragene Fläche, steht sie hier von selbst.')]),
      ...(andere.length ? [el('div.fragen', el('details', { open: auf, ontoggle: (e) => { auf = e.target.open; } }, el('summary', 'Fläche fehlt? Selbst anhaken'), el('div.liste', andere.map((f) => hakenZeile(f, [besitzer(f)?.name, hektar(qmVon(f))].filter(Boolean).join(' · '), false, () => setzeHaken(f.id, true))))))] : []));
  };
  const tage = el('div.wahl', { role: 'group', 'aria-label': 'Tag' }, [[heute, 'Heute'], [gestern, 'Gestern']].map(([t, name]) => { const k = knopf(name, () => { tag = t; for (const x of tage.children) x.setAttribute('aria-pressed', x === k); male(); }, '', { 'aria-pressed': t === tag }); return k; }));
  const schicke = async () => {
    if (!nachricht) { melde('Hake zuerst eine Fläche an.'); return; }
    const r = await teileText(await nachricht, `ackerlotse-wenden-${tag}.txt`, 'Flächen zum Wenden');
    if (r === 'kopiert') melde('Kopiert. Füg es jetzt in deine Nachricht ein.', 4500); if (r === 'geladen') melde('Die Datei liegt jetzt in deinen Downloads.', 4500);
  };
  male();
  zeige('Gemähte Flächen', [tage, tippKasten('gemaeht'), box, el('p.matt', 'In der Nachricht stehen Name, Größe und Ort jeder angehakten Fläche. Der Link darin bringt auch die Grenzen, die Hindernisse darauf und den Namen des Landwirts mit.')],
    [['Liste senden', schicke, 'haupt'], ['Auf der Karte zeigen', () => { const l = angehakt().map((e) => e.feld), t = tag; zeigeAufKarte(`${wann()} gemäht`, l, `${wieViele(l.length)}, zusammen ${summeHa(l)}`, [['Zur Liste', () => gemaehtBlatt(t), 'haupt'], ['Fertig', schliesse]]); }]], { zu: wunschZu });
}
async function baueWendeText(liste, tag) {
  let link = null; for (const mitSteinen of [true, false]) link ??= await alsLink(packeGemaeht(liste, tag, bestand, profil.name, mitSteinen), ADRESSE); // zu lang: lieber ohne Hindernisse als ohne Link
  return wendeText(liste, tag, { von: profil.name, link, wem: (f) => besitzer(f)?.name });
}
// Beim Empfänger: Die Liste bleibt auf der Startseite, bis er sie weglegt.
const auftraege = () => speicher.lies('wenden', []), merkeAuftraege = (l) => speicher.setze('wenden', l);
const standVon = (a) => wendeStand(a, { fahrten: bestand.fahrten, felder: bestand.felder, geraete: maschinen().geraete });
const wendeKarten = () => auftraege().map((a) => [a, standVon(a)]).filter(([, l]) => l.length).map(([a, l]) => {
  const offen = l.filter((e) => !e.fertig).map((e) => e.feld);
  return knopf([el('b', offen.length ? `Zu wenden: ${wieViele(offen.length)}` : 'Alles gewendet'), el('span', `${offen.length ? `${summeHa(offen)}, gemäht` : 'Gemäht'} am ${tagText(a.tag)}${a.von ? ` von ${a.von}` : ''}`)], () => wendeBlatt(a.am), 'wunschkarte wenden');
});
function empfangeWenden(paket, punkte, titel) {
  const { wenden } = paket, dabei = wenden.felder.map((w) => [w, paket.felder.find((f) => f.id === w.id)]).filter(([, f]) => f);
  if (!dabei.length) { melde('In der Liste sind keine Flächen.', 6000); return; }
  const los = async () => {
    try { await uebernimm(mische(bestand, paket)); } catch { melde('Speichern hat nicht geklappt. Es wurde nichts geändert.', 6000); return; }
    const ids = wenden.felder.map((w) => (bestand.felder.find((f) => f.id === w.id) ?? bestand.felder.find((f) => kennungen(f).includes(w.id)))?.id);
    const alt = auftraege(), gleiche = (a) => a.von === paket.von && a.tag === wenden.tag, neu = { ...neuerAuftrag(paket, ids), ...(alt.some(gleiche) && { am: alt.find(gleiche).am, hand: alt.find(gleiche).hand }) }; // noch einmal geschickt: Abgehaktes bleibt
    merkeAuftraege([...alt.filter((a) => !gleiche(a)), neu]); behalte(); ton.gut(); schliesse(); ansicht(); wendeBlatt(neu.am);
  };
  zeige(titel, [el('p', `Gemäht am ${tagText(wenden.tag)}. ${dabei.length === 1 ? 'Diese Fläche muss' : 'Diese Flächen müssen'} gewendet werden:`),
    el('ul', dabei.map(([w, f]) => el('li', `${f.name}, ${hektar(qmVon(f))}${w.teil ? ', erst zum Teil gemäht' : ''}`))),
    punkte.length > 0 && [el('h3', 'Das kommt auf deiner Karte dazu'), el('ul', punkte.map((p) => el('li', p)))], el('p.matt', 'Deine eigenen Flächen und Hindernisse bleiben erhalten.')], [['Übernehmen', los, 'haupt'], ['Abbrechen', schliesse]]);
}
/** am: Zeitpunkt des Empfangs, daran erkennt man die Liste */
function wendeBlatt(am) {
  const a = auftraege().find((x) => x.am === am), box = el('div.gemaeht'); if (!a) return;
  const male = () => {
    const l = standVon(a), offen = l.filter((e) => !e.fertig).map((e) => e.feld);
    box.replaceChildren(el('p.gross', offen.length ? `Noch ${wieViele(offen.length)}, ${summeHa(offen)}` : 'Alles gewendet'), el('div.liste', l.map((e) => hakenZeile(e.feld, [besitzer(e.feld)?.name, hektar(qmVon(e.feld)), e.teil && 'erst zum Teil gemäht', e.fertig && 'gewendet'].filter(Boolean).join(' · '), e.fertig, () => { a.hand[e.feld.id] = !e.fertig; merkeAuftraege(auftraege().map((x) => x.am === am ? a : x)); merkePlan(hakeAb(plan(), e.feld.id, !e.fertig)); male(); box.querySelector(`[data-feld="${CSS.escape(e.feld.id)}"]`)?.focus({ preventScroll: true }); }))));
  };
  male();
  zeige(`Zu wenden${a.von ? `, von ${a.von}` : ''}`, [el('p', `Gemäht am ${tagText(a.tag)}.`), tippKasten('wenden'), box], [['Weg zur nächsten', () => { const n = naechste(standVon(a).filter((e) => !e.fertig).map((e) => ({ feld: e.feld, liste: am })), { p: meinOrt(), ohne: hierIds() }); if (n) wegBlatt(n.feld); else melde('Hier ist keine weitere Fläche offen.'); }, 'haupt'], ['Auf der Karte zeigen', () => {
    const l = standVon(a), offen = l.filter((e) => !e.fertig), f = (offen.length ? offen : l).map((e) => e.feld);
    zeigeAufKarte(offen.length ? 'Noch zu wenden' : 'Alles gewendet', f, `${wieViele(f.length)}, zusammen ${summeHa(f)}. Tippe auf eine Fläche, um dort loszufahren.`, [['Zur Liste', () => wendeBlatt(am), 'haupt'], ['Fertig', schliesse]]);
  }], ['Liste weglegen', () => { merkeAuftraege(auftraege().filter((x) => x.am !== am)); schliesse(); melde('Weggelegt. Die Flächen bleiben auf deiner Karte.', 4500); }]], { zu: wunschZu });
}

// ---- Was steht an? Nächste Fläche und der Weg dorthin ----
// Die Liste liegt im Local Storage, gerechnet wird in route.js. Offene Flächen aus einer Liste zum Wenden zählen von selbst mit.
const plan = () => speicher.lies('route', []), merkePlan = (l) => speicher.setze('route', l), planJetzt = () => planStand(plan(), bestand);
const offeneFlaechen = () => [...planJetzt().filter((e) => !e.fertig).map((e) => ({ feld: e.feld, liste: null })), ...auftraege().flatMap((a) => standVon(a).filter((e) => !e.fertig).map((e) => ({ feld: e.feld, liste: a.am })))];
let anstehend = []; // Stand beim letzten Zeichnen. Der Standort kommt zweimal je Sekunde, so oft muss niemand alle Fahrten durchrechnen.
/** Fläche unter den Füßen als Liste von Kennungen */
const hierIds = (p = meinOrt()) => p ? bestand.felder.filter((f) => inFlaeche(f, p)).map((f) => f.id) : [];
const erledige = (id, an) => { merkePlan(hakeAb(plan(), id, an)); merkeAuftraege(auftraege().map((a) => a.felder.some((f) => f.id === id) ? { ...a, hand: { ...a.hand, [id]: an } } : a)); };
const wegText = (f, { weg, wohin }) => [weg ? `${wieWeit(weg)} Luftlinie${wohin ? ` nach ${wohin}` : ''}` : weg === 0 && 'Du stehst drauf', besitzer(f)?.name, hektar(qmVon(f))].filter(Boolean).join(' · ');
/** Karte „Als Nächstes“, auf der Startseite und nach einer Fahrt. hier: Fläche, auf der man gerade ist */
function weiterKarte(n, hier = null) {
  return el('section.weiter', { 'aria-label': 'Als Nächstes', 'data-stand': `${n.feld.id}|${hier?.id ?? ''}` }, hier && el('small', `Du bist auf „${hier.name}“`), el('h3', 'Als Nächstes'), el('b', n.feld.name), el('span', wegText(n.feld, n)),
    el('div.tippreihe', knopf('Weg dorthin', () => wegBlatt(n.feld, n), 'haupt'), knopf('Ganze Liste', () => n.liste == null ? planBlatt() : wendeBlatt(n.liste), 'tippknopf')));
}
function weiterJetzt() { const p = meinOrt(), ohne = hierIds(p), n = naechste(anstehend, { p, ohne }); return n && weiterKarte(n, bestand.felder.find((f) => f.id === ohne[0])); }
/** Fester Platz auf der Startseite, damit die Karte kommen und gehen kann, wenn man auf eine andere Fläche fährt. null ohne offene Flächen */
function weiterPlatz() { anstehend = offeneFlaechen(); return anstehend.length ? el('div.weiterplatz', weiterJetzt()) : null; }
function frischeWeiter() {
  const platz = app.querySelector('.weiterplatz'); if (!platz) return; const alt = platz.firstChild, neu = weiterJetzt();
  if (alt?.dataset.stand !== neu?.dataset.stand) platz.replaceChildren(...[neu].filter(Boolean)); else if (neu) { const a = alt.querySelector('span'), t = neu.querySelector('span').textContent; if (a.textContent !== t) a.textContent = t; } // nur der Text, sonst träfe ein Tipp ins Leere
}
/** Nach der Fahrt: wohin jetzt? f: gerade befahrene Fläche. null, wenn nichts anstand */
function weiterNach(f, p) {
  const offen = offeneFlaechen(), stand3 = [...planJetzt(), ...auftraege().flatMap(standVon)]; if (!stand3.length) return null;
  const n = naechste(offen, { p, ohne: f ? [f.id] : [] }), halb = f && offen.some((e) => e.feld.id === f.id);
  if (!halb && !n) return f && stand3.some((e) => e.feld.id === f.id) ? el('p', 'Damit ist alles erledigt, was anstand.') : null;
  let fertig = false; const zeile = el('div.gemaeht'), male = () => zeile.replaceChildren(el('div.liste', hakenZeile(f, fertig ? 'Erledigt' : 'Steht noch als offen da. Fertig? Dann antippen.', fertig, () => { fertig = !fertig; erledige(f.id, fertig); male(); })));
  if (halb) male(); return el('div.weiterplatz', halb && zeile, n && weiterKarte(n));
}
/** Solange nichts ansteht, kurz zeigen, dass es das gibt */
function planEinladung() {
  if (bestand.felder.length < 2 || anstehend.length) return null; const l = planJetzt();
  return knopf([el('b', l.length ? 'Alles erledigt' : 'Was steht heute an?'), el('span', l.length ? 'Tippe hier, um neue Flächen einzuplanen.' : 'Such dir die Flächen aus. Die App sagt dir, welche als Nächstes kommt, und zeigt dir den Weg.')], () => l.length ? planWahl(true) : planBlatt(), 'wunschkarte');
}
/** Die Liste zum Abhaken. Ohne Liste geht es gleich ans Aussuchen. */
function planBlatt() {
  if (!planJetzt().length) return planWahl();
  const box = el('div.gemaeht'), p = meinOrt();
  const male = () => {
    const l = planJetzt(), offen = l.filter((e) => !e.fertig), dran = naechste(offen.map((e) => ({ feld: e.feld, liste: null })), { p, ohne: hierIds(p) })?.feld.id;
    box.replaceChildren(el('p.gross', offen.length ? `Noch ${wieViele(offen.length)}, ${summeHa(offen.map((e) => e.feld))}` : 'Alles erledigt'), el('div.liste', l.map((e) => hakenZeile(e.feld, [e.fertig ? 'Erledigt' : e.feld.id === dran && 'Als Nächstes', wegText(e.feld, lageVon(e.feld, p))].filter(Boolean).join(' · '), e.fertig, () => { erledige(e.feld.id, !e.fertig); male(); box.querySelector(`[data-feld="${CSS.escape(e.feld.id)}"]`)?.focus({ preventScroll: true }); }))));
  };
  male();
  zeige('Was steht an?', [tippKasten('route'), box], [['Weg zur nächsten', () => { const n = naechste(planJetzt().filter((e) => !e.fertig).map((e) => ({ feld: e.feld, liste: null })), { p: meinOrt(), ohne: hierIds() }); if (n) wegBlatt(n.feld); else melde('Es steht keine weitere Fläche an.'); }, 'haupt'], ['Flächen ändern', () => planWahl()], ['Liste leeren', () => { merkePlan([]); schliesse(); melde('Die Liste ist leer. Deine Flächen bleiben auf der Karte.', 4500); }]], { zu: wunschZu });
}
/** Aussuchen: Die Reihenfolge beim Antippen ist die Reihenfolge beim Fahren. neu: von vorn anfangen */
function planWahl(neu = false) {
  if (!bestand.felder.length) { melde('Trag zuerst eine Fläche auf der Karte ein.'); return; }
  if (neu) merkePlan([]);
  const p = meinOrt(), box = el('div.gemaeht'), felder = sortiert(bestand.felder, p).map(([f]) => f);
  const male = (fokus) => {
    const l = plan().filter((e) => felder.some((f) => f.id === e.id));
    box.replaceChildren(el('p.gross', l.length ? `${wieViele(l.length)} ausgewählt` : 'Noch nichts ausgewählt'), el('div.liste', felder.map((f) => { const i = l.findIndex((e) => e.id === f.id); return hakenZeile(f, wegText(f, lageVon(f, p)), i >= 0, () => { merkePlan(waehle(plan(), f.id)); male(f.id); }, i + 1); })),
      ...(l.length > 2 ? [knopf('Nach kurzen Wegen ordnen', () => { merkePlan(kurzeWege(plan(), bestand.felder, p)); male(); melde(p ? 'Geordnet, die nächstgelegene zuerst.' : 'Geordnet, ab der ersten Fläche.'); }, 'tippknopf')] : []));
    if (fokus) box.querySelector(`[data-feld="${CSS.escape(fokus)}"]`)?.focus({ preventScroll: true });
  };
  male();
  zeige('Welche Flächen stehen an?', [tippKasten('routeWahl'), box], [['Fertig', () => { if (plan().length) planBlatt(); else schliesse(); }, 'haupt']], { zu: wunschZu });
}
/** Der Weg zu einer Fläche. Die Karten-App fährt vom jetzigen Ort los, deshalb braucht es hier keinen Standort. lage: bekannte Entfernung, falls gerade keine Ortung läuft */
function wegBlatt(f, lage = null) {
  const hier = meinOrt(), l = hier || !lage ? lageVon(f, hier) : lage, a = wegAdressen(f), iphone = umgebung().system === 'iphone';
  const link = (text, adresse, klasse) => el(`a.${klasse}`, { href: adresse, target: '_blank', rel: 'noopener', onclick: () => { ton.tipp(); setTimeout(() => angekommen(f), 400); } }, text); // das Blatt erst wechseln, wenn der Link schon offen ist
  zeige(`Weg zu „${f.name}“`, [el('p', wegText(f, l)), !navigator.onLine && el('p.offen', 'Du hast gerade kein Internet. Die Karten-App findet den Weg vielleicht nicht. „Auf meiner Karte zeigen“ geht immer.'), tippKasten('weg'),
    el('div.wege', iphone ? [link('Mit Apple Karten', a.apple, 'haupt'), link('Mit Google Maps', a.google, 'zweit')] : link('Weg in Google Maps öffnen', a.google, 'haupt'), knopf('Auf meiner Karte zeigen', () => zeigeAufKarte(f.name, [f], wegText(f, l), [['Weg dorthin', () => wegBlatt(f, l), 'haupt'], ['Fertig', schliesse]]), 'zweit')),
    el('p.matt', 'Die Karten-App plant für Autos und kennt nicht jeden Feldweg. Achte selbst auf enge Wege, niedrige Brücken und Gewichtsgrenzen.')], [], { zu: wunschZu });
}
function angekommen(f) {
  if (fahrt || !blatt.querySelector('.wege')) return;
  zeige(`Unterwegs zu „${f.name}“`, [el('p', 'Bist du da? Dann tippe auf „Losfahren“, damit dich die App vor Steinen warnt.'), el('p.matt', 'Solange die Karten-App offen ist, warnt Ackerlotse nicht.')], [['Losfahren', () => losfahren(), 'haupt'], ['Weg noch einmal öffnen', () => wegBlatt(f)]], { zu: wunschZu });
}

/** Android: Datei oder Nachricht kam über das Teilen-Menü, sw.js hat sie abgelegt. */
async function holeEingang() {
  if (!('caches' in window) || !await caches.has('ackerlotse-eingang')) return;
  const r = await (await caches.open('ackerlotse-eingang')).match('eingang'), text = await r?.text(); await caches.delete('ackerlotse-eingang');
  if (text != null) nimmAn(text);
}

// ---- Wünsche und Rückmeldungen ----
const wuensche = () => [...bestand.wuensche].sort((a, b) => b.am - a.am);
/** Startseite: neu schreiben und, getrennt davon, alles Gespeicherte */
const wunschKarte = () => {
  const n = nochOffen(bestand.wuensche).length;
  return el('section.wunschteil', knopf([el('b', 'Was wünschst du dir?'), el('span', 'Neue Ideen, Lob oder was dich stört')], () => wunschBlatt(), 'wunschkarte'),
    bestand.wuensche.length > 0 && knopf([el('b', 'Gespeicherte Rückmeldungen'), el('span', n ? `${n} noch nicht gesendet. Hier ansehen und senden.` : BRIEFKASTEN ? 'Alle gesendet' : 'Alle gesendet. Hier kannst du sie noch einmal senden.')], wuenscheBlatt, 'wunschkarte'));
};
/** Alles Gespeicherte. Text antippen zum Ändern, jeder Eintrag lässt sich direkt senden, auch noch einmal. */
function wuenscheBlatt() {
  const alle = wuensche(), offen = nochOffen(alle), fort = alle.filter((w) => w.geteilt); if (!alle.length) return wunschBlatt();
  const zeile = (w) => el('div.wunsch', knopf([el('b', w.text), el('small', `${wunschArt(w).name}, ${datum(w.am)}${w.wartet ? '. Geht raus, sobald Netz da ist.' : ''}`)], () => wunschBlatt(w), '', { 'aria-label': `Ändern: ${w.text.slice(0, 80)}` }), w.da ? el('span.angekommen', 'Angekommen') : knopf(w.geteilt ? 'Nochmal senden' : 'Senden', () => senden([w]), 'tippknopf', { 'aria-label': `${w.geteilt ? 'Nochmal senden' : 'Senden'}: ${w.text.slice(0, 80)}` }));
  zeige('Gespeicherte Rückmeldungen', [
    el('p.matt', 'Tippe auf einen Text, um ihn zu lesen oder zu ändern.'),
    offen.length > 0 && [el('h3', 'Noch nicht gesendet'), offen.map(zeile)],
    fort.length > 0 && [el('h3', 'Schon gesendet'), fort.map(zeile)],
  ], [...(offen.length > 1 ? [[`Alle ${offen.length} zusammen senden`, () => senden(offen), 'haupt']] : []), ['Neu schreiben', () => wunschBlatt()]], { zu: wunschZu });
}
/** Neu schreiben oder ändern. Jeder Buchstabe ist sofort gespeichert, damit beim Wechsel in eine andere App nichts verloren geht. */
function wunschBlatt(alt = null) {
  let w = alt ?? { id: neueId(), art: 'wunsch', text: '', am: Date.now(), version: VERSION, geteilt: null };
  const text = el('textarea', { rows: '5', maxlength: '2000', 'aria-label': 'Deine Rückmeldung' }), frage = () => { text.placeholder = wunschArt(w).frage; }; text.value = w.text; frage();
  const merke = (neu) => { w = { ...w, ...neu, geteilt: null, wartet: false, da: false }; if (w.text.trim()) setze('wuensche', w); else if (bestand.wuensche.some((x) => x.id === w.id)) entferne('wuensche', w.id); };
  text.addEventListener('input', () => merke({ text: text.value }));
  const wahlArt = el('div.wahl', { role: 'group', 'aria-label': 'Worum geht es?' }, Object.entries(WUNSCHARTEN).map(([k, a]) => { const b = knopf(a.name, () => { if (w.art === k) return; merke({ art: k }); frage(); for (const x of wahlArt.children) x.setAttribute('aria-pressed', x === b); }, '', { 'aria-pressed': w.art === k }); return b; }));
  const andere = bestand.wuensche.filter((x) => x.id !== w.id).length;
  const voll = (dann) => () => { if (w.text.trim()) dann(); else { melde('Schreib zuerst kurz auf, worum es geht.'); text.focus(); } };
  zeige(alt ? 'Deine Rückmeldung' : 'Was wünschst du dir?', [wahlArt, text, el('p.matt', 'Du kannst auch über das Mikrofon der Tastatur sprechen. Was du schreibst, bleibt gespeichert, bis du es löschst.'), BRIEFKASTEN && el('p.matt', '„Senden“ schickt es direkt an den Entwickler, mit deinem Vornamen, der Version und der Art des Geräts.'), andere > 0 && knopf(`Gespeicherte ansehen (${andere})`, wuenscheBlatt)],
    [['Senden', voll(() => senden([w])), 'haupt'], ['Für später merken', voll(() => { behalte(); ton.gut(); wuenscheBlatt(); melde('Gespeichert. Hier findest du es wieder.'); })], ...(alt ? [['Löschen', async () => { await entferne('wuensche', w.id); schliesse(); melde('Gelöscht'); }, 'rot']] : [])], { zu: wunschZu });
}
const wunschZu = () => { if (ort === 'start' && !fahrt) start(); };
const senden = (liste) => BRIEFKASTEN ? schickeDirekt('wuensche', liste) : sendeBlatt(liste);
/** Ein Tipp genügt. Ohne Netz bleibt es vorgemerkt und geht später von selbst raus. */
async function schickeDirekt(lager, liste) {
  blatt.zu = null; await setze(lager, ...liste.map((x) => ({ ...x, wartet: true, ...(lager === 'berichte' && { gesendet: null }) }))); behalte();
  schliesse(); wunschZu(); melde('Wird gesendet …', 30_000);
  const r = await leereAusgang(); if (r === 'nie') melde('Das ließ sich nicht senden. Es bleibt gespeichert.', 6000); else if (r === 'da') { ton.gut(); melde('Angekommen. Danke für deine Rückmeldung!', 4500); } else melde('Gerade klappt die Verbindung nicht. Die App sendet es später von selbst.', 6000);
}
let ausgang = null;
/** Schickt alles Vorgemerkte der Reihe nach. Läuft schon eine Runde, kommt danach noch eine. */
const leereAusgang = () => ausgang = (ausgang ?? Promise.resolve()).then(ausgangsRunde).catch(() => 'spaeter');
async function ausgangsRunde() {
  let ergebnis = 'da';
  for (const lager of ['wuensche', 'berichte']) for (const { id } of bestand[lager].filter((x) => x.wartet)) {
    const x = bestand[lager].find((y) => y.id === id); if (!x?.wartet) continue;
    const r = await sendePost(await (lager === 'berichte' ? berichtSendung : wunschSendung)(x, profil.name)); if (r === 'spaeter') return r;
    // Inzwischen geändert oder gelöscht? Dann gilt der neue Stand.
    if (bestand[lager].find((y) => y.id === id) !== x) continue;
    const jetzt = Date.now(); await setze(lager, { ...x, wartet: false, ...(r === 'da' && (lager === 'berichte' ? { gesendet: jetzt } : { geteilt: jetzt, da: true })) }); if (r === 'nie') ergebnis = r;
  }
  if (!blatt.firstChild) wunschZu();
  return ergebnis;
}
const wartetWas = () => BRIEFKASTEN && navigator.onLine && !document.hidden && [...bestand.wuensche, ...bestand.berichte].some((x) => x.wartet);
const nachsenden = () => { if (wartetWas()) leereAusgang(); };
addEventListener('online', nachsenden); document.addEventListener('visibilitychange', nachsenden);
/** Wege zum Verschicken. WhatsApp und Mail gehen auch, wenn das Teilen-Menü auf einem Gerät nichts tut. */
function sendeBlatt(liste) {
  const text = wunschText(liste, profil.name), wege = sendeWege(text);
  const weg = (name, tu) => knopf(name, async () => {
    const r = await tu(); if (r === 'abgebrochen') return;
    // Gelöschtes nicht zurückholen
    const da = liste.filter((w) => bestand.wuensche.some((x) => x.id === w.id)); await setze('wuensche', ...da.map((w) => ({ ...w, geteilt: Date.now() })));
    behalte(); schliesse(); wunschZu();
    melde({ kopiert: 'Der Text ist kopiert. Füge ihn in eine Nachricht ein.', geladen: 'Die Datei liegt jetzt in deinen Downloads.' }[r] ?? 'Danke! Nicht angekommen? Unter „Gespeicherte Rückmeldungen“ kannst du es noch einmal senden.', 6000);
  });
  const name = `ackerlotse-feedback-${zeitName()}.txt`;
  zeige(liste.length === 1 ? 'Rückmeldung senden' : `${liste.length} Rückmeldungen senden`, [
    el('p', 'Schick sie an den, von dem du die App hast.'),
    el('div.taten', wege.whatsapp && weg('WhatsApp', () => { window.open(wege.whatsapp, '_blank', 'noopener'); }), wege.mail && weg('Mail', () => { location.href = wege.mail; }),
      navigator.share && weg('Andere App', () => teileText(text, name, 'Ackerlotse-Feedback')), weg('Text kopieren', () => kopiereText(text, name, 'Ackerlotse-Feedback'))),
    el('h3', 'Das wird gesendet'), el('p.notiz', text),
  ], [['Zurück', wuenscheBlatt]], { zu: wunschZu });
}

// ---- Was ist neu ----
function neuesBlatt(eintraege = NEUES, titel = 'Was ist neu?') {
  zeige(titel, eintraege.map((n) => el('section.neues', el('h3', `Version ${n.version}`, el('span', datum(`${n.am}T12:00`))), el('ul', n.punkte.map((p) => el('li', p))))), [['Fertig', schliesse, 'haupt']]);
}

// ---- Einstellungen ----
function schalter(text, k, danach) { const b = knopf('', () => { stelle(k, !werte[k]); b.setAttribute('aria-checked', werte[k]); danach?.(); }, 'schalter', { role: 'switch', 'aria-checked': werte[k], 'aria-label': text }); return el('div.zeile', text, b); }
function zahl(text, k, min, max, schritt, einheit) {
  const a = el('output'), stell = (d) => { stelle(k, Math.round(Math.max(min, Math.min(max, werte[k] + d)) * 10) / 10); zeig(); }, zeig = () => { a.textContent = `${String(werte[k]).replace('.', ',')} ${einheit}`; }; zeig();
  return el('div.zeile', text, el('div.zahl', knopf('−', () => stell(-schritt), '', { 'aria-label': `${text} kleiner` }), a, knopf('+', () => stell(schritt), '', { 'aria-label': `${text} größer` })));
}
function einstellungen() {
  const such = knopf('Nach neuer Version suchen', async () => { such.disabled = true; such.textContent = 'Suche läuft …'; const r = await updates?.suche() ?? 'ohne'; such.textContent = { neu: 'Neue Version wird geladen', aktuell: 'Du hast die neueste Version', offline: 'Gerade kein Internet', ohne: 'Hier nicht möglich' }[r]; });
  const thema = el('div.wahl', { role: 'group', 'aria-label': 'Darstellung' }, [['auto', 'Wie Handy'], ['hell', 'Hell'], ['dunkel', 'Dunkel']].map(([w, t]) => knopf(t, () => { stelle('thema', w); faerbe(); for (const x of thema.children) x.setAttribute('aria-pressed', x.textContent === t); }, '', { 'aria-pressed': werte.thema === w })));
  const datei = el('input', { type: 'file', accept: '.json,.txt,application/json,text/plain', hidden: true, onchange: async () => { try { const text = await datei.files[0].text(); if (/^\s*\{[^[]*"typ":"austausch"/.test(text)) return empfange(text); const d = await spieleEin(text); if (d.profil) { profil = sauberesProfil(d.profil); speicher.setze('profil', profil); } uebernimmMaschinen(d.maschinen); schliesse(); ansicht(); karte.zeige(alles()); melde(`Eingelesen: ${d.felder.length} Flächen, ${anzahl(d.steine.length)}`); } catch (e) { melde(e instanceof SyntaxError ? 'Das ist keine Ackerlotse-Sicherung.' : e.message, 5000); } } });
  zeige('Einstellungen', [
    knopf('Name, Hof und Pferd', profilBlatt), knopf('Landwirte', landwirteBlatt),
    el('h3', 'Traktor und Geräte'), el('div.liste', knopf([el('b', gespannText()), el('span', geprueft() ? 'Ändern' : 'Maße prüfen')], geraeteBlatt)), el('p.matt', 'Mit Breite und Abständen weiß die App, wo dein Gerät arbeitet, nicht nur wo dein Handy ist.'),
    el('h3', 'Warnung'), zahl('Warnen ab', 'abstand', 10, 80, 5, 'm'), el('p.matt', 'Gemessen wird ab dem Gerät, nicht ab dem Handy. Bei schneller Fahrt warnt die App früher, mindestens 6 Sekunden vorher.'),
    schalter('Töne', 'ton'), schalter('Ansage mit Stimme', 'sprache', () => { if (!werte.sprache) window.speechSynthesis?.cancel(); }),
    el('h3', 'Losfahren'), schalter('Nachfragen, wenn du woanders stehst', 'ortsfrage'), el('p.matt', 'Die App vergleicht deinen Standort mit der Fläche, die du ausgewählt hast.'),
    el('h3', 'Hindernisse'), knopf('Eigene Kategorien', kategorienBlatt),
    el('h3', 'Standort'), standortZeile(einstellungen), el('h3', 'Mitteilungen'), mitteilungZeile(),
    el('h3', 'Hilfe und Hinweise'), knopf('Wie geht das?', hilfeBlatt), schalter('Hinweise zeigen', 'tipps', () => { if (!fahrt) ansicht(); }), el('p.matt', erklaerung), knopf('Alle Hinweise von vorn zeigen', () => { merker.vonVorn(); speicher.setze('schritteWeg', []); speicher.setze('ortsfrageOft', 0); stelle('ortsfrage', true); stelle('tipps', true); schliesse(); ansicht(); melde('Die Hinweise sind wieder da.'); }),
    el('h3', 'Darstellung'), thema,
    el('h3', 'App'), installHilfe(), knopf('Was ist neu?', () => neuesBlatt()), such, el('p.matt', `Version ${VERSION}. Neue Versionen lädt die App von selbst und startet nie während einer Fahrt neu.`),
    el('h3', 'Steine teilen'), el('p.matt', 'Bring zwei Handys auf denselben Stand, auch iPhone und Android.'), knopf('Steine und Flächen teilen', austauschBlatt), el('h3', 'Gemeinsamer Hof'), el('p.matt', 'Alle Handys auf dem Hof sehen dieselben Flächen und Hindernisse.'), knopf('Hof teilen', hofBlatt),
    el('h3', 'App teilen'), teilen(),
    el('h3', 'Wünsche und Feedback'), knopf(bestand.wuensche.length ? `Wünsche und Feedback (${bestand.wuensche.length})` : 'Etwas wünschen oder Feedback geben', wuenscheBlatt),
    el('h3', 'Fehlerberichte'), bestand.berichte.length ? el('div.liste', berichte().map(berichtZeile)) : el('p.matt', 'Noch keine. Tippe beim Fahren oder im Küchentest auf „Hat nicht geklappt“, dann hält die App die Messdaten fest.'),
    el('h3', 'Daten'), el('div.taten', knopf('Alles sichern', sichere), knopf('Sicherung einlesen', () => datei.click())), datei,
    el('p.matt', 'Flächen, Steine, Landwirte und Fahrten liegen nur auf diesem Gerät, bis du selbst etwas teilst. Beim gemeinsamen Hof liegen Flächen, Hindernisse und Landwirte zusätzlich verschlüsselt im Internet. Beim Luftbild sieht der Kartendienst des Landes, welchen Ausschnitt du lädst.'),
    el('h3', 'Quellen'), el('p.matt', 'Karte: © OpenStreetMap-Mitwirkende (ODbL), über Overture Maps. Feldgrenzen: Fields of The World 2025, Taylor Geospatial und Microsoft (CC BY 4.0), bearbeitet. Luftbild: © GeoBasis-DE / LVermGeoRP, dl-de/by-2-0.'),
  ], [['Fertig', schliesse, 'haupt']]);
}
function mitteilungZeile() {
  const box = el('div.recht'), neu = () => {
    const s = stand();
    box.replaceChildren(...(s === 'granted' ? [knopf('Mitteilung ausprobieren', async () => { if (!await teileMit('Ackerlotse', 'So sieht eine Mitteilung aus.', 'probe', true)) melde('Das hat nicht geklappt. Bitte die App einmal neu öffnen.'); })]
      : s !== 'fehlt' ? [mitteilungKnopf(neu, einstellungen)].flat()
        : [el('p.matt', 'Mitteilungen gehen auf dem iPhone erst, wenn die App auf dem Home-Bildschirm liegt.')]), el('p.matt', 'Lass die App beim Fahren offen, der Bildschirm bleibt an. Im Hintergrund bekommt eine Web-App kein GPS und kann nicht vor Steinen warnen.'));
  };
  neu(); return box;
}
async function sichere() {
  const name = `ackerlotse-${new Date().toISOString().slice(0, 10)}.json`, f = new File([sicherung({ profil, maschinen: maschinen() })], name, { type: 'application/json' });
  try { if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer:coarse)').matches) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const u = URL.createObjectURL(f), a = el('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10_000);
}
function installHilfe() {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return null;
  if (installieren) return knopf('App installieren', installiere);
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return el('p', apple ? 'Als App installieren: in Safari auf „Teilen“ tippen, dann „Zum Home-Bildschirm“.' : 'Als App installieren: im Menü des Browsers „App installieren“ wählen.');
}
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installieren = e; });
async function installiere() {
  const p = installieren; if (!p) return einstellungen();
  installieren = null; // jede Anfrage gilt nur einmal
  await p.prompt();
  if ((await p.userChoice).outcome !== 'accepted') return blatt.firstChild && einstellungen();
  if (umgebung().system === 'android' && !blatt.querySelector('.installiert')) symbolBlatt(false);
}
/** Android legt das Symbol oft nur zu den anderen Apps statt auf den Startbildschirm, und das erst nach einer Weile. */
function symbolBlatt(fertig) {
  zeige(fertig ? 'Die App ist installiert' : 'Die App wird installiert', el('div.installiert', el('p', fertig ? 'Ab jetzt öffnest du Ackerlotse über das Symbol, wie jede andere App. Deine Flächen und Steine sind schon drin.' : 'Das dauert bis zu einer Minute. Du musst nichts weiter tun.'), tippKasten('symbol')),
    [['Fertig', schliesse, 'haupt'], ['Symbol fehlt', () => hilfeBlatt('symbol')]]);
}
// Kommt auch, wenn über das Menü des Browsers installiert wurde. Eine Fahrt oder ein offenes Formular stört es nicht.
addEventListener('appinstalled', () => { installieren = null; if (umgebung().system === 'android' && !fahrt && (!blatt.firstChild || blatt.querySelector('.installiert'))) symbolBlatt(true); });

const hellesHandy = matchMedia('(prefers-color-scheme: light)');
function faerbe() { const hell = werte.thema === 'hell' || (werte.thema === 'auto' && hellesHandy.matches); document.documentElement.dataset.thema = hell ? 'hell' : 'dunkel'; if (karte) { karte.dunkel = !hell; if (fahrt || ort === 'karte') { himmel(hell ? '#e8eadd' : '#1a211f'); karte.neu(); } else if (app.firstChild) start(); } }
hellesHandy.addEventListener('change', faerbe);

// ---- Zurück-Taste: schließt erst Offenes und beendet nie aus Versehen eine Fahrt ----
// Dafür liegt immer ein eigener Eintrag „lotse“ obenauf. Auf der leeren Startseite ist er nach „Zurück“ verbraucht,
// deshalb legt ihn jedes Blatt und die Karte wieder an. Sonst ginge die App zu und das Blatt stünde beim nächsten Öffnen noch da.
// Ein Link mit Steinen (#s=…) gehört nicht in den Verlauf: merken, Adresse säubern, nach dem Laden annehmen.
const LINK = /^#(s|hof)=/, startLink = LINK.test(location.hash) ? location.href : null; let raeumt = false;
if (startLink) history.replaceState(null, '', location.pathname);
addEventListener('hashchange', () => { if (!LINK.test(location.hash)) return; const roh = location.href; raeumt = true; addEventListener('popstate', () => nimmAn(roh, true), { once: true }); history.back(); });
function sichereZurueck() { if (history.state !== 'lotse') history.pushState('lotse', ''); }
sichereZurueck();
addEventListener('popstate', (e) => {
  if (LINK.test(location.hash)) return; // Link in der offenen App, macht hashchange
  if (raeumt) { raeumt = false; return; }
  if (e.state === 'lotse') return; // vorwärts gewischt
  if (blatt.firstChild) schliesse(); else if (fahrt?.schliesseWahl()) { /* nur die Auswahl zu */ } else if (fahrt) melde('Die Fahrt läuft noch. Zum Aufhören „Fahrt beenden“ antippen.'); else if (zeichnung || modus) haus(); else if (ort === 'karte') start(); else { history.back(); return; }
  sichereZurueck();
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && blatt.firstChild) schliesse(); });

// ---- Start ----
faerbe();
beiFehler(() => melde('Speichern hat nicht geklappt. Ist der Gerätespeicher voll?', 6000));
const [daten, land] = await Promise.allSettled([ladeAlles(), Gebiet.lade()]);
gebiet = land.value ?? null;
karte = new Karte(document.getElementById('karte'), gebiet);
Object.assign(karte, { wem, beiTipp: tipp, beiZug: zieheEcke, beiBewegung: () => { folge = false; }, beiLuftFehler: () => { stelle('luftbild', false); karte.luftbild = false; if (navigator.onLine) melde('Das Luftbild ist gerade nicht erreichbar. Du siehst wieder die gezeichnete Karte.', 5000); if (!fahrt && !zeichnung && !modus && !blatt.firstChild) haus(); else if (!fahrt) karte.neu(); } });
faerbe(); start(); karte.zeige(alles(), [80, 20, 240, 20], 2);
if (gebiet && !bestand.felder.length) { karte.s = Math.max(karte.s, innerHeight / (gebiet.rahmen[3] - gebiet.rahmen[1])); karte.mitte = [2500, -100]; } // hochkant bildfüllend statt als schmaler Streifen
document.fonts?.ready.then(() => { if (ort === 'start' && !fahrt) start(); else karte.neu(); });
if (daten.status === 'rejected') melde('Die gespeicherten Daten lassen sich nicht öffnen. Im privaten Modus geht das nicht.', 8000);
else if (!gebiet) melde('Die Karte konnte nicht geladen werden. Bitte mit Internet neu öffnen.', 8000);
navigator.permissions?.query({ name: 'geolocation' }).then((p) => { const pruefe = () => { standortFrei = p.state === 'granted'; }; pruefe(); p.onchange = pruefe; if (standortFrei && !fahrt) hausOrtung(); }).catch(() => {});

const gesehen = speicher.lies('version', 0);
if (gesehen && gesehen < VERSION && seit(gesehen).length) neuesBlatt(seit(gesehen), 'Neu für dich');
else if (!gesehen && daten.status === 'fulfilled' && !bestand.felder.length && !bestand.steine.length) willkommen();
speicher.setze('version', VERSION);
wacheUpdates({ frei: () => !fahrt && !zeichnung && !modus && !blatt.firstChild, melde, geladen: () => teileMit('Neue Version von Ackerlotse', 'Sie ist geladen und startet beim nächsten Öffnen.', 'version') }).then((u) => { updates = u; }).catch(() => {});
if (daten.status === 'fulfilled') { richteHofEin({ zeige, schliesse, beschaeftigt, darf: () => !beschaeftigt() && !blatt.firstChild, name: () => profil.name, einfuegen: fuegeEin, karte: () => { if (ort !== 'karte') oeffneKarte(); if (bestand.felder.length) karte.zeige(alles()); }, ansicht: (alle) => { ansicht(); if (alle && bestand.felder.length) karte.zeige(alles()); } }); nachsenden(); holeEingang().catch(() => {}); if (startLink) nimmAn(startLink, true); }
