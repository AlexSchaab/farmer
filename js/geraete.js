// Traktor und Anbaugeräte: Welche Arten gibt es, welche Maße haben sie, und wo arbeitet das Gerät, wenn das Handy hier ist?
// Reines Rechnen ohne Oberfläche. Die Blätter dazu stehen in geraetblatt.js, die Zeichnung in skizze.js.
import { drehung, richtung } from './geo.js';

export const GRUPPEN = { maehen: 'Mähen und Mulchen', pflege: 'Wiese und Weide pflegen', futter: 'Heu und Silage', boden: 'Boden bearbeiten', saat: 'Säen und Pflanzen', streuen: 'Düngen und Spritzen', ernte: 'Ernten', sonst: 'Sonstiges' };
/**
 * Kennungen nie ändern, sie stehen in gespeicherten Geräten.
 * auch: andere Namen oder wozu es dient. lage: üblicher Anbau. breite, laenge, seite: übliche Maße in Metern als Startwert.
 * punkt: bis wohin man misst („bis …“). rat: Mitteilung vor einem Stein. getan: was mit der Fläche passiert ist. wurf: arbeitet breiter, als es ist.
 */
export const GERAETE = [
  { id: 'frontmaehwerk', gruppe: 'maehen', name: 'Frontmähwerk', auch: 'Scheiben- oder Trommelmähwerk vorn', lage: 'vorn', breite: 3, laenge: .9, punkt: 'zu den Messern' },
  { id: 'heckmaehwerk', gruppe: 'maehen', name: 'Heckmähwerk, seitlich', auch: 'Scheiben- oder Trommelmähwerk hinten, auch mit Aufbereiter', lage: 'hinten', breite: 2.8, laenge: 1.2, seite: 2.2, punkt: 'zu den Messern' },
  { id: 'gezogenesmaehwerk', gruppe: 'maehen', name: 'Gezogenes Mähwerk', auch: 'Mähwerk mit eigenem Fahrwerk, Mähaufbereiter', lage: 'hinten', gezogen: true, breite: 3.2, laenge: 5, seite: 1.8, punkt: 'zu den Messern' },
  { id: 'schmetterling', gruppe: 'maehen', name: 'Schmetterlingsmähwerk', auch: 'Zwei Mähwerke hinten, links und rechts', lage: 'hinten', breite: 8.6, laenge: 1.8, punkt: 'zu den Messern' },
  { id: 'balkenmaeher', gruppe: 'maehen', name: 'Balkenmähwerk', auch: 'Fingerbalken, Doppelmessermähwerk', lage: 'hinten', breite: 1.8, laenge: .8, seite: 1.8, punkt: 'zum Messerbalken' },
  { id: 'zwischenachs', gruppe: 'maehen', name: 'Zwischenachsmähwerk', auch: 'Sitzt unter dem Traktor zwischen den Achsen', lage: 'mitte', breite: 1.5, laenge: .8, punkt: 'zu den Messern' },
  { id: 'mulcher', gruppe: 'maehen', name: 'Mulchgerät', auch: 'Schlegelmulcher, Mulcher vorn oder hinten', lage: 'hinten', breite: 2.8, laenge: 1, punkt: 'zur Welle mit den Schlegeln', rat: 'Mulcher anheben.', getan: 'gemulcht' },
  { id: 'sichelmulcher', gruppe: 'maehen', name: 'Sichelmulcher', auch: 'Weidemäher, Kreiselmulcher', lage: 'hinten', breite: 2.5, laenge: 1.5, punkt: 'zur Mitte der Messer', rat: 'Mulcher anheben.', getan: 'gemulcht' },
  { id: 'boeschung', gruppe: 'maehen', name: 'Böschungsmulcher', auch: 'Auslegemäher, Seitenmulcher, Randstreifenmäher', lage: 'hinten', breite: 1.6, laenge: .8, seite: 3, punkt: 'zur Welle mit den Schlegeln', rat: 'Mulcher anheben.', getan: 'gemulcht' },

  { id: 'wiesenschleppe', gruppe: 'pflege', name: 'Wiesenschleppe', auch: 'Wiesenegge, Abschleppe, Weideschleppe', lage: 'hinten', breite: 5, laenge: 1, punkt: 'zur vordersten Schiene', rat: 'Schleppe anheben.', getan: 'abgeschleppt' },
  { id: 'wiesenstriegel', gruppe: 'pflege', name: 'Wiesenstriegel', auch: 'Grünlandstriegel', lage: 'hinten', breite: 6, laenge: 1, punkt: 'zu den vordersten Zinken', rat: 'Striegel anheben.', getan: 'gestriegelt' },
  { id: 'wiesenwalze', gruppe: 'pflege', name: 'Wiesenwalze', auch: 'Glattwalze', lage: 'hinten', gezogen: true, breite: 3, laenge: 2, punkt: 'zur Mitte der Walze', rat: 'Langsam fahren.', getan: 'gewalzt' },
  { id: 'nachsaat', gruppe: 'pflege', name: 'Nachsaatgerät', auch: 'Übersaat, Schlitzsaat, Striegel mit Streuer', lage: 'hinten', breite: 3, laenge: 1, punkt: 'zu den vordersten Zinken oder Scheiben', rat: 'Gerät anheben.', getan: 'nachgesät' },

  { id: 'wender', gruppe: 'futter', name: 'Heuwender', auch: 'Kreiselheuer, Zetter', lage: 'hinten', breite: 6.5, laenge: 1.5, punkt: 'zu den Zinken', rat: 'Wender anheben.', getan: 'gewendet' },
  { id: 'schwader', gruppe: 'futter', name: 'Schwader', auch: 'Kreiselschwader, Bandschwader, Kammschwader', lage: 'hinten', breite: 4.2, laenge: 2, punkt: 'zur Mitte des Kreisels', rat: 'Schwader anheben.', getan: 'geschwadet' },
  { id: 'rundballen', gruppe: 'futter', name: 'Rundballenpresse', auch: 'Auch Press-Wickel-Kombination', lage: 'hinten', gezogen: true, breite: 2.2, laenge: 2.5, punkt: 'zur Pick-up (Aufsammler)', rat: 'Pick-up anheben.', getan: 'gepresst' },
  { id: 'quaderballen', gruppe: 'futter', name: 'Quaderballenpresse', auch: 'Großpackenpresse, HD-Presse', lage: 'hinten', gezogen: true, breite: 2.2, laenge: 3.5, punkt: 'zur Pick-up (Aufsammler)', rat: 'Pick-up anheben.', getan: 'gepresst' },
  { id: 'ladewagen', gruppe: 'futter', name: 'Ladewagen', auch: 'Häckselwagen mit Pick-up', lage: 'hinten', gezogen: true, breite: 2, laenge: 3, punkt: 'zur Pick-up (Aufsammler)', rat: 'Pick-up anheben.', getan: 'geladen' },
  { id: 'haecksler', gruppe: 'futter', name: 'Feldhäcksler', auch: 'Anbauhäcksler, Maishäcksler', lage: 'vorn', breite: 3, laenge: 1, punkt: 'zum Schneidwerk oder zur Pick-up', rat: 'Vorsatz anheben.', getan: 'gehäckselt' },
  { id: 'wickler', gruppe: 'futter', name: 'Ballenwickler', auch: 'Ballengabel, Ballenzange', lage: 'hinten', breite: 2.5, laenge: 1.5, punkt: 'zum tiefsten Teil des Geräts', rat: 'Gerät anheben.' },

  { id: 'pflug', gruppe: 'boden', name: 'Pflug', auch: 'Drehpflug, Beetpflug', lage: 'hinten', breite: 1.6, laenge: 1, punkt: 'zum vordersten Schar', rat: 'Pflug anheben.', getan: 'gepflügt' },
  { id: 'grubber', gruppe: 'boden', name: 'Grubber', auch: 'Tiefenlockerer, Flügelschargrubber', lage: 'hinten', breite: 3, laenge: .8, punkt: 'zu den vordersten Zinken', rat: 'Grubber anheben.' },
  { id: 'scheibenegge', gruppe: 'boden', name: 'Scheibenegge', auch: 'Kurzscheibenegge', lage: 'hinten', breite: 3, laenge: .9, punkt: 'zu den vordersten Scheiben', rat: 'Scheibenegge anheben.' },
  { id: 'kreiselegge', gruppe: 'boden', name: 'Kreiselegge', auch: 'Rüttelegge, Zinkenrotor', lage: 'hinten', breite: 3, laenge: .7, punkt: 'zu den Zinken', rat: 'Egge anheben.' },
  { id: 'fraese', gruppe: 'boden', name: 'Bodenfräse', auch: 'Umkehrfräse, Forstfräse', lage: 'hinten', breite: 2.3, laenge: .8, punkt: 'zur Welle mit den Messern', rat: 'Fräse anheben.', getan: 'gefräst' },
  { id: 'saatbett', gruppe: 'boden', name: 'Saatbettkombination', auch: 'Federzahnegge, Zinkenegge, Ackerschleppe', lage: 'hinten', breite: 4, laenge: .9, punkt: 'zu den vordersten Zinken', rat: 'Egge anheben.' },
  { id: 'ackerwalze', gruppe: 'boden', name: 'Ackerwalze', auch: 'Cambridgewalze, Packer', lage: 'hinten', gezogen: true, breite: 6, laenge: 2.5, punkt: 'zur Mitte der Walze', rat: 'Langsam fahren.', getan: 'gewalzt' },
  { id: 'hacke', gruppe: 'boden', name: 'Hackgerät', auch: 'Ackerstriegel, Rollhacke, Häufler', lage: 'hinten', breite: 3, laenge: 1, punkt: 'zu den vordersten Scharen oder Zinken', rat: 'Hacke anheben.', getan: 'gehackt' },
  { id: 'steinsammler', gruppe: 'boden', name: 'Steinsammler', auch: 'Steinrechen, Steinbrecher', lage: 'hinten', gezogen: true, breite: 2, laenge: 3, punkt: 'zum Rechen oder zur Aufnahme', rat: 'Hier gibt es etwas zu sammeln.', getan: 'abgesammelt' },

  { id: 'saemaschine', gruppe: 'saat', name: 'Sämaschine', auch: 'Drillmaschine, Säkombination, Direktsaat', lage: 'hinten', breite: 3, laenge: 1, punkt: 'zum vordersten Werkzeug im Boden', rat: 'Sämaschine anheben.', getan: 'gesät' },
  { id: 'einzelkorn', gruppe: 'saat', name: 'Einzelkornsägerät', auch: 'Maislegegerät, Rübensägerät', lage: 'hinten', breite: 3, laenge: 1.2, punkt: 'zu den Säscharen', rat: 'Sägerät anheben.', getan: 'gesät' },
  { id: 'pflanzer', gruppe: 'saat', name: 'Pflanzmaschine', auch: 'Kartoffelleger, Gemüsepflanzer', lage: 'hinten', breite: 3, laenge: 1.2, punkt: 'zu den Pflanzscharen', rat: 'Pflanzmaschine anheben.', getan: 'gepflanzt' },

  { id: 'duengerstreuer', gruppe: 'streuen', name: 'Düngerstreuer', auch: 'Scheibenstreuer, Kalkstreuer', lage: 'hinten', breite: 2.4, laenge: 1, wurf: 12, punkt: 'zu den Streuscheiben', rat: 'Ausweichen oder langsam fahren.', getan: 'gestreut' },
  { id: 'miststreuer', gruppe: 'streuen', name: 'Miststreuer', auch: 'Kompoststreuer, Großflächenstreuer', lage: 'hinten', gezogen: true, breite: 2.5, laenge: 4, wurf: 8, punkt: 'zur Achse des Streuers', rat: 'Ausweichen oder langsam fahren.', getan: 'gestreut' },
  { id: 'guellefass', gruppe: 'streuen', name: 'Güllefass', auch: 'Mit Prallteller, Schleppschlauch oder Schleppschuh', lage: 'hinten', gezogen: true, breite: 2.5, laenge: 4, wurf: 12, punkt: 'zur Achse des Fasses', rat: 'Ausweichen oder langsam fahren.', getan: 'gedüngt' },
  { id: 'spritze', gruppe: 'streuen', name: 'Feldspritze', auch: 'Pflanzenschutzspritze mit Gestänge', lage: 'hinten', breite: 15, laenge: 1.2, punkt: 'zum Gestänge', rat: 'Langsam fahren.', getan: 'gespritzt' },

  { id: 'drescher', gruppe: 'ernte', name: 'Mähdrescher', auch: 'Selbstfahrer: Bei Traktor trägst du den Drescher ein', lage: 'vorn', breite: 5, laenge: .8, punkt: 'zum Messerbalken', rat: 'Schneidwerk anheben.', getan: 'gedroschen' },
  { id: 'roder', gruppe: 'ernte', name: 'Roder', auch: 'Kartoffelroder, Rübenroder', lage: 'hinten', gezogen: true, breite: 1.5, laenge: 3, seite: 1, punkt: 'zu den Rodescharen', rat: 'Roder anheben.', getan: 'gerodet' },

  { id: 'frontlader', gruppe: 'sonst', name: 'Frontlader', auch: 'Schaufel, Ballenspieß, Schiebeschild', lage: 'vorn', breite: 2, laenge: 1.5, punkt: 'zur Vorderkante der Schaufel', rat: 'Schaufel anheben.' },
  { id: 'anhaenger', gruppe: 'sonst', name: 'Anhänger', auch: 'Kipper, Ballenwagen, Viehanhänger, Wasserwagen', lage: 'hinten', gezogen: true, breite: 2.5, laenge: 4, punkt: 'zur Achse, bei zwei Achsen zur Mitte dazwischen', rat: 'Ausweichen oder langsam fahren.', getan: 'befahren' },
  { id: 'anderes', gruppe: 'sonst', name: 'Anderes Gerät', auch: 'Alles, was hier fehlt. Den Namen gibst du selbst ein', lage: 'hinten', breite: 3, laenge: 1, punkt: 'zum vordersten Teil, das am Boden arbeitet', rat: 'Gerät anheben.' },
];
const TYP = new Map(GERAETE.map((g) => [g.id, g]));
export const typ = (id) => TYP.get(id) ?? TYP.get('anderes');
/** Was in der Mitteilung steht, bei mehreren Geräten jeder Rat einmal */
export const rat = (geraete) => [...new Set(geraete.map((g) => typ(g.typ).rat ?? 'Mähwerk anheben.'))].join(' ');
const tat = (g) => typ(g.typ).getan ?? (typ(g.typ).gruppe === 'maehen' ? 'gemäht' : 'bearbeitet');
/** Was mit der Fläche passiert ist. Ist ein Mähwerk dabei, wurde gemäht, darauf verlässt sich die Auswertung. Sonst zählt, was eindeutig ist. */
export function getan(geraete) {
  const t = [...new Set(geraete.map(tat))], klar = t.filter((x) => x !== 'bearbeitet');
  return t.includes('gemäht') ? 'gemäht' : klar.length === 1 ? klar[0] : 'bearbeitet';
}
/** So viele Geräte passen höchstens an einen Traktor */
export const HOECHSTENS = 4;
const PLATZ = { vorn: 0, mitte: 1, hinten: 2 };
/** Alle angehängten Geräte, von vorn nach hinten. m: Ergebnis von sauber() */
export const angehaengt = (m) => [m.aktiv, ...m.dazu].map((id) => m.geraete.find((g) => g.id === id)).filter(Boolean).sort((a, b) => PLATZ[a.lage] - PLATZ[b.lage]);
export const namen = (geraete) => geraete.map((g) => g.name).join(' + ');

