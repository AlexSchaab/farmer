// Das Titelbild der Startseite in Ebenen: gerechneter Himmel nach Sonnenstand, ziehende Wolken, davor der freigestellte Schlepper.
// Die Bilder baut werkstatt/bilder.py. Tagsüber steht der Schlepper nah, morgens, abends und nachts mit Licht auf der Wiese.
export const LICHT = { // [Himmel oben, Mitte, unten, Wolken]
  morgen: ['#1d4660', '#6f8f98', '#f3a673', '#ffd9bd'],
  tag: ['#0f557c', '#3f8fb0', '#a9d8dc', '#ffffff'],
  abend: ['#23374f', '#97606a', '#f08a52', '#ffb389'],
  nacht: ['#0a141d', '#142a37', '#2a5262', '#6d8b98'],
};
const STERNE = [[24, 60], [70, 28], [118, 84], [160, 40], [205, 18], [236, 70], [290, 34], [330, 88], [372, 52], [44, 118], [186, 112], [350, 20], [268, 128], [310, 168], [362, 140]];
// Lampen auf dem Foto: [links %, oben %, Breite %, Farbe]. Das Rundumlicht blinkt.
const LAMPEN = { abend: [[19.5, 66, 26, 'warm'], [25.6, 66.6, 18, 'warm'], [64.2, 58.2, 30, 'warm'], [72, 29.3, 22, 'rundum']], tag: [[29.2, 39.4, 20, 'rundum']] };

export const himmelBild = (l) => `${l === 'nacht' ? `<svg viewBox="0 0 390 460" preserveAspectRatio="xMidYMin slice">${STERNE.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? .7 : 1.2}" fill="#e9efe4" opacity=".7"/>`).join('')}</svg>` : ''}<i class="wolken" style="background:${LICHT[l][3]}"></i>`;
export function schlepper(l) {
  const bild = l === 'tag' ? 'tag' : 'abend';
  return `<div class="schlepper ${bild} ${l}"><img src="bilder/${bild}.webp" width="1200" height="${l === 'tag' ? 1500 : 1250}" alt="" decoding="async">${LAMPEN[bild].map(([x, y, b, art]) => `<i class="lampe ${art}" style="left:${x}%;top:${y}%;width:${b}%"></i>`).join('')}</div>`;
}
