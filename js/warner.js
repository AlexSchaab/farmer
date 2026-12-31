// Entscheidet, ob vor dem Gerät etwas im Weg ist. Reine Rechnung ohne Oberfläche, damit sie sich testen lässt.
import { art, katVon } from './arten.js';
/**
 * lage: { x, y, kurs, tempo, genau } vom Handy.
 * werte: { werke: je angehängtem Gerät { versatz: vor (+) oder hinter (-) dem Handy, seite: Gerätemitte rechts (+) oder links (-) vom Handy, breite: Arbeitsbreite },
 *          schlepper: { versatz, seite, breite } für den Traktor selbst, abstand: Warnung ab so viel Metern, sekunden: mindestens so viel Vorlauf }
 * Steine treffen nur die Geräte. Masten, Löcher und Ähnliches (breit in arten.js) treffen auch den Traktor.
 * naechster: { stein, weg: bis zum ersten Gerät, das ihn trifft, seite, werke: Nummern aller Geräte, die ihn noch treffen }. Gewarnt wird, bis das letzte vorbei ist.
 */
export class Warner {
  constructor() { this.gesagt = new Set(); }

  pruefe(lage, steine, { werke, schlepper = null, abstand = 25, sekunden = 6 }) {
    const { kurs } = lage, sin = Math.sin(kurs ?? 0), cos = Math.cos(kurs ?? 0), beide = schlepper ? [...werke, schlepper] : werke;
    const vorlauf = Math.max(abstand, (lage.tempo || 0) * sekunden), rand = Math.max(...beide.map((t) => Math.hypot(t.versatz, t.seite)));
    // GPS-Fehler verbreitert die Spur, aber begrenzt, sonst warnt jede Nachbarbahn.
    const unsicher = Math.min(3, (lage.genau ?? 0) / 2);
    let naechster = null, neu = false, anzahl = 0; const kats = new Set();
    for (const s of steine) {
      const dx = s.x - lage.x, dy = s.y - lage.y, r = s.r ?? 1;
      if (Math.abs(dx) > vorlauf * 1.6 + 10 + rand || Math.abs(dy) > vorlauf * 1.6 + 10 + rand) { this.gesagt.delete(s.id); continue; }
      let treffer = null, vorbei = true; const trifft = [];
      for (const t of art(katVon(s)).breit ? beide : werke) {
        // Ohne Fahrtrichtung ist nicht klar, wo das Gerät ist. Dann zählt der Abstand zum Handy.
        const vorn = kurs == null ? Math.hypot(dx, dy) : dx * sin + dy * cos - t.versatz, seite = kurs == null ? 0 : dx * cos - dy * sin - t.seite;
        if (vorn >= -(r + 4) && Math.hypot(vorn, seite) <= vorlauf * 1.4 + r) vorbei = false;
        if (vorn < -r || vorn > vorlauf || Math.abs(seite) > t.breite / 2 + unsicher + r) continue;
        if (t !== schlepper) trifft.push(werke.indexOf(t));
        const weg = Math.max(0, vorn - r); if (!treffer || weg < treffer.weg) treffer = { stein: s, weg, seite: seite < -t.breite / 5 ? 'links' : seite > t.breite / 5 ? 'rechts' : 'mitte' };
      }
      // Erst wenn der Stein hinter uns liegt oder weit weg ist, darf er wieder warnen.
      if (vorbei) { this.gesagt.delete(s.id); continue; }
      if (!treffer) continue; treffer.werke = trifft;
      anzahl++; kats.add(katVon(s)); if (!naechster || treffer.weg < naechster.weg) naechster = treffer;
      if (!this.gesagt.has(s.id)) { this.gesagt.add(s.id); neu = true; }
    }
    return { naechster, neu, anzahl, kats, vorlauf };
  }
}
