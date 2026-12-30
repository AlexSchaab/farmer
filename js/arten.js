// Kategorien: was außer Steinen noch auf der Fläche im Weg ist. Die Vorauswahl steht hier, eigene liegen in der Datenbank.
// Im Datensatz heißt das Feld `kat`, denn `art` unterscheidet schon einzelne Punkte und Strecken. Fehlt `kat`, stammt der Punkt
// aus Version 6 oder älter und ist ein Stein.
import { bestand } from './db.js';

/** Weiße Zeichen müssen darauf lesbar sein. Gespeichert wird nur der Name der Farbe. */
export const FARBEN = { blau: '#1f6fc4', tuerkis: '#0b7a80', violett: '#7b4bc9', pink: '#c02f7f', rot: '#b8323a', braun: '#855026', grau: '#5a6570' };
const STEIN = '#d94208';
/** kurz: auf dem Knopf. r: Radius in Metern. rat: was in der Mitteilung steht. breit: trifft auch den Traktor selbst, nicht nur das Gerät. */
export const VORAUSWAHL = [
  { id: 'stein', name: 'Stein', viele: 'Steine', wert: STEIN, r: 1, bild: 'M4 15l2-7 6-4 6 3 2 7-4 5H8z' },
  { id: 'kanaldeckel', name: 'Kanaldeckel', viele: 'Kanaldeckel', farbe: 'grau', r: 1, bild: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16M8 9.500h8M8 14.500h8' },
  { id: 'baumstumpf', name: 'Baumstumpf', viele: 'Baumstümpfe', farbe: 'braun', r: 1, breit: true, bild: 'M7 6v10l-3 3M17 6v10l3 3M7 6a5 2.4 0 1 0 10 0a5 2.4 0 1 0-10 0M10 18v-5M14 18v-5' },
  { id: 'baumstamm', name: 'Baumstamm', viele: 'Baumstämme', kurz: 'Baumstamm, Ast', farbe: 'braun', r: 2, breit: true, bild: 'M6 9h12M6 16h12M6 9a2.4 3.5 0 1 0 0 7a2.4 3.5 0 1 0 0-7M18 9a2.4 3.5 0 0 1 0 7M12 9l3-5' },
  { id: 'mast', name: 'Mast', viele: 'Masten', farbe: 'violett', r: 1.5, rat: 'Ausweichen.', breit: true, bild: 'M12 3v18M6 7h12M7 12h10M6 7v2M18 7v2M9 21h6' },
  { id: 'grenzstein', name: 'Grenzstein', viele: 'Grenzsteine', farbe: 'rot', r: 1, bild: 'M7 20V9l5-5 5 5v11zM9.5 13h5M12 10.500v5' },
  { id: 'zaun', name: 'Zaun oder Pfahl', viele: 'Zäune oder Pfähle', kurz: 'Zaun, Pfahl', farbe: 'braun', r: 1, rat: 'Ausweichen.', breit: true, bild: 'M6 20V6l1.5-2L9 6v14zM15 20V6l1.5-2L18 6v14zM3 10h18M3 15h18' },
  { id: 'hydrant', name: 'Hydrant', viele: 'Hydranten', kurz: 'Hydrant, Schieber', farbe: 'rot', r: 1, rat: 'Ausweichen.', breit: true, bild: 'M8 20V9a4 4 0 0 1 8 0v11M6 20h12M5 13h3M16 13h3M8 9h8M12 5V3' },
  { id: 'loch', name: 'Loch', viele: 'Löcher', kurz: 'Loch, Tierbau', farbe: 'pink', r: 1.5, rat: 'Langsam fahren.', breit: true, bild: 'M3 9h4c0 6 2 9 5 9s5-3 5-9h4' },
  { id: 'nass', name: 'Nassstelle', viele: 'Nassstellen', farbe: 'blau', r: 4, rat: 'Einsinken vermeiden.', breit: true, bild: 'M12 4c3 4 5 6.5 5 9.500a5 5 0 0 1-10 0c0-3 2-5.5 5-9.5' },
  { id: 'graben', name: 'Graben', viele: 'Gräben', kurz: 'Graben, Mulde', farbe: 'tuerkis', r: 2, rat: 'Langsam fahren.', breit: true, bild: 'M3 7h4l3 10h4l3-10h4' },
  { id: 'metall', name: 'Metall oder Draht', viele: 'Metall oder Draht', kurz: 'Metall, Draht', farbe: 'violett', r: 1, bild: 'M4 17c2-12 4-12 5 0s3 3 5-5 4-8 6 3' },
  { id: 'sonst', name: 'Hindernis', viele: 'Hindernisse', kurz: 'Sonstiges', farbe: 'pink', r: 1, breit: true, bild: 'M12 5v9M12 18.500v.5' },
];
const FEST = new Map(VORAUSWAHL.map((a) => [a.id, a]));
for (const a of VORAUSWAHL) a.wert ??= FARBEN[a.farbe];
const ausEigener = (k) => ({ id: k.id, name: k.name, viele: k.name, wert: FARBEN[k.farbe] ?? FARBEN.blau, r: 1, breit: true, rat: 'Aufpassen.', buchstabe: [...k.name][0].toUpperCase() });
export const katVon = (s) => s.kat ?? 'stein';
/** Beschreibung einer Kategorie. Unbekanntes, etwa aus einer neueren Version, bleibt ein Hindernis und wird weiter gewarnt. */
export function art(id) { const fest = FEST.get(id); if (fest) return fest; const k = bestand.kategorien.find((x) => x.id === id); return k ? ausEigener(k) : FEST.get('sonst'); }
export const eigene = () => bestand.kategorien.filter((k) => !k.weg).sort((a, b) => a.name.localeCompare(b.name, 'de'));
/** Was zur Auswahl steht: Stein, dann die eigenen, dann die Vorauswahl */
export const auswahl = () => [FEST.get('stein'), ...eigene().map(ausEigener), ...VORAUSWAHL.slice(1)];

export const gleich = (t) => t.trim().toLowerCase().normalize('NFC').replace(/\s+/g, ' ');
/**
 * Neue oder geänderte eigene Kategorie. Wirft mit verständlichem Text, wenn der Name fehlt oder vergeben ist.
 * Die Kennung kommt aus dem Namen: Legen zwei Leute dieselbe an, ist es nach dem Teilen eine. Beim Umbenennen bleibt sie.
 */
export function baueKategorie(name, farbe, alt = null, jetzt = Date.now()) {
  name = name.trim().replace(/\s+/g, ' ').slice(0, 24); const n = gleich(name);
  if (!n) throw new Error('Gib der Kategorie einen Namen.');
  if (VORAUSWAHL.some((a) => [a.name, a.viele, a.kurz ?? ''].some((t) => gleich(t) === n)) || eigene().some((k) => k.id !== alt?.id && gleich(k.name) === n)) throw new Error(`„${name}“ gibt es schon.`);
  let id = alt?.id ?? `eigen-${n}`; const da = bestand.kategorien.find((k) => k.id === id);
  if (!alt && da && !da.weg) id += `-${jetzt.toString(36)}`; // der Name war frei, weil jemand die andere umbenannt hat
  return { id, name, farbe: FARBEN[farbe] ? farbe : 'blau', am: alt?.am ?? jetzt, geaendert: jetzt };
}

/** „Kanaldeckel“, „Steine“ oder „Kanaldeckel und mehr“. kats: alles, was gerade in der Spur liegt, das Nächste gehört zu kat */
export function warnName(kat, kats, viele) { const a = art(kat); return kats.size > 1 ? `${a.name} und mehr` : viele ? a.viele : a.name; }
/** „3 Steine, 1 Kanaldeckel“ */
export function zaehle(punkte) {
  const n = new Map(); for (const p of punkte) { const a = art(katVon(p)), e = n.get(a.id) ?? { a, k: 0 }; e.k++; n.set(a.id, e); }
  return [...n.values()].sort((x, y) => y.k - x.k).map(({ a, k }) => `${k} ${k === 1 ? a.name : a.viele}`).join(', ');
}
