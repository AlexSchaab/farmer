// Blätter für Traktor und Geräte: auswählen, anlegen, ausmessen. Zu jedem Maß steht dabei, wo man misst und wofür die App es braucht.
import { neueId } from './db.js';
import { GERAETE, GRENZEN, GRUPPEN, inWorten, liesMeter, masse, meter, neuerTraktor, neuesGeraet, sauber, typ } from './geraete.js';
import { el, knopf, melde, speicher, ton, werte } from './kern.js';
import { skizze } from './skizze.js';
import { nachGebrauch, traktorFuer } from './startklar.js';

let hof = sauber(speicher.lies('maschinen', null), werte), zeige, schliesse, danach = () => {}, fest = false; // fest: Traktor von Hand gewählt, bis zur nächsten Fahrt
/** Blätter kommen aus app.js. beiWechsel(nurWahl): ein anderes Gerät (nurWahl) oder andere Maße gelten */
export function richteEin(was) { ({ zeige, schliesse, beiWechsel: danach } = was); }
export const maschinen = () => hof;
export const aktivesGeraet = () => hof.geraete.find((g) => g.id === hof.aktiv);
export const aktiveMasse = () => masse(hof.traktor, aktivesGeraet());
export const geprueft = () => hof.traktor.gemessen && aktivesGeraet().gemessen;
function sichere(neu, nurWahl = false) { hof = sauber(neu); speicher.setze('maschinen', hof); danach(nurWahl); }
const waehleGeraet = (id) => sichere({ ...hof, aktiv: id, faehrt: traktorFuer(hof, id, fest) }, true);
const waehleTraktor = (id) => { fest = true; sichere({ ...hof, faehrt: id }, true); };
/** Beim Losfahren: merkt sich, welches Gerät wann an welchem Traktor hing. Danach reicht der Tipp aufs Gerät. */
export function merkeGespann() { fest = false; hof = sauber({ ...hof, geraete: hof.geraete.map((g) => g.id === hof.aktiv ? { ...g, traktor: hof.faehrt, zuletzt: Date.now() } : g) }); speicher.setze('maschinen', hof); }
/** Womit gefahren wird, in Worten. Der Traktor steht nur dabei, wenn es mehrere gibt. */
export const gespannText = () => `${aktivesGeraet().name}, ${meter(aktivesGeraet().breite)}${hof.traktoren.length > 1 ? `, ${hof.traktor.name}` : ''}`;

/** Traktoren zum Antippen, null bei nur einem. tippe(): nach der Wahl */
export const traktorWahl = (tippe) => hof.traktoren.length > 1 && el('div.wer', { role: 'group', 'aria-label': 'Welcher Traktor?' }, hof.traktoren.map((t) => knopf(t.name, () => { waehleTraktor(t.id); tippe(); }, 'traktorchip', { 'aria-pressed': t.id === hof.faehrt })));
/** Alle Geräte als Bild, das zuletzt gefahrene zuerst. hier: Kennung des Geräts, das zuletzt auf dieser Fläche war. mehr: Kachel zum Anlegen */
export const geraetKacheln = (tippe, { hier = null, mehr = false } = {}) => el('div.gespann', { role: 'group', 'aria-label': 'Welches Gerät ist dran?' }, nachGebrauch(hof.geraete).map((g) => knopf([
  el('span.klein.skizze', { html: skizze(hof.traktoren.find((t) => t.id === g.traktor) ?? hof.traktor, g, 'alles'), 'aria-hidden': 'true' }), el('b', g.name), el('small', meter(g.breite)), g.id === hier && el('small.hier', 'zuletzt hier'),
], () => { waehleGeraet(g.id); tippe(); }, 'geraetkachel', { 'aria-pressed': g.id === hof.aktiv })), mehr && knopf([el('span.klein.plus', { 'aria-hidden': 'true' }, '+'), el('b', 'Gerät hinzufügen')], artenBlatt, 'geraetkachel'));
/** Schnelle Auswahl: Ein Tipp aufs Bild wählt und schließt. danach2(): nach der Wahl. fahrt: Während der Fahrt bleibt die Karte sichtbar und es gibt nichts anzulegen. */
export function geraetWahl({ danach2, fahrt = false, hier } = {}) {
  const fertig = () => { schliesse(); danach2?.(); };
  const kasten = zeige('Was ist gerade dran?', [traktorWahl(() => { danach2?.(); geraetWahl({ danach2, fahrt, hier }); }), geraetKacheln(fertig, { hier })], fahrt ? [] : [['Gerät hinzufügen', artenBlatt], ['Maße ansehen', geraeteBlatt]], { offen: fahrt });
  kasten.classList.add('geraetwahl');
}
/** Aus einer Sicherungsdatei */
export function uebernimmMaschinen(m) { if (m && typeof m === 'object') sichere(m); }

