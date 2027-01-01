// Eine Fahrt: Ort lesen, vor Steinen warnen, Steine merken, Fläche erkennen, Bahn zeichnen.
import { UEBUNG, uebungsStufe } from './anleitung.js';
import { art, auswahl, katVon, warnName } from './arten.js';
import { bestand, neueId, setze, entferne } from './db.js';
import { daneben, Erkennung } from './erkennung.js';
import { besitzer } from './landwirte.js';
import { drehung, hektar, inFlaeche, weite } from './geo.js';
import { geraetOrt, getan, meter, Nachlauf, namen, rat, versetzt } from './geraete.js';
import { el, knopf, melde, sprich, ton, wachBleiben, werte } from './kern.js';
import { artKacheln } from './artwahl.js';
import { teileMit } from './mitteilung.js';
import { merker, nieKnopf, tipp } from './tipps.js';
import { Warner } from './warner.js';

const TEST = { werke: [{ versatz: 0, seite: 0, breite: 8, flaeche: 8 }], flaeche: 8, aussen: { seite: 0, breite: 8 }, abstand: 12, sekunden: 0 };
const REAKTION = 1; // s: So lange braucht man vom Rumms bis zum Tipp
const GLEICH = 2.5; // m: Näher beieinander gilt als derselbe Stein

const mitte = (orte) => ({ x: orte.reduce((s, o) => s + o.x, 0) / orte.length, y: orte.reduce((s, o) => s + o.y, 0) / orte.length });

/**
 * quelle: Ortung mit lage() und stopp(). test: null, 'schritte' oder 'lenken'.
 * protokoll: schreibt mit, was passiert. beiFehlschlag(): „Hat nicht geklappt“ angetippt
 * beiVerboten(): auf „Standort erlauben“ getippt
 * landwirt: Landwirt, für den gefahren wird, null für den eigenen Hof. Gewarnt wird immer vor allem, egal wem die Fläche gehört.
 * auto: Niemand hat den Landwirt ausgewählt. Dann folgt er der Fläche, am Ende zählt die mit den meisten gefahrenen Metern.
 * geraete, masse: alles, was dran ist, und gespannMasse() dazu, siehe geraete.js. Gilt für die ganze Fahrt, setzeGeraete() berichtigt eine falsche Wahl.
 * beiGeraet(): im Stand auf das Gerät getippt. beiRollt(): Der Schlepper fährt an
 * ziel: vor der Fahrt gewählte Fläche. beiFern({ weg, auf }): Der Standort passt nicht dazu. beiDa(): Er passt.
 * danach(Kennungen, Ort): Name der Fläche, die nach den schon befahrenen ansteht, oder null
 * beiFeld(feld): auf eine eingetragene Fläche gefahren. beiVorschlag(v), beiRunde(ring): neue Fläche erkannt. beiEnde(bilanz)
 */
export class Fahrt {
  constructor({ karte, quelle, test = null, feld = null, landwirt = null, vorschlag, beiFeld, beiVorschlag, beiRunde, beiEnde, protokoll, beiFehlschlag, beiVerboten, geraete = [], masse = null, ziel = null, beiFern, beiDa, auto = false, beiGeraet, beiRollt, danach }) {
    Object.assign(this, { karte, quelle, test, feld, landwirt, beiFeld, beiEnde, beiVorschlag, beiRunde, protokoll, beiFehlschlag, beiVerboten, geraete, ziel, beiFern, beiDa, auto, beiGeraet, beiRollt, danach, masse: test ? TEST : masse });
    this.auf = new Map(); this.getan = geraete.length ? getan(geraete) : 'befahren';
    this.warner = new Warner(); this.weg = []; this.leereBahnen(); this.meter = 0; this.gemerkt = 0; this.lupe = 1; this.strecke = null; this.warnung = null; this.letzteSprache = 0;
    this.id = neueId(); this.start = Date.now(); this.gesichert = Date.now();
    this.erkennung = new Erkennung({ felder: () => bestand.felder, vorschlag, breite: this.masse.aussen.breite });
    this.erkennung.feld = feld;
    this.baue(); wachBleiben(true);
    karte.gesperrt = true; karte.male = null;
    this.takt = setInterval(() => this.rechne(), 200);
    const bild = (zeit) => { if (this.aus) return; this.bild = requestAnimationFrame(bild); if (zeit - (this.vorher ?? 0) < 30) return; const d = Math.min(200, zeit - (this.vorher ?? zeit)); this.vorher = zeit; this.zeichne(zeit, d); };
    this.bild = requestAnimationFrame(bild);
  }
  get werte() { return this.test ? TEST : { ...this.masse, abstand: werte.abstand, sekunden: 6 }; }
  /** Teststeine gibt es nur im Küchentest, echte Steine immer. */
  get steine() { return this.test ? bestand.steine : bestand.steine.filter((s) => !s.test); }