/** Grenzen je Maß: [kleinster, größter Wert] in Metern */
export const GRENZEN = {
  traktor: { vorn: [0, 8], hinten: [0, 8], breite: [.8, 4], handy: [-2, 2] },
  geraet: { breite: [.5, 36], laenge: [0, 12], seite: [-10, 10], wurf: [.5, 50] },
};
/** Übliche Werte eines mittleren Traktors, bis selbst gemessen ist. handy: + heißt rechts der Mitte */
export const TRAKTOR = { vorn: 3, hinten: 1.5, breite: 2.3, handy: .4, gemessen: false };
const klemme = (v, [a, b], sonst) => Number.isFinite(v) ? Math.round(Math.max(a, Math.min(b, v)) * 100) / 100 : sonst;

export function neuesGeraet(art, id) {
  const t = typ(art); return { id, typ: t.id, name: t.id === 'anderes' ? '' : t.name, lage: t.lage, gezogen: !!t.gezogen, breite: t.breite, laenge: t.laenge, seite: t.seite ?? 0, ...(t.wurf && { wurf: t.wurf }), gemessen: false };
}
/** Noch ein Traktor, mit üblichen Maßen bis nachgemessen ist */
export const neuerTraktor = (id) => ({ ...TRAKTOR, id, name: '' });
/** Prüft Gespeichertes oder die Angaben aus einer Sicherung. Fehlt alles, entstehen Startwerte aus den Einstellungen bis Version 8. */
export function sauber(m, alt = {}) {
  const T = GRENZEN.traktor, G = GRENZEN.geraet;
  // Bis Version 14 gab es genau einen Traktor. `traktor` ist weiter der, der gerade fährt, damit ältere Versionen die Sicherung lesen können.
  const mehrere = (Array.isArray(m?.traktoren) ? m.traktoren : []).filter((t) => typeof t?.id === 'string' && t.id).slice(0, 20);
  const traktoren = (mehrere.length ? mehrere : [{ ...m?.traktor, id: 'erster', name: '' }]).map((t) => ({ id: t.id, name: (typeof t.name === 'string' && t.name.trim().slice(0, 32)) || 'Traktor', ...Object.fromEntries(Object.keys(T).map((k) => [k, klemme(t[k], T[k], TRAKTOR[k])])), gemessen: t.gemessen === true }));
  const traktor = traktoren.find((t) => t.id === m?.faehrt) ?? traktoren[0];
  const geraete = (Array.isArray(m?.geraete) ? m.geraete : []).filter((g) => typeof g?.id === 'string' && g.id).slice(0, 60).map((g) => {
    const t = typ(g.typ), lage = ['vorn', 'hinten', 'mitte'].includes(g.lage) ? g.lage : t.lage;
    return { id: g.id, typ: t.id, name: (typeof g.name === 'string' && g.name.trim().slice(0, 32)) || t.name, lage, gezogen: lage === 'hinten' && g.gezogen === true, breite: klemme(g.breite, G.breite, t.breite), laenge: klemme(g.laenge, G.laenge, t.laenge), seite: klemme(g.seite, G.seite, 0), ...(t.wurf && { wurf: klemme(g.wurf, G.wurf, t.wurf) }), gemessen: g.gemessen === true, ...(traktoren.some((x) => x.id === g.traktor) && { traktor: g.traktor }), ...(Number.isFinite(g.zuletzt) && { zuletzt: g.zuletzt }) };
  });
  if (!geraete.length) {
    // Bis Version 8 gab es nur Breite und Abstand zum Handy. Die Summe bleibt gleich, damit niemand plötzlich woanders gewarnt wird.
    const v = alt.versatz ?? 3, g = neuesGeraet('frontmaehwerk', 'erstes'); g.breite = klemme(alt.breite, G.breite, 3);
    if (v < 0) { Object.assign(g, { typ: 'anderes', name: 'Mein Gerät', lage: 'hinten' }); }
    g.laenge = Math.min(.9, Math.abs(v)); traktor[v < 0 ? 'hinten' : 'vorn'] = klemme(Math.abs(v) - g.laenge, [0, 8], 0); traktor.handy = 0; geraete.push(g);
  }
  // aktiv ist das zuerst gewählte Gerät, dazu sind die weiteren. Bis Version 21 gab es nur aktiv, ältere Versionen fahren dann mit diesem einen.
  const dran = [...new Set([m?.aktiv, ...(Array.isArray(m?.dazu) ? m.dazu : [])])].filter((id) => geraete.some((g) => g.id === id)).slice(0, HOECHSTENS);
  return { traktoren, faehrt: traktor.id, traktor, geraete, aktiv: dran[0] ?? geraete[0].id, dazu: dran.slice(1) };
}

