// Landwirte: Kollegen, für die man fährt. Jede Fläche gehört dem eigenen Hof oder einem Landwirt (`landwirt` an der Fläche).
// Hindernisse gehören zu der Fläche, auf der sie liegen. So wandern sie mit, wenn eine Fläche den Landwirt wechselt.
// `landwirt: null` heißt bewusst eigener Hof. Fehlt die Angabe, stammt die Fläche aus Version 10 oder älter und zählt auch zum eigenen Hof.
import { FARBEN, gleich } from './arten.js';
import { bestand } from './db.js';

/** Dieselben Namen wie FARBEN, aber hell genug für die dunkle Karte und das Luftbild */
const HELL = { blau: '#74b4ff', tuerkis: '#45d3d8', violett: '#bd9bff', pink: '#ff86c4', rot: '#ff8f8f', braun: '#e0a16c', grau: '#b9c4cd' };
export const landwirte = () => bestand.landwirte.filter((l) => !l.weg).sort((a, b) => a.name.localeCompare(b.name, 'de'));
/** Der Landwirt zur Kennung. null heißt eigener Hof, auch wenn der Landwirt gelöscht oder unbekannt ist. */
export const landwirt = (id) => (id && bestand.landwirte.find((l) => l.id === id && !l.weg)) || null;
export const besitzer = (feld) => landwirt(feld.landwirt);
export const flaechenVon = (id) => bestand.felder.filter((f) => (besitzer(f)?.id ?? null) === id);
/** Fahrten für gelöschte Landwirte zählen nicht zum eigenen Hof. */
export const fahrtenFuer = (id) => bestand.fahrten.filter((f) => (f.landwirt ?? null) === id);
export const landFarbe = (l, hell) => (hell ? HELL : FARBEN)[l.farbe] ?? (hell ? HELL : FARBEN).blau;
/** Noch nicht vergebene Farbe für den Nächsten */
export const freieFarbe = () => { const da = landwirte().map((l) => l.farbe); return Object.keys(FARBEN).find((f) => !da.includes(f)) ?? 'blau'; };

/**
 * Neuer oder geänderter Landwirt. Wirft mit verständlichem Text, wenn der Name fehlt oder vergeben ist.
 * Die Kennung kommt wie bei eigenen Kategorien aus dem Namen: Legen zwei Handys denselben an, ist es nach dem Teilen einer.
 */
export function baueLandwirt({ name, farbe, notiz = '' }, alt = null, jetzt = Date.now()) {
  name = name.trim().replace(/\s+/g, ' ').slice(0, 32); const n = gleich(name);
  if (!n) throw new Error('Gib dem Landwirt einen Namen.');
  if (landwirte().some((l) => l.id !== alt?.id && gleich(l.name) === n)) throw new Error(`„${name}“ gibt es schon.`);
  let id = alt?.id ?? `hof-${n}`; if (!alt && landwirt(id)) id += `-${jetzt.toString(36)}`; // der Name war frei, weil der andere umbenannt wurde
  return { id, name, farbe: Object.hasOwn(FARBEN, farbe) ? farbe : 'blau', notiz: notiz.trim().slice(0, 600), am: alt?.am ?? jetzt, geaendert: jetzt };
}