  /** Je Gerät eine Bahn und ein Nachlauf, in der Reihenfolge von masse.werke */
  leereBahnen() { this.nachlauf = this.masse.werke.map(() => new Nachlauf()); this.bahnen = this.masse.werke.map((w) => ({ weg: [], breite: w.flaeche })); }

  baue() {
    this.kopf = el('div.kopfzeile'); this.zahlen = el('div.zahlen');
    this.oben = el('div.anzeige', { role: 'status' }, this.kopf, this.zahlen);
    this.alarm = el('div.alarm', { hidden: true, role: 'alert' });
    this.steinKnopf = el('button.stein', { type: 'button', 'aria-label': 'Stein merken', onpointerdown: (e) => { e.preventDefault(); this.merke(); }, onkeydown: (e) => { if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this.merke(); } } }, el('b', 'STEIN'), el('small', 'hier antippen'));
    this.streckenKnopf = knopf('', () => this.schalteStrecke(), 'neben'); this.streckenText();
    this.anderesKnopf = knopf(['Etwas', el('br'), 'anderes'], () => this.waehle(), 'neben', { 'aria-haspopup': 'dialog' });
    this.zurueck = knopf('Rückgängig', () => this.nimmZurueck(), 'rueck'); this.zurueck.hidden = true;
    const lupe = (t, f, l) => knopf(t, () => { this.lupe = Math.max(.3, Math.min(3, this.lupe * f)); }, 'rund', { 'aria-label': l });
    this.amStein = knopf(['Ich stehe', el('br'), 'am Stein'], () => this.gleicheAb(), 'hilfsknopf'); this.amStein.hidden = true;
    this.hilfe = el(`div.hilfe${this.test === 'lenken' ? '.lenkt' : ''}`, this.amStein, knopf(['Hat nicht', el('br'), 'geklappt'], () => this.beiFehlschlag(), 'hilfsknopf'));
    this.sicht = el('div.fahrt', this.oben, this.alarm, this.bauePille(), this.baueLehrer(), el('div.lupe', lupe('+', 1.35, 'Näher'), lupe('−', 1 / 1.35, 'Weiter weg')), this.zurueck, this.hilfe,
      this.test === 'lenken' && this.steuerfeld(), el('div.werkzeug', el('div.stapel', this.anderesKnopf, this.streckenKnopf), this.steinKnopf, knopf(['Fahrt', el('br'), 'beenden'], () => this.ende(), 'neben')));
    document.getElementById('app').replaceChildren(this.sicht);
  }
  /** Womit fahre ich? Steht nur im Stand da: Zum Nachsehen vor dem ersten Meter und zum Ändern, falls das falsche Gerät gewählt war. */
  bauePille() {
    if (this.test) return null;
    this.pille = knopf('', () => this.beiGeraet(), 'pille', { 'aria-haspopup': 'dialog' }); this.pillenText(); return this.pille;
  }
  pillenText() { this.pille.replaceChildren(el('span', el('b', `${namen(this.geraete)}, ${meter(this.geraete.length > 1 ? this.masse.flaeche : this.geraete[0].breite)}`), el('small', this.geraete.every((g) => g.gemessen) ? this.geraete.length > 1 ? 'Sind die Geräte richtig?' : 'Ist das Gerät richtig?' : 'Maße noch nicht nachgemessen')), el('span', 'Ändern')); }
  zeigePille(l) {
    if (!this.pille) return;
    const jetzt = Date.now(), rollt = !this.ohneOrt && l?.tempo > 1; if (rollt || this.steht == null) this.steht = rollt ? jetzt : 0;
    if (rollt && !this.pille.hidden) this.beiRollt?.();
    this.pille.hidden = rollt || !!this.warnung || jetzt - this.steht < 4000;
  }
  /** Falsches Gerät gewählt: Bahn, Fläche und Warnung gelten rückwirkend für das richtige. Schon gemerkte Steine bleiben, wo sie sind. */
  setzeGeraete(geraete, masse) {
    if (this.aus || this.test) return;
    Object.assign(this, { geraete, masse, getan: getan(geraete), zahlenAlt: null }); this.leereBahnen(); this.schliesseWelches(); this.erkennung.breite = masse.aussen.breite;
    masse.werke.forEach((werk, n) => { this.bahnen[n].weg = this.weg.map((p, i) => { const w = geraetOrt({ x: p.x, y: p.y, kurs: p.kurslos ? null : p.kurs }, werk); return { x: w.x, y: w.y, kurs: w.kurs ?? 0, ...((p.neu || this.weg[i - 1]?.kurslos) && { neu: true }) }; }); });
    const art = geraete.map((g) => g.typ).join('+'); if (this.protokoll) this.protokoll.masse = { ...masse, art }; this.protokoll?.sag('geraet', { art }); this.pillenText();
    if (bestand.fahrten.some((f) => f.id === this.id)) this.sichere();
  }
  /** Führung: im Küchentest Schritt für Schritt, bei einer echten Fahrt nur im Stand, damit nichts vom Fahren ablenkt. */
  baueLehrer() {
    if (!this.test) return this.lehrer = tipp('fahrt', { verstanden: true, klasse: 'lehrer', danach: () => { this.lehrer = null; } });
    const stand = merker.zeige('uebung'); if (!stand) return null;
    this.stufe = 0; this.lehrText = el('div', { role: 'status' }); this.lehrTaten = el('div.tippreihe');
    const weg = () => { this.lehrer?.remove(); this.lehrer = null; };
    this.lehre = () => {
      const u = UEBUNG[this.stufe], fertig = this.stufe === 3; this.lehrText.replaceChildren(el('b', u.titel), el('p', u[this.test]));
      this.lehrTaten.replaceChildren(...[fertig && knopf('Weiter üben', weg, 'tippknopf'), fertig && knopf('Test beenden', () => this.ende(), 'tippknopf'), nieKnopf('uebung', stand, weg)].filter(Boolean)); this.lehrTaten.hidden = !this.lehrTaten.firstChild;
    };
    this.lehrer = el('section.tipp.lehrer', this.lehrText, this.lehrTaten); this.lehre(); return this.lehrer;
  }
  fuehre(l, w) {
    if (!this.lehrer) return;
    if (!this.test) { if (l.tempo > 1 || w.naechster) { this.lehrer.remove(); this.lehrer = null; } return; }
    const s = this.eigener && bestand.steine.find((x) => x.id === this.eigener), stufe = uebungsStufe(this.stufe, { weg: s ? weite([s.x, s.y], [l.x, l.y]) : null, warnt: !!s && w.naechster?.stein.id === s.id });
    if (stufe === this.stufe) return; this.stufe = stufe; if (stufe === 2) ton.gut(); this.lehre();
  }
  steuerfeld() {
    const punkt = el('i'), feld = el('div.steuer', { 'aria-label': 'Steuerfeld: nach oben fahren, zur Seite lenken' }, punkt); let id = null;
    const zug = (e) => { if (e.pointerId !== id) return; const r = feld.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = 1 - (e.clientY - r.top) / r.height * 2; const l = Math.max(1, Math.hypot(x, y)); x /= l; y /= l; punkt.style.transform = `translate(${x * 34}px,${-y * 34}px)`; this.quelle.steuere(Math.abs(y) < .12 ? (Math.abs(x) > .3 ? .3 : 0) : y, Math.abs(x) < .15 ? 0 : x); };
    const los = (e) => { if (e.pointerId !== id) return; id = null; punkt.style.transform = ''; this.quelle.steuere(0, 0); };
    feld.addEventListener('pointerdown', (e) => { id = e.pointerId; feld.setPointerCapture(id); zug(e); }); feld.addEventListener('pointermove', zug); feld.addEventListener('pointerup', los); feld.addEventListener('pointercancel', los);
    return feld;
  }

  // ---- Steine ----
  /** Küchentest: Schritte zählen wird mit der Zeit ungenau. Wer am Stein steht, stellt den Ort wieder richtig. */
  gleicheAb() {
    const l = this.quelle.lage(), s = this.steine.filter((x) => x.test && x.art !== 'strecke').map((x) => [weite([x.x, x.y], [l.x, l.y]), x]).sort((a, b) => a[0] - b[0])[0]; if (!s) return;
    this.quelle.anker([s[1].x, s[1].y]); this.warner.gesagt.add(s[1].id); this.gesprungen = true; this.protokoll?.sag('abgleich', { daneben: Math.round(s[0] * 10) / 10, stein: s[1].id });
    ton.gut(); melde(`Abgeglichen, die Position lag ${s[0].toFixed(1).replace('.', ',')} m daneben`);
  }
  /** Ort jedes Geräts, bei Bedarf so viele Sekunden zurückgerechnet */
  werkOrte(l, zurueck = 0) { if (l.kurs != null && zurueck) { const p = versetzt(l.x, l.y, l.kurs, -(l.tempo || 0) * zurueck, 0); l = { ...l, x: p[0], y: p[1] }; } return this.masse.werke.map((w, i) => { const { x, y } = geraetOrt(l, w, this.nachlauf[i].knick); return { x, y }; }); }
  /** Orte der Geräte beim Tipp, etwas zurückgerechnet: { orte, genau }. null ohne brauchbares GPS */
  tippOrt() {
    const l = this.quelle.lage(Date.now()); if (!l || l.alter > 5000) { melde('Noch kein genauer Standort. Es ist nichts gemerkt.'); return null; }
    return { orte: this.werkOrte(l, this.test ? 0 : REAKTION), genau: l.genau };
  }
  /** Anderes als ein Stein: Der Ort steht mit dem ersten Tipp fest, ausgesucht wird beim Weiterfahren. */
  waehle() {
    const p = this.tippOrt(); if (!p) return;
    this.schliesseWahl();
    this.wahl = el('div.artwahl', { role: 'dialog', 'aria-label': 'Was ist hier?' }, el('div.wahlkopf', el('div', el('b', 'Was ist hier?'), el('span', 'Die Stelle ist festgehalten.')), knopf('×', () => this.schliesseWahl(), 'schliessen', { 'aria-label': 'Nichts merken' })),
      artKacheln(auswahl().filter((a) => a.id !== 'stein'), (id) => { this.schliesseWahl(); this.merke(id, p); }));
    this.sicht.append(this.wahl);
  }
  schliesseWahl() { const da = !!this.wahl; this.wahl?.remove(); this.wahl = null; return da; }
  merke(kat = 'stein', ort = null) {
    const jetzt = Date.now(); if (jetzt - (this.letzterTipp ?? 0) < 350) return; this.letzterTipp = jetzt;
    ort ??= this.tippOrt(); if (!ort) return;
    const { genau, orte } = ort, a = art(kat), m = mitte(orte);
    // Derselbe Stein noch einmal getroffen: Ort mitteln, dann wird er mit jeder Mahd genauer.
    // Bei mehreren Geräten verrät ein schon gemerkter Stein, welches ihn getroffen hat. Sonst gilt die Mitte, bis der Fahrer antwortet.
    const [, alt, p] = this.steine.filter((s) => s.art !== 'strecke' && katVon(s) === kat && !!s.test === !!this.test).flatMap((s) => [...orte, m].map((o) => [Math.hypot(s.x - o.x, s.y - o.y), s, o])).filter(([w]) => w < GLEICH).sort((x, y) => x[0] - y[0])[0] ?? [0, null, m];
    let stein; this.schliesseWelches();
    if (alt) { const n = alt.n ?? 1, k = Math.min(n, 5); stein = { ...alt, x: (alt.x * k + p.x) / (k + 1), y: (alt.y * k + p.y) / (k + 1), n: n + 1, zuletzt: jetzt }; this.rueck = () => setze('steine', alt); }
    else { stein = { id: neueId(), ...p, kat, r: a.r, n: 1, am: jetzt, zuletzt: jetzt, genau: Math.round(genau * 10) / 10, ...(this.test && { test: true }) }; this.rueck = () => { this.gemerkt--; entferne('steine', stein.id); }; this.gemerkt++; }
    if (this.test) this.eigener = stein.id;
    setze('steine', stein); this.warner.gesagt.add(stein.id); this.protokoll?.sag('stein', { id: stein.id, kat, x: p.x, y: p.y, n: stein.n });
    ton.stein(); const fragt = !alt && orte.some((o) => Math.hypot(o.x - orte[0].x, o.y - orte[0].y) >= GLEICH); if (fragt) this.frageWelches(stein.id, orte, a); else melde(alt ? `${a.name} bestätigt, schon ${stein.n}× ${kat === 'stein' ? 'getroffen' : 'gemerkt'}` : `${a.name} gemerkt`); this.zeigRueck();
    if (kat !== 'stein') return;
    this.steinKnopf.classList.remove('treffer'); void this.steinKnopf.offsetWidth; this.steinKnopf.classList.add('treffer');
  }
  /** Mehrere Geräte liegen Meter auseinander: Welches hat getroffen? Der Stein ist schon gemerkt, die Antwort rückt ihn nur an die richtige Stelle. So lange warnt er nicht, sonst käme gleich nach dem Tipp ein falscher Alarm. */
  frageWelches(id, orte, a) {
    this.unklar = id;
    const nimm = (i) => { this.schliesseWelches(); const s = bestand.steine.find((x) => x.id === id); if (!s) return; setze('steine', { ...s, ...orte[i] }); this.protokoll?.sag('welches', { id, art: this.geraete[i].typ }); ton.tipp(); melde(`Stelle beim ${this.geraete[i].name} gemerkt`); };
    this.welches = el('div.welches', { role: 'group', 'aria-label': 'Welches Gerät war es?' }, el('div', el('b', `${a.name} gemerkt. Welches Gerät war es?`), el('span', 'Ohne Antwort merkt sich die App die Mitte dazwischen.')), el('div.reihe', this.geraete.map((g, i) => knopf(g.name, () => nimm(i), 'glas'))));
    this.sicht.append(this.welches); this.welchesUhr = setTimeout(() => this.schliesseWelches(), 10_000);
  }
  schliesseWelches() { clearTimeout(this.welchesUhr); this.welches?.remove(); this.welches = this.unklar = null; }
  zeigRueck() { this.zurueck.hidden = false; clearTimeout(this.rueckUhr); this.rueckUhr = setTimeout(() => { this.zurueck.hidden = true; }, 7000); }
  nimmZurueck() { this.schliesseWelches(); this.rueck?.(); this.rueck = null; this.protokoll?.sag('zurück'); this.zurueck.hidden = true; melde('Zurückgenommen'); }
  streckenText() { this.streckenKnopf.replaceChildren(...(this.strecke ? ['Strecke', el('br'), 'stoppen'] : ['Viele', el('br'), 'Steine'])); this.streckenKnopf.classList.toggle('an', !!this.strecke); this.streckenKnopf.setAttribute('aria-pressed', !!this.strecke); }
  schalteStrecke() {
    if (this.strecke) { const { ids } = this.strecke; this.strecke = null; if (ids.length) { this.rueck = () => entferne('steine', ...ids); this.zeigRueck(); } melde(ids.length ? 'Steinige Strecke gemerkt' : 'Strecke beendet'); }
    else { this.strecke = { gruppe: neueId(), ids: [], letzter: null }; melde('Ab hier gilt alles als steinig, bis du stoppst.'); }
    this.streckenText();
  }
  streckenPunkt(l) {
    const p = mitte(this.werkOrte(l)), z = this.strecke; if (z.letzter && Math.hypot(p.x - z.letzter.x, p.y - z.letzter.y) < 3) return;
    z.letzter = p; const s = { id: neueId(), ...p, r: Math.max(1.5, Math.min(10, Math.max(...this.masse.werke.map((w) => w.breite)) / 2)), art: 'strecke', kat: 'stein', gruppe: z.gruppe, am: Date.now(), ...(this.test && { test: true }) };
    z.ids.push(s.id); this.warner.gesagt.add(s.id); setze('steine', s);
  }

  // ---- Takt: läuft auch weiter, wenn gerade nicht gezeichnet wird ----
  rechne() {
    if (this.aus) return;
    const jetzt = Date.now(), l = this.quelle.lage(jetzt), alt = !l || l.alter > 6000;
    this.lage = l; this.ohneOrt = alt;
    if (alt) { this.zeigeLage(l); this.zeigeWarnung(null); this.zeigePille(null); return; }
    if (this.protokoll && jetzt - (this.notiert ?? 0) > (this.test ? 390 : 990)) { this.notiert = jetzt; this.protokoll.nimm('ort', performance.now(), l.x * 10, l.y * 10, (l.kurs ?? 0) * 100, l.tempo * 100); }
    if (this.test === 'schritte') this.pruefeAbgleich();
    this.pruefeZiel(l);
    this.masse.werke.forEach((w, i) => this.nachlauf[i].folge(l, w));
    const w = this.warner.pruefe(l, this.steine.filter((s) => s.id !== this.unklar && (!this.strecke || s.gruppe !== this.strecke.gruppe)), this.werte); this.w = w;
    this.zeigeWarnung(w); this.zeigePille(l); this.fuehre(l, w);
    if (!this.test && !this.geschaut && l.genau <= 15) { this.geschaut = true; const f = !this.feld && bestand.felder.find((x) => inFlaeche(x, [l.x, l.y])); if (f) this.betritt(f); } // im Stand sofort, nicht erst nach ein paar Metern
    if (this.strecke && l.tempo > 0) this.streckenPunkt(l);
    const letzter = this.weg.at(-1), m = letzter ? Math.hypot(l.x - letzter.x, l.y - letzter.y) : 0;
    if (!letzter || (m > 1.5 && l.tempo > .3)) {
      const sprung = m > 40 || this.gesprungen; this.gesprungen = false; if (letzter && !sprung) { this.meter += m; if (this.feld) this.auf.set(this.feld.id, (this.auf.get(this.feld.id) ?? 0) + m); }
      this.weg.push({ x: l.x, y: l.y, kurs: l.kurs ?? 0, ...((!letzter || sprung) && { neu: true }) });
      this.masse.werke.forEach((werk, i) => { const w = geraetOrt(l, werk, this.nachlauf[i].knick); this.bahnen[i].weg.push({ x: w.x, y: w.y, kurs: w.kurs ?? 0, ...((!letzter || sprung || letzter.kurslos) && { neu: true }) }); }); if (l.kurs == null) this.weg.at(-1).kurslos = true;
      // Für die Fläche zählt die Spur der Geräte, aber nur seitlich: In Kurven schwenkt es sonst über den Rand.
      if (!this.test) this.erkenne(l.kurs == null ? [l.x, l.y] : versetzt(l.x, l.y, l.kurs, 0, this.masse.aussen.seite), l.genau);
      if (!this.test && jetzt - this.gesichert > 20_000) this.sichere();
    }
    this.zeigeLage(l);
  }
  /** Fragt einmal nach, wenn man woanders steht. Kommt man an oder war nur die erste Messung schlecht, erledigt es sich von selbst. */
  pruefeZiel(l) {
    if (!this.ziel) return;
    const d = daneben(this.ziel, [l.x, l.y], l.genau, bestand.felder);
    if (!d) { this.ziel = null; this.beiDa?.(); } else if (!this.fern) { this.fern = true; this.protokoll?.sag('daneben', { weg: Math.round(d.weg) }); this.beiFern?.(d); }
  }
  pruefeAbgleich() {
    const n = this.quelle.seitAnker, stein = this.steine.some((s) => s.test && s.art !== 'strecke'); this.amStein.hidden = !stein || n < 4;
    if (stein && n >= 60 && !this.erinnert) { this.erinnert = true; melde('Nach vielen Schritten wird die Position ungenau. Stell dich auf den Stein und tippe „Ich stehe am Stein“.', 6000); }
    if (n < 60) this.erinnert = false;
  }
  erkenne(p, genau) {
    const e = this.erkennung.punkt(p, genau); if (!e) return;
    if (e.art === 'feld') this.betritt(e.feld);
    else if (e.art === 'raus') this.feld = null;
    else if (e.art === 'vorschlag') this.beiVorschlag(e.vorschlag); else this.beiRunde(e.ring);
  }
  betritt(f) {
    this.feld = this.erkennung.feld = f; if (this.auto) this.landwirt = besitzer(f);
    ton.gut(); melde(`Du bist auf „${f.name}“${this.auto && this.landwirt ? ` von ${this.landwirt.name}` : ''}`); if (!this.auto) this.beiFeld?.(f);
  }
  /** Auf welcher Fläche war man am längsten? Wer auf dem Heimweg über eine andere fährt, hat die nicht bearbeitet. */
  hauptfeld() { const id = [...this.auf].sort((a, b) => b[1] - a[1])[0]?.[0]; return bestand.felder.find((f) => f.id === id) ?? null; }
  fuerWen() { const f = this.auto && this.hauptfeld(); return f ? besitzer(f) : this.landwirt; }
  setzeLandwirt(l) { this.auto = false; this.landwirt = l; if (bestand.fahrten.some((f) => f.id === this.id)) this.sichere(); }
  setzeFeld(f) { this.feld = this.erkennung.feld = f; if (this.auto) this.landwirt = besitzer(f); this.erkennung.leer(); }
  sichere() { this.gesichert = Date.now(); if (this.meter < 30) return; setze('fahrten', { id: this.id, start: this.start, ende: Date.now(), feld: this.hauptfeld()?.id ?? null, landwirt: this.fuerWen()?.id ?? null, meter: Math.round(this.meter), breite: this.masse.flaeche, getan: this.getan, geraet: namen(this.geraete), geraetId: this.geraete[0]?.id, ...(this.geraete.length > 1 && { geraetIds: this.geraete.map((g) => g.id) }), weg: this.weg.map((p) => [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10]) }); }

  zeigeWarnung(w) {
    const n = w?.naechster;
    this.sicht.classList.toggle('gefahr', !!n); this.alarm.hidden = !n; this.warnung = n ?? null;
    if (!n) { this.piep = null; this.alarmTeile = null; return; }
    const m = Math.max(0, Math.round(n.weg)), viele = w.anzahl > 1 || n.stein.art === 'strecke', kat = katVon(n.stein), name = warnName(kat, w.kats, viele);
    if (!this.alarmTeile) { this.alarmTeile = { m: el('b'), t: el('strong'), s: el('span'), i: el('i') }; const t = this.alarmTeile; this.alarm.replaceChildren(t.m, el('div', t.t, t.s), el('div.balken', t.i)); }
    const t = this.alarmTeile; t.m.textContent = m ? `${m} m` : 'JETZT'; t.t.textContent = `Achtung, ${name}`;
    const trifft = n.werke.map((i) => this.geraete[i]).filter(Boolean), wen = this.geraete.length > trifft.length && this.geraete.length > 1 ? ` · ${trifft.length ? namen(trifft) : 'Traktor'}` : ''; // bei mehreren Geräten: welches noch dran ist
    t.s.textContent = { links: '← eher links', rechts: 'eher rechts →', mitte: 'genau voraus' }[n.seite] + wen; t.i.style.transform = `scaleX(${1 - Math.min(1, n.weg / w.vorlauf)})`;
    const jetzt = Date.now();
    if (w.neu) {
      this.protokoll?.sag('warnung', { stein: n.stein.id, weg: Math.round(n.weg * 10) / 10, seite: n.seite });
      this.piep = jetzt + 900;
      if (jetzt - this.letzteSprache > 5000) {
        this.letzteSprache = jetzt; ton.warnung(); const seite = n.seite === 'mitte' ? '' : `, ${n.seite}`;
        setTimeout(() => { if (!this.aus) sprich(`Achtung, ${name}! ${m > 4 ? `In ${m < 10 ? m : Math.round(m / 5) * 5} Metern` : 'Jetzt'}${seite}.`); }, 550);
        teileMit(`Achtung, ${name}!`, `Noch ${m} Meter${seite}. ${art(kat).rat ?? (this.geraete.length ? rat(trifft.length ? trifft : this.geraete) : 'Gerät anheben.')}`, 'stein');
      }
    } else if (this.piep && jetzt > this.piep && this.lage.tempo > 0) { ton.nah(); this.piep = jetzt + Math.max(220, Math.min(1500, n.weg * 70)); }
  }
  zeigeLage(l) {
    const titel = this.test ? 'Küchentest' : this.feld?.name ?? (this.meter > 30 ? 'Unbekannte Fläche' : 'Suche Fläche …');
    const g = this.quelle.grob, zustand = this.test ? (this.test === 'schritte' ? `${this.quelle.schritte} Schritte` : 'Virtueller Schlepper') : this.ohneOrt ? this.quelle.verboten ? 'Standort erlauben' : (g ? `GPS noch ungenau, ±${Math.round(g)} m` : 'Warte auf GPS …') : `GPS ±${Math.max(1, Math.round(l.genau))} m`;
    const art = this.test ? 'gut' : this.ohneOrt ? 'schlecht' : l.genau <= 5 ? 'gut' : l.genau <= 12 ? 'mittel' : 'schlecht';
    if (l && this.danachBei !== (this.feld?.id ?? '')) { this.danachBei = this.feld?.id ?? ''; this.dann = this.danach?.([this.feld?.id, ...[...this.auf].filter(([, m]) => m >= 100).map(([id]) => id)], [l.x, l.y]) ?? null; }
    const wem = this.landwirt?.name, neu = [titel, zustand, art, wem, this.dann, !!this.feld].join('|'); if (neu !== this.kopfAlt) { this.kopfAlt = neu; this.kopf.replaceChildren(el('b', titel), ...(wem ? [el('span.fuer', `für ${wem}`)] : []), ...(this.dann ? [el('span.fuer', `${this.feld ? 'Danach' : 'Nächste'}: ${this.dann}`)] : []), !this.test && this.ohneOrt && this.quelle.verboten ? knopf(zustand, () => this.beiVerboten(), `gps ${art} sperre`) : el(`span.gps.${art}`, zustand)); }
    const wert = (z, t) => el('span', el('b', z), t);
    const z = [((l?.tempo ?? 0) * 3.6).toFixed(1).replace('.', ','), hektar(this.meter * this.masse.flaeche), String(this.gemerkt)].join('|');
    if (z !== this.zahlenAlt) { this.zahlenAlt = z; const [a, b, c] = z.split('|'); this.zahlen.replaceChildren(wert(a, 'km/h'), wert(b, this.getan), wert(c, 'gemerkt')); }
  }

  zeichne(zeit, d) {
    const k = this.karte, l = this.quelle.lage(Date.now());
    if (l) {
      const weich = 1 - Math.exp(-d / 180); if (!this.blick) this.blick = { x: l.x, y: l.y, kurs: l.kurs ?? 0 };
      const b = this.blick; if (weite([b.x, b.y], [l.x, l.y]) > 60) Object.assign(b, { x: l.x, y: l.y });
      b.x += (l.x - b.x) * weich; b.y += (l.y - b.y) * weich; if (l.kurs != null) b.kurs += drehung(b.kurs, l.kurs) * weich * .7;
      k.mitte = [b.x, b.y]; k.kurs = b.kurs;
    }
    const quer = k.b > k.h; k.kipp = !k.luftbild; k.anker = [quer ? .36 : .5, quer ? .74 : .64];
    k.s = Math.min(15, k.h * .5 / this.werte.abstand) * this.lupe;
    k.grund(); k.bahnen(this.bahnen); k.meine(bestand.felder, this.feld);
    if (l) {
      if (l.kurs != null) this.masse.werke.forEach((w, i) => { const { x, y } = geraetOrt(this.blick, w); k.korridor([x, y], this.blick.kurs, w.breite, this.w?.vorlauf ?? this.werte.abstand, !!this.warnung?.werke.includes(i)); }); // gerade gerechnet, wie die Warnung
      k.steine(this.steine, this.warnung?.stein.id, zeit); k.ich([this.blick.x, this.blick.y], l.kurs == null ? null : this.blick.kurs, l.genau);
    }
    k.dunst();
  }
  /** Doch nicht losgefahren: keine Bilanz und keine Fahrt in der Liste. Gemerkte Hindernisse bleiben. */
  verwirf() { if (this.halt()) entferne('fahrten', this.id); }
  halt() {
    if (this.aus) return false; if (this.strecke) this.schalteStrecke();
    this.aus = true; clearInterval(this.takt); cancelAnimationFrame(this.bild); this.quelle.stopp(); wachBleiben(false);
    const k = this.karte; k.gesperrt = false; k.kipp = false; k.kurs = 0; k.anker = [.5, .5];
    return true;
  }
  ende() {
    if (!this.halt()) return;
    if (!this.test) { this.sichere(); const haupt = this.hauptfeld(), da = bestand.felder.filter((f) => f === haupt || this.auf.get(f.id) >= 100); if (da.length) setze('felder', ...da.map((f) => ({ ...f, zuletzt: Date.now() }))); }
    this.beiEnde({ id: this.id, landwirt: this.fuerWen(), meter: this.meter, qm: this.meter * this.masse.flaeche, getan: this.getan, geraete: this.geraete, dauer: Date.now() - this.start, steine: this.gemerkt, test: this.test, feld: this.test ? this.feld : this.hauptfeld() ?? this.feld, ort: this.blick, protokoll: this.protokoll });
  }
}