const r2 = (v) => Math.round(v * 100) / 100 || 0;
/**
 * Alles vom Handy aus gerechnet, so braucht es die Fahrt.
 * versatz: Gerät vor (+) oder hinter (-) dem Handy. seite: Gerätemitte rechts (+) oder links (-) vom Handy. flaeche: Breite für Hektar und Bahn.
 * schlepper: der Streifen, den der Traktor selbst überfährt. zug: Kupplung und Länge, wenn das Gerät hinterherläuft.
 */
export function masse(t, g) {
  const versatz = r2(g.lage === 'vorn' ? t.vorn + g.laenge : g.lage === 'hinten' ? -(t.hinten + g.laenge) : g.laenge);
  return { versatz, seite: r2(g.seite - t.handy), breite: g.breite, flaeche: g.wurf ?? g.breite, schlepper: { versatz: t.vorn, seite: r2(-t.handy), breite: t.breite }, zug: g.gezogen && g.laenge > 0 ? { hinten: t.hinten, mitte: r2(-t.handy), laenge: g.laenge, seite: g.seite } : null };
}

/**
 * Alle angehängten Geräte zusammen. werke: masse() je Gerät, jedes warnt und arbeitet in seiner eigenen Spur.
 * flaeche: gemeinsame Breite für Hektar, was sich überlappt zählt einmal. aussen: von ganz links bis ganz rechts, für die Grenze einer umfahrenen Fläche.
 */