const bild = (g, was, t = hof.traktor) => el('div.skizze', { html: skizze(t, g, was) });
const kurz = (g) => `${meter(g.breite)}, ${g.lage === 'mitte' ? 'zwischen den Achsen' : g.lage}${g.gemessen ? '' : ', noch nicht gemessen'}`;

/** Übersicht: Womit fahre ich gerade? */
export function geraeteBlatt() {
  const g = aktivesGeraet(), m = aktiveMasse(), w = inWorten(m);
  zeige('Traktor und Geräte', [
    el('h3', 'Welches Gerät ist dran?'),
    el('div.geraete', { role: 'group', 'aria-label': 'Gerät wählen' }, hof.geraete.map((x) => el('div', { 'data-an': String(x.id === hof.aktiv) }, knopf([el('b', x.name), el('span', kurz(x))], () => { waehleGeraet(x.id); geraeteBlatt(); }, 'waehl', { 'aria-pressed': x.id === hof.aktiv }), knopf('Maße', () => geraetBlatt(x), 'aendern', { 'aria-label': `Maße von ${x.name} ändern` })))),
    el('p', 'Das GPS kennt nur den Ort deines Handys. Mit den Maßen rechnet die App aus, wo dein Gerät arbeitet. Dort merkt sie Steine, und davor warnt sie.'),
    bild(g, 'alles'), el('p.ergebnis', el('b', g.name), ` arbeitet ${w.laengs}, ${w.quer}.`),
    !geprueft() && el('p.offen', `Noch nicht nachgemessen: ${[!hof.traktor.gemessen && 'Traktor', !g.gemessen && g.name].filter(Boolean).join(' und ')}. Bis dahin rechnet die App mit üblichen oder früher eingestellten Werten.`),
    el('h3', hof.traktoren.length > 1 ? 'Welcher Traktor fährt?' : 'Traktor'),
    hof.traktoren.length > 1 ? el('div.geraete', { role: 'group', 'aria-label': 'Traktor wählen' }, hof.traktoren.map((t) => el('div', { 'data-an': String(t.id === hof.faehrt) }, knopf([el('b', t.name), el('span', t.gemessen ? 'Ausgemessen' : 'Noch nicht gemessen')], () => { waehleTraktor(t.id); geraeteBlatt(); }, 'waehl', { 'aria-pressed': t.id === hof.faehrt }), knopf('Maße', () => traktorBlatt(t), 'aendern', { 'aria-label': `Maße von ${t.name} ändern` }))))
      : el('div.liste', knopf([el('b', hof.traktor.name === 'Traktor' ? 'Traktor und Platz vom Handy' : hof.traktor.name), el('span', hof.traktor.gemessen ? 'Ändern' : 'Ausmessen')], () => traktorBlatt(hof.traktor))),
    knopf('Weiteren Traktor hinzufügen', () => traktorBlatt(neuerTraktor(neueId()), true)),
    el('p.matt', 'Jeden Traktor misst du nur einmal. Die App merkt sich, welches Gerät zuletzt an welchem Traktor hing.'),
  ], [['Fertig', schliesse, 'haupt'], ['Gerät hinzufügen', artenBlatt]]);
}
function artenBlatt() {
  zeige('Was für ein Gerät?', Object.entries(GRUPPEN).flatMap(([k, name]) => [el('h3', name), el('div.liste.arten-liste', GERAETE.filter((g) => g.gruppe === k).map((g) => knopf([el('b', g.name), el('span', g.auch)], () => geraetBlatt(neuesGeraet(g.id, neueId()), true))))]), [['Zurück', geraeteBlatt]]);
}

/**
 * Ein Maß: Buchstabe wie in der Zeichnung, Eingabe, dann wo man misst und warum.
 * seiten: Das Vorzeichen wird als links, Mitte oder rechts gewählt.
 */
