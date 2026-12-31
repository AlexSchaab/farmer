// Blätter für Traktor und Geräte: auswählen, anlegen, ausmessen. Zu jedem Maß steht dabei, wo man misst und wofür die App es braucht.
import { bestand, neueId } from './db.js';
import { angehaengt, GERAETE, gespannMasse, GRENZEN, GRUPPEN, HOECHSTENS, inWorten, liesMeter, masse, meter, namen, neuerTraktor, neuesGeraet, sauber, typ } from './geraete.js';
import { el, knopf, melde, speicher, ton, werte } from './kern.js';
import { skizze } from './skizze.js';
import { gespanne, kennung, nachGebrauch, traktorFuer } from './startklar.js';
import { tipp } from './tipps.js';

let hof = sauber(speicher.lies('maschinen', null), werte), zeige, schliesse, danach = () => {}, fest = false; // fest: Traktor von Hand gewählt, bis zur nächsten Fahrt
/** Blätter kommen aus app.js. beiWechsel(nurWahl): ein anderes Gerät (nurWahl) oder andere Maße gelten */
export function richteEin(was) { ({ zeige, schliesse, beiWechsel: danach } = was); }
export const maschinen = () => hof;
/** Alles, was gerade dran ist, von vorn nach hinten. Mindestens ein Gerät. */
export const dran = () => angehaengt(hof);
export const aktiveMasse = () => gespannMasse(hof.traktor, dran());
export const geprueft = () => hof.traktor.gemessen && dran().every((g) => g.gemessen);
const dranIds = () => [hof.aktiv, ...hof.dazu];
function sichere(neu, nurWahl = false) { hof = sauber(neu); speicher.setze('maschinen', hof); danach(nurWahl); }
const waehleGeraete = ([id, ...dazu]) => sichere({ ...hof, aktiv: id, dazu, faehrt: traktorFuer(hof, id, fest) }, true);
/** Ein Gerät dazuhängen oder abhängen. Der Traktor bleibt, er steht ja schon davor. false: Es war das letzte oder es sind schon zu viele. */
function haengeUm(id) {
  const da = dranIds(), neu = da.includes(id) ? da.filter((x) => x !== id) : [...da, id];
  if (!neu.length) { melde('Ein Gerät muss dran bleiben. Tippe zuerst das andere an.', 4000); return false; }
  if (neu.length > HOECHSTENS) { melde(`Mehr als ${HOECHSTENS} Geräte gehen nicht. Tippe eines an, um es abzuhängen.`, 4000); return false; }
  sichere({ ...hof, aktiv: neu[0], dazu: neu.slice(1) }, true); return true;
}
const waehleTraktor = (id) => { fest = true; sichere({ ...hof, faehrt: id }, true); };
/** Beim Losfahren: merkt sich, welches Gerät wann an welchem Traktor hing. Danach reicht der Tipp aufs Gerät. */
export function merkeGespann() { fest = false; hof = sauber({ ...hof, geraete: hof.geraete.map((g) => dranIds().includes(g.id) ? { ...g, traktor: hof.faehrt, zuletzt: Date.now() } : g) }); speicher.setze('maschinen', hof); }
const breiteText = (geraete) => geraete.length > 1 ? `zusammen ${meter(gespannMasse(hof.traktor, geraete).flaeche)}` : meter(geraete[0].breite);
/** Womit gefahren wird, in Worten. Der Traktor steht nur dabei, wenn es mehrere gibt. */
export const gespannText = () => `${namen(dran())}, ${breiteText(dran())}${hof.traktoren.length > 1 ? `, ${hof.traktor.name}` : ''}`;

