// Zeichnet Traktor, Handy und Gerät von oben, maßstäblich, mit den Buchstaben der Eingabefelder. Es kommen nur Zahlen hinein, kein Text vom Nutzer.
const B = 340, H = 230, RAND = 24;
/** geraete: alles, was dran ist. was: 'traktor' | 'geraet' (mit Maßen, nur für eines) | 'alles'. Fahrtrichtung ist oben. */
export function skizze(t, geraete, was) {
  const dran = was === 'traktor' ? [] : geraete, linieVon = (g) => g.lage === 'vorn' ? t.vorn + g.laenge : g.lage === 'hinten' ? -t.hinten - g.laenge : g.laenge, halb = (g) => Math.max(g.breite, g.wurf ?? 0) / 2 + .3;
  const oben = Math.max(t.vorn, 1, ...dran.map(linieVon)) + .5, unten = Math.min(-t.hinten, -1.4, ...dran.map(linieVon)) - .5;
  const links = Math.min(-t.breite / 2 - 1.3, t.handy - .8, ...dran.map((g) => g.seite - halb(g))), rechts = Math.max(t.breite / 2 + 1.3, t.handy + .8, ...dran.map((g) => g.seite + halb(g)));
  const s = Math.min((B - RAND * 2) / (rechts - links), (H - RAND * 2) / (oben - unten)), x0 = B / 2 - (links + rechts) / 2 * s, y0 = H / 2 + (oben + unten) / 2 * s;
  const X = (m) => (x0 + m * s).toFixed(1), Y = (m) => (y0 - m * s).toFixed(1), n = (m) => (m * s).toFixed(1);
  const kasten = (x, y, b, h, k, r = 2) => `<rect class="${k}" x="${X(x - b / 2)}" y="${Y(y + h / 2)}" width="${n(b)}" height="${n(h)}" rx="${r}"/>`;
  const marke = (x, y, z) => { const px = Math.max(11, Math.min(B - 11, x0 + x * s)), py = Math.max(11, Math.min(H - 11, y0 - y * s)); return `<g class="marke-s" transform="translate(${px.toFixed(1)} ${py.toFixed(1)})"><circle r="10"/><text y="4.500">${z}</text></g>`; };
  const mass = (x1, y1, x2, y2, z) => {
    if (Math.hypot(x1 - x2, y1 - y2) < .03) return marke(x1, y1, z);
    const quer = Math.abs(y1 - y2) < .001, e = 5, strich = (x, y) => quer ? `M${X(x)} ${+Y(y) - e}v${e * 2}` : `M${+X(x) - e} ${Y(y)}h${e * 2}`;
    return `<path class="mass" d="M${X(x1)} ${Y(y1)}L${X(x2)} ${Y(y2)}${strich(x1, y1)}${strich(x2, y2)}"/>${marke((x1 + x2) / 2, (y1 + y2) / 2, z)}`;
  };
  const rb = Math.min(.5, t.breite / 4), aussen = t.breite / 2 - rb / 2, vorne = Math.max(.2, t.vorn - .9);
  let z = `<path class="rumpf" d="M${X(0)} ${Y(-t.hinten)}V${Y(t.vorn)}M${X(-.35)} ${Y(-t.hinten)}h${n(.7)}M${X(-.35)} ${Y(t.vorn)}h${n(.7)}"/>`;
  z += kasten(-aussen, -.4, rb, 1.6, 'rad') + kasten(aussen, -.4, rb, 1.6, 'rad') + kasten(-aussen + .08, vorne, rb * .75, 1, 'rad') + kasten(aussen - .08, vorne, rb * .75, 1, 'rad');
  if (t.vorn > .6) z += kasten(0, (t.vorn - .3 + .5) / 2, .9, Math.max(.2, t.vorn - .8), 'haube', 4);
  z += kasten(0, -.1, Math.min(1.5, t.breite - rb * 2 + .3), 1.5, 'kabine', 5);
  for (const g of dran) {
    const linie = linieVon(g), an = g.lage === 'vorn' ? t.vorn : g.lage === 'hinten' ? -t.hinten : 0;
    if (g.lage !== 'mitte') z += `<path class="arm" d="M${X(0)} ${Y(an)}V${Y((an + linie) / 2)}L${X(g.seite)} ${Y(linie)}"/>`;
    if (g.wurf > g.breite) z += kasten(g.seite, linie, g.wurf, .5, 'wurf');
    z += kasten(g.seite, linie, g.breite, .32, 'werk', 3);
  }
  if (was === 'traktor') z += mass(-t.breite / 2 - .55, 0, -t.breite / 2 - .55, t.vorn, 'A') + mass(-t.breite / 2 - .55, 0, -t.breite / 2 - .55, -t.hinten, 'B') + mass(-t.breite / 2, -t.hinten - .15, t.breite / 2, -t.hinten - .15, 'C') + mass(0, .75, t.handy, .75, 'D');
  if (was === 'geraet') {
    const [g] = dran, linie = linieVon(g), weg = g.lage === 'vorn' ? .55 : -.55, an = g.lage === 'vorn' ? t.vorn : g.lage === 'hinten' ? -t.hinten : 0, px = (g.seite > 0 ? -1 : 1) * (t.breite / 2 + .55);
    z += mass(g.seite - g.breite / 2, linie + weg, g.seite + g.breite / 2, linie + weg, 'A') + mass(px, an, px, linie, 'B');
    if (g.seite) z += mass(0, linie, g.seite, linie, 'C');
    if (g.wurf) z += marke(g.seite + g.wurf / 2, linie, 'D');
  }
  z += `<rect class="handy" x="${(+X(t.handy) - 5).toFixed(1)}" y="${(+Y(0) - 8).toFixed(1)}" width="10" height="16" rx="2.500"/>`;
  return `<svg viewBox="0 0 ${B} ${H}" role="img" aria-label="Traktor von oben mit Handy${dran.length ? dran.length > 1 ? ' und Geräten' : ' und Gerät' : ''}. Gefahren wird nach oben.">${z}</svg>`;
}