function feld(zustand, k, grenzen, { z, name, wo, warum, seiten }, neu) {
  const [min, max] = seiten ? [0, grenzen[1]] : grenzen, zahl = () => seiten ? Math.abs(zustand[k]) : zustand[k];
  const text = () => (Math.round(zahl() * 100) / 100).toLocaleString('de-DE', { useGrouping: false }), fehl = el('p.fehl', { hidden: true, role: 'alert' });
  let richtung = Math.sign(zustand[k]) || 0;
  const eingabe = el('input', { type: 'text', inputmode: 'decimal', value: text(), 'aria-label': `${name} in Metern`, autocomplete: 'off', enterkeyhint: 'done' });
  const setz = (v) => { zustand[k] = Math.round((seiten ? v * richtung : v) * 100) / 100; neu(); };
  const pruefe = () => { const v = liesMeter(eingabe.value), gut = v != null && v >= min && v <= max; fehl.hidden = gut; if (!gut) fehl.textContent = `Bitte eine Zahl von ${meter(min)} bis ${meter(max)}, zum Beispiel ${meter(Math.min(max, 1.2))}.`; eingabe.setAttribute('aria-invalid', !gut); return gut ? v : null; };
  eingabe.addEventListener('input', () => { const v = pruefe(); if (v != null) setz(v); });
  eingabe.addEventListener('focus', () => eingabe.select()); eingabe.addEventListener('keydown', (e) => { if (e.key === 'Enter') eingabe.blur(); });
  const stell = (d) => { setz(Math.max(min, Math.min(max, zahl() + d))); eingabe.value = text(); pruefe(); };
  const zahlBox = el('div.masszahl', knopf('−', () => stell(-.1), '', { 'aria-label': `${name} kleiner` }), eingabe, el('span', 'm'), knopf('+', () => stell(.1), '', { 'aria-label': `${name} größer` }));
  const wahl = seiten && el('div.wahl', { role: 'group', 'aria-label': name }, [[-1, 'Links'], [0, 'Mittig'], [1, 'Rechts']].map(([r, t]) => knopf(t, () => {
    const v = Math.abs(zustand[k]) || seiten; richtung = r; setz(r ? v : 0); eingabe.value = text(); pruefe(); zeig();
  }, '', { 'data-r': r })));
  const zeig = () => { for (const b of wahl?.children ?? []) b.setAttribute('aria-pressed', +b.dataset.r === richtung); zahlBox.hidden = !!seiten && !richtung; };
  zeig();
  const kasten = el('section.massfeld', el('h3', el('i', z), name), wahl, zahlBox, fehl, el('p', el('b', 'So misst du: '), wo), el('p.matt', el('b', 'Wofür: '), warum));
  kasten.pruefe = () => { if (zahlBox.hidden || pruefe() != null) return true; eingabe.focus(); kasten.scrollIntoView({ block: 'center' }); return false; };
  return kasten;
}