/** Traktoren zum Antippen, null bei nur einem. tippe(): nach der Wahl */
export const traktorWahl = (tippe) => hof.traktoren.length > 1 && el('div.wer', { role: 'group', 'aria-label': 'Welcher Traktor?' }, hof.traktoren.map((t) => knopf(t.name, () => { waehleTraktor(t.id); tippe(); }, 'traktorchip', { 'aria-pressed': t.id === hof.faehrt })));
/** Was es zur Auswahl gibt, als Listen von Geräten: jedes einzeln, dazu was schon einmal zusammen dran war oder es gerade ist. Zuletzt Gefahrenes zuerst. */
function auswahl() {
  const mehrere = gespanne(bestand.fahrten, hof.geraete), jetzt = dranIds(); if (jetzt.length > 1 && !mehrere.some((x) => kennung(x.ids) === kennung(jetzt))) mehrere.unshift({ ids: jetzt, zuletzt: Infinity });
  return nachGebrauch([...mehrere, ...hof.geraete.map((g) => ({ ids: [g.id], zuletzt: g.zuletzt }))]);
}
/** Alles als Bild, ein Tipp wählt. hier: Kennung dessen, was zuletzt auf dieser Fläche war. mehr: Kachel zum Anlegen */
export const geraetKacheln = (tippe, { hier = null, mehr = false } = {}) => el('div.gespann', { role: 'group', 'aria-label': 'Welches Gerät ist dran?' }, auswahl().map(({ ids }) => {
  const gs = angehaengt({ ...hof, aktiv: ids[0], dazu: ids.slice(1) });
  return knopf([
    el('span.klein.skizze', { html: skizze(hof.traktoren.find((t) => t.id === gs[0].traktor) ?? hof.traktor, gs, 'alles'), 'aria-hidden': 'true' }), el('b', namen(gs)), el('small', breiteText(gs)), kennung(ids) === hier && el('small.hier', 'zuletzt hier'),
  ], () => { waehleGeraete(ids); tippe(); }, `geraetkachel${ids.length > 1 ? ' mehrere' : ''}`, { 'aria-pressed': kennung(ids) === kennung(dranIds()) });
}), mehr && knopf([el('span.klein.plus', { 'aria-hidden': 'true' }, '+'), el('b', 'Gerät hinzufügen')], () => artenBlatt(), 'geraetkachel'));
/** Schnelle Auswahl: Ein Tipp aufs Bild wählt und schließt. danach2(): nach der Wahl. fahrt: Während der Fahrt bleibt die Karte sichtbar und es gibt nichts anzulegen. */
export function geraetWahl({ danach2, fahrt = false, hier } = {}) {
  const fertig = () => { schliesse(); danach2?.(); }, mehrere = hof.geraete.length > 1 || !fahrt ? [['Mehrere anhängen', () => anhaengeBlatt({ danach2, fahrt })]] : [];
  const kasten = zeige('Was ist gerade dran?', [traktorWahl(() => { danach2?.(); geraetWahl({ danach2, fahrt, hier }); }), geraetKacheln(fertig, { hier })], fahrt ? mehrere : [...mehrere, ['Gerät hinzufügen', () => artenBlatt()], ['Maße ansehen', geraeteBlatt]], { offen: fahrt });
  kasten.classList.add('geraetwahl');
}
/** Mehrere Geräte zugleich: Jeder Tipp hängt eines an oder ab und gilt sofort. danach2(): nach jeder Änderung. fahrt: wie bei geraetWahl() */
export function anhaengeBlatt({ danach2, fahrt = false } = {}) {
  const platz = el('div.skizze'), ergebnis = el('p.ergebnis', { 'aria-live': 'polite' }), rat = el('p.offen', { hidden: true });
  const zeilen = hof.geraete.map((g) => [g, knopf([el('i', { 'aria-hidden': 'true' }), el('span', el('b', g.name), el('small', kurz(g)))], () => { if (haengeUm(g.id)) { ton.tipp(); neu(); danach2?.(); } }, 'anhaengen')]);
  const neu = () => {
    const gs = dran(), hinten = gs.filter((g) => g.lage === 'hinten'), offen = gs.filter((g) => !g.gemessen);
    for (const [g, k] of zeilen) k.setAttribute('aria-pressed', gs.some((x) => x.id === g.id));
    platz.innerHTML = skizze(hof.traktor, gs, 'alles');
    ergebnis.replaceChildren(el('b', gs.length > 1 ? `${gs.length} Geräte dran: ` : 'Dran ist: '), `${namen(gs)}, ${breiteText(gs)}.`);
    const hinweise = [hinten.length > 1 && 'Es hängen mehrere Geräte hinten. Miss bei jedem ab dem Traktor, nicht ab dem Gerät davor.', offen.length > 0 && `Noch nicht nachgemessen: ${offen.map((g) => g.name).join(' und ')}. Miss vor der Fahrt nach, damit die Warnung stimmt.`].filter(Boolean);
    rat.hidden = !hinweise.length; rat.textContent = hinweise.join(' ');
  };
  neu();
  const kasten = zeige('Was hängt alles dran?', [!fahrt && tipp('anhaengen'), el('div.anhaengeliste', { role: 'group', 'aria-label': 'Geräte an- und abhängen' }, zeilen.map(([, k]) => k)), hof.geraete.length < 2 && el('p', 'Du hast erst ein Gerät angelegt. Leg das zweite an, dann kannst du beide anhängen.'), platz, ergebnis, rat],
    [['Fertig', schliesse, 'haupt'], ...(fahrt ? [] : [['Neues Gerät anlegen', () => artenBlatt(true)]])], { offen: fahrt });
  kasten.classList.add('geraetwahl');
}
/** Aus einer Sicherungsdatei */
export function uebernimmMaschinen(m) { if (m && typeof m === 'object') sichere(m); }