export function gespannMasse(t, geraete) {
  const werke = geraete.map((g) => masse(t, g)), streifen = werke.map((w) => [w.seite - w.flaeche / 2, w.seite + w.flaeche / 2]).sort((a, b) => a[0] - b[0]);
  let flaeche = 0, bis = -Infinity; for (const [l, r] of streifen) { flaeche += Math.max(0, r - Math.max(l, bis)); bis = Math.max(bis, r); }
  return { werke, schlepper: werke[0].schlepper, flaeche: r2(flaeche), aussen: { breite: r2(bis - streifen[0][0]), seite: r2((bis + streifen[0][0]) / 2) } };
}

/** Punkt v Meter voraus und s Meter rechts */
export const versetzt = (x, y, kurs, v, s) => [x + Math.sin(kurs) * v + Math.cos(kurs) * s, y + Math.cos(kurs) * v - Math.sin(kurs) * s];
/** Wo ist das Gerät? knick: So weit ist ein gezogenes Gerät gegen den Traktor verdreht. Ohne Fahrtrichtung bleibt es beim Handy. */
export function geraetOrt({ x, y, kurs }, m, knick = 0) {
  if (kurs == null) return { x, y, kurs };
  if (!m.zug) { const p = versetzt(x, y, kurs, m.versatz, m.seite ?? 0); return { x: p[0], y: p[1], kurs }; }
  const h = versetzt(x, y, kurs, -m.zug.hinten, m.zug.mitte), k = kurs + knick, p = versetzt(h[0], h[1], k, -m.zug.laenge, m.zug.seite); return { x: p[0], y: p[1], kurs: k };
}
/** Ein gezogenes Gerät läuft in der Kurve nicht starr mit, sondern folgt der Kupplung wie ein Hund an der Leine. */
export class Nachlauf {
  constructor() { this.achse = null; this.knick = 0; }
  folge({ x, y, kurs }, { zug }) {
    if (!zug || kurs == null) return this.knick = 0;
    const h = versetzt(x, y, kurs, -zug.hinten, zug.mitte), d = this.achse && Math.hypot(h[0] - this.achse[0], h[1] - this.achse[1]);
    let k = kurs; if (this.achse && d > .01 && d < zug.laenge + 15) k = richtung(this.achse, h);
    const grenze = Math.PI / 2; this.knick = Math.max(-grenze, Math.min(grenze, drehung(kurs, k))); // enger geht es am Zugmaul nicht
    this.achse = versetzt(h[0], h[1], kurs + this.knick, -zug.laenge, 0); return this.knick;
  }
}

export const meter = (v) => `${(Math.round(Math.abs(v) * 100) / 100).toLocaleString('de-DE', { maximumFractionDigits: 2, useGrouping: false })} m`;
/** Das Ergebnis in Worten, zum Nachprüfen mit dem Zollstock */
export function inWorten(m) {
  const laengs = Math.abs(m.versatz) < .05 ? 'genau auf Höhe des Handys' : `${meter(m.versatz)} ${m.versatz > 0 ? 'vor' : 'hinter'} dem Handy`, l = m.seite - m.breite / 2, r = m.seite + m.breite / 2;
  const wo = (v) => Math.abs(v) < .05 ? 'direkt neben dem Handy' : `${meter(v)} ${v < 0 ? 'links' : 'rechts'}`;
  return { laengs, quer: `von ${wo(l)} bis ${wo(r)}` };
}
/** „3,20“, „3.2“ oder „3,2 m“ als Zahl, sonst null */
export function liesMeter(text) { const t = String(text).trim().replace(/\s*m$/i, '').replace(',', '.'); return /^-?\d+(\.\d+)?$/.test(t) ? +t : null; }
