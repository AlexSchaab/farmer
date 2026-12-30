// Entscheidet, ob vor dem Mähwerk Steine kommen. Reine Rechnung ohne Oberfläche, damit sie sich testen lässt.
/**
 * lage: { x, y, kurs, tempo, genau } vom Handy.
 * werte: { versatz: Mähwerk vor (+) oder hinter (-) dem Handy, breite: Arbeitsbreite, abstand: Warnung ab so viel Metern,
 *          sekunden: mindestens so viel Vorlauf }
 */
export class Warner {
  constructor() { this.gesagt = new Set(); }

  pruefe(lage, steine, { versatz = 0, breite = 3, abstand = 25, sekunden = 6 }) {
    const { kurs } = lage, sin = Math.sin(kurs ?? 0), cos = Math.cos(kurs ?? 0);
    const wx = lage.x + (kurs == null ? 0 : sin * versatz), wy = lage.y + (kurs == null ? 0 : cos * versatz);
    const vorlauf = Math.max(abstand, (lage.tempo || 0) * sekunden);
    // GPS-Fehler verbreitert die Spur, aber begrenzt, sonst warnt jede Nachbarbahn.
    const spur = breite / 2 + Math.min(3, (lage.genau ?? 0) / 2);
    let naechster = null, neu = false, anzahl = 0; const kats = new Set();
    for (const s of steine) {
      const dx = s.x - wx, dy = s.y - wy;
      if (Math.abs(dx) > vorlauf * 1.6 + 10 || Math.abs(dy) > vorlauf * 1.6 + 10) { this.gesagt.delete(s.id); continue; }
      const r = s.r ?? 1;
      const vorn = kurs == null ? Math.hypot(dx, dy) : dx * sin + dy * cos, seite = kurs == null ? 0 : dx * cos - dy * sin;
      // Erst wenn der Stein hinter uns liegt oder weit weg ist, darf er wieder warnen.
      if (vorn < -(r + 4) || Math.hypot(dx, dy) > vorlauf * 1.4 + r) { this.gesagt.delete(s.id); continue; }
      if (vorn < -r || vorn > vorlauf || Math.abs(seite) > spur + r) continue;
      anzahl++; kats.add(s.kat ?? 'stein');
      const weg = Math.max(0, vorn - r);
      if (!naechster || weg < naechster.weg) naechster = { stein: s, weg, seite: seite < -breite / 5 ? 'links' : seite > breite / 5 ? 'rechts' : 'mitte' };
      if (!this.gesagt.has(s.id)) { this.gesagt.add(s.id); neu = true; }
    }
    return { naechster, neu, anzahl, kats, vorlauf, werk: [wx, wy] };
  }
}