const kurz = (g) => `${meter(g.breite)}, ${g.lage === 'mitte' ? 'zwischen den Achsen' : g.lage}${g.gemessen ? '' : ', noch nicht gemessen'}`;

/** Übersicht: Womit fahre ich gerade? */
export function geraeteBlatt() {
  const gs = dran(), an = (x) => dranIds().includes(x.id);
  zeige('Traktor und Geräte', [
    el('h3', 'Was ist dran?'),
    el('div.geraete', { role: 'group', 'aria-label': 'Gerät wählen' }, hof.geraete.map((x) => el('div', { 'data-an': String(an(x)) }, knopf([el('b', x.name), el('span', kurz(x))], () => { waehleGeraete([x.id]); geraeteBlatt(); }, 'waehl', { 'aria-pressed': an(x) }), knopf('Maße', () => geraetBlatt(x), 'aendern', { 'aria-label': `Maße von ${x.name} ändern` })))),
    knopf('Mehrere gleichzeitig anhängen', () => anhaengeBlatt()),
    el('p', 'Das GPS kennt nur den Ort deines Handys. Mit den Maßen rechnet die App aus, wo jedes Gerät arbeitet. Dort merkt sie Steine, und davor warnt sie.'),
    el('div.skizze', { html: skizze(hof.traktor, gs, 'alles') }), gs.map((g) => { const w = inWorten(masse(hof.traktor, g)); return el('p.ergebnis', el('b', g.name), ` arbeitet ${w.laengs}, ${w.quer}.`); }),
    !geprueft() && el('p.offen', `Noch nicht nachgemessen: ${[!hof.traktor.gemessen && 'Traktor', ...gs.map((g) => !g.gemessen && g.name)].filter(Boolean).join(' und ')}. Bis dahin rechnet die App mit üblichen oder früher eingestellten Werten.`),
    el('h3', hof.traktoren.length > 1 ? 'Welcher Traktor fährt?' : 'Traktor'),
    hof.traktoren.length > 1 ? el('div.geraete', { role: 'group', 'aria-label': 'Traktor wählen' }, hof.traktoren.map((t) => el('div', { 'data-an': String(t.id === hof.faehrt) }, knopf([el('b', t.name), el('span', t.gemessen ? 'Ausgemessen' : 'Noch nicht gemessen')], () => { waehleTraktor(t.id); geraeteBlatt(); }, 'waehl', { 'aria-pressed': t.id === hof.faehrt }), knopf('Maße', () => traktorBlatt(t), 'aendern', { 'aria-label': `Maße von ${t.name} ändern` }))))
      : el('div.liste', knopf([el('b', hof.traktor.name === 'Traktor' ? 'Traktor und Platz vom Handy' : hof.traktor.name), el('span', hof.traktor.gemessen ? 'Ändern' : 'Ausmessen')], () => traktorBlatt(hof.traktor))),
    knopf('Weiteren Traktor hinzufügen', () => traktorBlatt(neuerTraktor(neueId()), true)),
    el('p.matt', 'Jeden Traktor misst du nur einmal. Die App merkt sich, welches Gerät zuletzt an welchem Traktor hing.'),
  ], [['Fertig', schliesse, 'haupt'], ['Gerät hinzufügen', () => artenBlatt()]]);
}
/** dazu: Das neue Gerät kommt zu dem, was schon dran ist */
function artenBlatt(dazu = false) {
  zeige('Was für ein Gerät?', Object.entries(GRUPPEN).flatMap(([k, name]) => [el('h3', name), el('div.liste.arten-liste', GERAETE.filter((g) => g.gruppe === k).map((g) => knopf([el('b', g.name), el('span', g.auch)], () => geraetBlatt(neuesGeraet(g.id, neueId()), true, dazu))))]), [['Zurück', dazu ? () => anhaengeBlatt() : geraeteBlatt]]);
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
  const neu = () => { platz.innerHTML = skizze(t, [], 'traktor'); }; neu();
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

function geraetBlatt(alt, istNeu = false, dazu = false) {
  const g = { ...alt }, a = typ(g.typ), G = GRENZEN.geraet, platz = el('div.skizze.fest'), ergebnis = el('p.ergebnis', { 'aria-live': 'polite' }), box = el('div.massfelder');
  const name = el('input', { type: 'text', value: g.name, maxlength: '32', placeholder: 'Zum Beispiel Heckmulcher', 'aria-label': 'Name des Geräts', autocomplete: 'off', enterkeyhint: 'done' });
  const neu = () => { platz.innerHTML = skizze(hof.traktor, [g], 'geraet'); const w = inWorten(masse(hof.traktor, g)); ergebnis.replaceChildren(el('b', 'Ergebnis: '), `Das Gerät arbeitet ${w.laengs}, ${w.quer}.`); };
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
    sichere({ ...hof, geraete: da ? hof.geraete.map((x) => x.id === g.id ? fertig : x) : [...hof.geraete, fertig], ...(istNeu && (dazu && hof.dazu.length + 1 < HOECHSTENS ? { dazu: [...hof.dazu, g.id] } : !dazu && { aktiv: g.id, dazu: [] })) }); ton.gut(); melde(`„${fertig.name}“ gespeichert`); if (dazu) anhaengeBlatt(); else geraeteBlatt();
  };
  const loesche = () => zeige(`„${alt.name}“ löschen?`, el('p', 'Die Maße gehen verloren. Deine Steine und Fahrten bleiben.'), [['Löschen', () => { sichere({ ...hof, geraete: hof.geraete.filter((x) => x.id !== g.id) }); melde('Gelöscht'); geraeteBlatt(); }, 'rot'], ['Behalten', () => geraetBlatt(alt)]]);
  zeige(istNeu ? a.name : 'Gerät ausmessen', [platz, ergebnis, el('p', istNeu ? 'Eingetragen sind übliche Werte. Bitte miss nach, jedes Gerät ist etwas anders.' : `Art: ${a.name}. ${g.gemessen ? '' : 'Diese Werte sind noch nicht nachgemessen.'}`), el('label.eingabe', 'Name', name), lage, zugBox, box, !istNeu && hof.geraete.length > 1 && knopf('Dieses Gerät löschen', loesche, 'rot')],
    [['Speichern', speichere, 'haupt'], istNeu ? ['Zurück', () => artenBlatt(dazu)] : ['Zurück', geraeteBlatt]]);
}