function traktorBlatt(alt, istNeu = false) {
  const t = { ...alt }, G = GRENZEN.traktor, platz = el('div.skizze.fest');
  const name = el('input', { type: 'text', value: t.name === 'Traktor' ? '' : t.name, maxlength: '32', placeholder: 'Zum Beispiel Fendt 211', 'aria-label': 'Name des Traktors', autocomplete: 'off', enterkeyhint: 'done' });
  const speichere = () => {
    if (!felder.every((f) => f.pruefe())) return;
    const fertig = { ...t, name: name.value.trim() || (istNeu ? `Traktor ${hof.traktoren.length + 1}` : 'Traktor'), gemessen: true }; if (istNeu) fest = true;
    sichere({ ...hof, traktoren: istNeu ? [...hof.traktoren, fertig] : hof.traktoren.map((x) => x.id === t.id ? fertig : x), faehrt: istNeu ? t.id : hof.faehrt }); ton.gut(); melde(`„${fertig.name}“ gespeichert`); geraeteBlatt();
  };
  const loesche = () => zeige(`„${alt.name}“ löschen?`, el('p', 'Die Maße gehen verloren. Deine Geräte, Steine und Fahrten bleiben.'), [['Löschen', () => { sichere({ ...hof, traktoren: hof.traktoren.filter((x) => x.id !== t.id) }); melde('Gelöscht'); geraeteBlatt(); }, 'rot'], ['Behalten', () => traktorBlatt(alt)]]);
  const neu = () => { platz.innerHTML = skizze(t, null, 'traktor'); }; neu();
  const felder = [
    feld(t, 'vorn', G.vorn, { z: 'A', name: 'Handy bis vorn', wo: 'Vom Handy gerade nach vorn bis zu den Kupplungspunkten der Fronthydraulik. Ohne Fronthydraulik bis ganz vorn am Traktor.', warum: 'Hier beginnt jedes Gerät, das vorn hängt. Vor Masten und Löchern warnt die App ab der Traktorfront.' }, neu),
    feld(t, 'hinten', G.hinten, { z: 'B', name: 'Handy bis hinten', wo: 'Vom Handy gerade nach hinten bis zu den Kugeln der Unterlenker. Für gezogene Geräte zählt das Zugmaul, meist fast dieselbe Stelle.', warum: 'Hier beginnt jedes Gerät, das hinten hängt.' }, neu),
    feld(t, 'breite', G.breite, { z: 'C', name: 'Breite des Traktors', wo: 'Von Außenkante zu Außenkante der breitesten Reifen, mit Zwillingsreifen, wenn drauf.', warum: 'Masten, Löcher, Gräben oder Baumstümpfe treffen auch den Traktor selbst. Davor warnt die App über seine ganze Breite, auch wenn das Gerät daneben läuft.' }, neu),
    feld(t, 'handy', G.handy, { z: 'D', name: 'Handy neben der Mitte', seiten: .4, wo: 'Von der Mitte des Traktors, das ist die Mitte vom Lenkrad, zur Seite bis zum Handy. Links und rechts gelten in Fahrtrichtung.', warum: 'Sonst liegt alles um dieses Stück zu weit links oder rechts.' }, neu),
  ];
  zeige(istNeu ? 'Neuer Traktor' : 'Traktor ausmessen', [platz, el('label.eingabe', 'Name', name), el('p', 'Steck das Handy zuerst in seine feste Halterung. Alles wird von dort aus gemessen, waagerecht am Boden entlang. Auf 10 cm genau reicht.'), felder,
    el('p.matt', 'Sitzt das Handy später woanders, miss hier neu. Die Geräte bleiben, wie sie sind.'), !istNeu && hof.traktoren.length > 1 && knopf('Diesen Traktor löschen', loesche, 'rot')],
  [['Speichern', speichere, 'haupt'], ['Zurück', geraeteBlatt]]);
}

