// Vor dem Losfahren: Was weiß die App schon, damit niemand es auswählen muss? Reines Rechnen ohne Oberfläche, die Startkarte steht in app.js.
import { inFlaeche, zumRand } from './geo.js';

const NAH = 400; // m: So weit weg gilt eine Fläche noch als „gleich nebenan“
const ALT = 20_000; // ms: Ältere Orte zählen nicht mehr
const GROB = 50; // m: Ungenauer lässt sich keine Fläche erraten

/** Meter bis zum Rand, 0 auf der Fläche */
export const entfernung = (f, p) => inFlaeche(f, p) ? 0 : Math.min(...f.teile.map((t) => zumRand(t, p)));
/** Ort aus der Lage der Ortung oder null, wenn er nichts taugt */
export const brauchbar = (l) => l && l.alter < ALT && l.genau <= GROB ? [l.x, l.y] : null;
/** Flächen zum Auswählen: mit Ort die nächste zuerst, sonst die zuletzt befahrene. Liefert [Fläche, Meter oder null] */
export function sortiert(felder, p) {
  return felder.map((f) => [f, p ? entfernung(f, p) : null]).sort((a, b) => p ? a[1] - b[1] : (b[0].zuletzt ?? b[0].am) - (a[0].zuletzt ?? a[0].am));
}
/** Wo ist man gerade? art: 'hier' auf feld, 'neu' auf einem vorschlag aus der Karte, 'nah' an feld (weg in Metern), 'offen' unbekannt */
export function standort(p, felder, vorschlag = () => null) {
  if (!p) return { art: 'offen' };
  const [feld, weg] = sortiert(felder, p)[0] ?? []; if (weg === 0) return { art: 'hier', feld };
  const v = vorschlag(p); if (v) return { art: 'neu', vorschlag: v };
  return feld && weg <= NAH ? { art: 'nah', feld, weg } : { art: 'offen' };
}
/** Geräte in der Reihenfolge, in der man sie zuletzt gefahren ist. Nie gefahrene stehen hinten. */
export const nachGebrauch = (geraete) => [...geraete].sort((a, b) => (b.zuletzt ?? 0) - (a.zuletzt ?? 0));
/** Kennung des Geräts, das zuletzt auf der Fläche war. Fahrten bis Version 14 kennen nur den Namen. */
export function zuletztAuf(feld, fahrten, geraete) {
  const f = fahrten.filter((x) => x.feld === feld).sort((a, b) => b.start - a.start)[0];
  return f && geraete.find((g) => f.geraetId ? g.id === f.geraetId : g.name === f.geraet)?.id || null;
}
/**
 * Welcher Traktor zum Gerät? Der, der es zuletzt gezogen hat. fest: Der Fahrer hat den Traktor gerade selbst gewählt, dann bleibt es dabei.
 * m: { traktoren, faehrt, geraete }
 */
export function traktorFuer(m, geraetId, fest) {
  const t = m.geraete.find((g) => g.id === geraetId)?.traktor; return !fest && m.traktoren.some((x) => x.id === t) ? t : m.faehrt;
}