function geraetBlatt(alt, istNeu = false) {
  const g = { ...alt }, a = typ(g.typ), G = GRENZEN.geraet, platz = el('div.skizze.fest'), ergebnis = el('p.ergebnis', { 'aria-live': 'polite' }), box = el('div.massfelder');
  const name = el('input', { type: 'text', value: g.name, maxlength: '32', placeholder: 'Zum Beispiel Heckmulcher', 'aria-label': 'Name des Geräts', autocomplete: 'off', enterkeyhint: 'done' });
  const neu = () => { platz.innerHTML = skizze(hof.traktor, g, 'geraet'); const w = inWorten(masse(hof.traktor, g)); ergebnis.replaceChildren(el('b', 'Ergebnis: '), `Das Gerät arbeitet ${w.laengs}, ${w.quer}.`); };
  let felder = [];
  const baue = () => {
    const wo = { vorn: `Von den Kupplungspunkten vorn am Traktor nach vorn bis ${a.punkt}.`, hinten: g.gezogen ? `Vom Zugmaul nach hinten bis ${a.punkt}, bei gerade stehendem Gespann.` : `Von den Kugeln der Unterlenker nach hinten bis ${a.punkt}.`, mitte: `Vom Handy gerade nach vorn bis ${a.punkt}.` }[g.lage];
    felder = [
      feld(g, 'breite', G.breite, { z: 'A', name: a.wurf ? 'Breite des Geräts' : 'Arbeitsbreite', wo: a.wurf ? 'Das Gerät selbst an der breitesten Stelle, nicht die Streubreite.' : 'Von ganz links bis ganz rechts, so weit das Gerät wirklich arbeitet, ausgeklappt. Steht auch auf dem Typenschild oder in der Anleitung.', warum: a.wurf ? 'Nur was in dieser Breite liegt, kann das Gerät treffen. Davor wird gewarnt.' : 'Die App warnt nur vor Steinen in diesem Streifen, malt die Bahn so breit und rechnet damit die Hektar.' }, neu),
      feld(g, 'laenge', G.laenge, { z: 'B', name: g.lage === 'mitte' ? 'Vom Handy bis zum Gerät' : 'Vom Traktor bis zum Gerät', wo, warum: `Zusammen mit dem Traktormaß weiß die App, wie weit das Gerät ${g.lage === 'hinten' ? 'hinter' : 'vor'} dem Handy ist. Danach richten sich die Meter in der Warnung und der Platz jedes Steins, den du antippst.` }, neu),
      feld(g, 'seite', G.seite, { z: 'C', name: 'Seitlich versetzt', seiten: a.seite ?? 1, wo: 'Von der Mitte des Traktors bis zur Mitte des Geräts. Läuft es genau hinter oder vor dem Traktor, nimm „Mittig“.', warum: 'Ein seitliches Mähwerk oder ein Böschungsmulcher läuft neben dem Traktor. Ohne dieses Maß würde die App in der falschen Spur warnen.' }, neu),
      a.wurf && feld(g, 'wurf', G.wurf, { z: 'D', name: 'Streubreite', wo: 'Der Abstand von einer Fahrspur zur nächsten, wie du ihn am Gerät eingestellt hast.', warum: 'Damit rechnet die App die Hektar und malt die Bahn. Für die Warnung zählt die Breite des Geräts.' }, neu),
    ].filter(Boolean);
    box.replaceChildren(...felder); neu();
  };
  const wahl = (text, liste, ist, tippe) => { const w = el('div.wahl', { role: 'group', 'aria-label': text }, liste.map(([v, t]) => knopf(t, () => { tippe(v); for (const b of w.children) b.setAttribute('aria-pressed', b.dataset.v === String(v)); zugBox.hidden = g.lage !== 'hinten'; baue(); }, '', { 'data-v': v, 'aria-pressed': ist === v }))); return w; };
  const zugBox = el('div.massfeld', el('h3', 'Angebaut oder gezogen?'));
  const zug = wahl('Angebaut oder gezogen', [[false, 'Angebaut'], [true, 'Gezogen']], g.gezogen, (v) => { g.gezogen = v; });
  zugBox.append(zug, el('p.matt', 'Angebaut hängt fest an der Hydraulik. Gezogen läuft auf eigenen Rädern hinterher und schneidet in der Kurve ab. Das rechnet die App mit.'));
  const lage = el('section.massfeld', el('h3', 'Wo hängt das Gerät?'), wahl('Anbau', [['vorn', 'Vorn'], ['mitte', 'Dazwischen'], ['hinten', 'Hinten']], g.lage, (v) => { g.lage = v; if (v !== 'hinten') { g.gezogen = false; for (const b of zug.children) b.setAttribute('aria-pressed', b.dataset.v === 'false'); } }), el('p.matt', '„Dazwischen“ heißt unter dem Traktor, zwischen Vorder- und Hinterachse.'));
  zugBox.hidden = g.lage !== 'hinten'; baue();
  const speichere = () => {
    if (!felder.every((f) => f.pruefe())) return;
    const fertig = { ...g, name: name.value.trim() || a.name, gemessen: true }, da = hof.geraete.some((x) => x.id === g.id);
    sichere({ ...hof, geraete: da ? hof.geraete.map((x) => x.id === g.id ? fertig : x) : [...hof.geraete, fertig], aktiv: istNeu ? g.id : hof.aktiv }); ton.gut(); melde(`„${fertig.name}“ gespeichert`); geraeteBlatt();
  };
  const loesche = () => zeige(`„${alt.name}“ löschen?`, el('p', 'Die Maße gehen verloren. Deine Steine und Fahrten bleiben.'), [['Löschen', () => { sichere({ ...hof, geraete: hof.geraete.filter((x) => x.id !== g.id) }); melde('Gelöscht'); geraeteBlatt(); }, 'rot'], ['Behalten', () => geraetBlatt(alt)]]);
  zeige(istNeu ? a.name : 'Gerät ausmessen', [platz, ergebnis, el('p', istNeu ? 'Eingetragen sind übliche Werte. Bitte miss nach, jedes Gerät ist etwas anders.' : `Art: ${a.name}. ${g.gemessen ? '' : 'Diese Werte sind noch nicht nachgemessen.'}`), el('label.eingabe', 'Name', name), lage, zugBox, box, !istNeu && hof.geraete.length > 1 && knopf('Dieses Gerät löschen', loesche, 'rot')],
    [['Speichern', speichere, 'haupt'], istNeu ? ['Zurück', artenBlatt] : ['Zurück', geraeteBlatt]]);
}
