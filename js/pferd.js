// Das Titelbild der Startseite: ein Pferd über frisch gemähten Schwaden, im Licht der Tageszeit und in der Fellfarbe des eigenen Pferdes.
// Alles gezeichnet, keine Bilddateien. Eingaben kommen hier nie hinein, nur Schlüssel aus FELLE und LICHT.
export const FELLE = { // [Name, Fell, Schatten, Licht, Mähne, Mähne hell, Maul]
  fuchs: ['Fuchs', '#b4562a', '#8a3b1b', '#d98048', '#d98a4c', '#f3b679', '#7a3a24'],
  brauner: ['Brauner', '#7d452a', '#57301f', '#a5633d', '#211a19', '#4a3a35', '#2b1f1d'],
  rappe: ['Rappe', '#34383c', '#212528', '#59626a', '#15181a', '#434b52', '#1a1c1e'],
  schimmel: ['Schimmel', '#d9dcd8', '#aab3b3', '#f8f8f3', '#f4f3ec', '#bcc4c4', '#8b8f91'],
  falbe: ['Falbe', '#cfa261', '#a67a41', '#ebc88b', '#3a2c22', '#69503b', '#54402f'],
  isabell: ['Isabell', '#dca24c', '#b57a31', '#f4c77b', '#f6ead0', '#d8bf92', '#8d6040'],
};
export const LICHT = { // [Himmel oben, Himmel unten, Sonne, ferne Hügel, mittlere Hügel, Wiese, Schwaden, Himmel Mitte]
  morgen: ['#1d4660', '#f3a673', '#ffe2a8', '#7e7f83', '#46665f', '#2c5a45', '#4c7f55', '#6f8f98'],
  tag: ['#155f86', '#a9d8dc', '#fff3c4', '#6ba3a6', '#3f8069', '#2b7046', '#5b9c55', '#4c93ad'],
  abend: ['#23374f', '#f08a52', '#ffd08a', '#80595a', '#4a4a4d', '#28483b', '#4b6b46', '#97606a'],
  nacht: ['#0a141d', '#234d5c', '#e9efe4', '#1c3f4b', '#153138', '#10272a', '#1f423d', '#142a37'],
};
const STERNE = [[24, 60], [70, 28], [118, 84], [160, 40], [205, 18], [236, 70], [290, 34], [330, 88], [372, 52], [44, 118], [186, 112], [350, 20]];

const KOPF = 'M196 62C184 68 172 80 163 96C152 116 128 146 102 178C88 194 73 208 66 221C60 232 61 244 67 252C72 259 80 258 86 260C88 268 97 274 107 270C118 266 128 256 142 248C156 241 172 240 186 232C196 226 204 218 209 208C214 246 196 300 166 372L330 372C334 290 326 190 288 122C268 86 232 58 196 62Z';

function landschaft(l) {
  const [, , sonne, fern, mittel, wiese, schwad] = LICHT[l], nacht = l === 'nacht';
  // Schwaden laufen perspektivisch auf einen Punkt am Horizont zu
  const bahnen = Array.from({ length: 13 }, (_, i) => { const x = -420 + i * 100; return `M126 330C${126 + (x - 126) * .16} 362 ${126 + (x - 126) * .5} 400 ${x} 480h44C${126 + (x + 44 - 126) * .5} 400 ${126 + (x + 44 - 126) * .16} 362 126 330Z`; }).join('');
  return `<svg class="land" viewBox="0 0 390 460" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
${nacht ? STERNE.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? .9 : 1.5}" fill="${sonne}" opacity=".75"/>`).join('') : ''}
<circle class="sonne" cx="118" cy="${{ morgen: 292, tag: 236, abend: 300, nacht: 238 }[l]}" r="${nacht ? 19 : 32}" fill="${sonne}"/>
<path fill="${fern}" d="M-400 300C-300 268-200 296-90 286C-20 280 30 262 92 280C150 296 190 262 262 266C330 270 380 292 470 272C600 250 700 290 800 280V480H-400Z"/>
<path fill="${mittel}" d="M-400 322C-260 296-120 330-20 314C50 303 90 312 140 322C210 336 280 300 400 310C540 320 660 300 800 318V480H-400Z"/>
<path fill="${wiese}" d="M-400 344C-200 326 0 334 126 330C260 326 520 340 800 334V480H-400Z"/>
<path fill="${schwad}" d="${bahnen}"/></svg>`;
}
function pferd(f) {
  const [, fell, schatten, licht, maehne, hell, maul] = FELLE[f];
  return `<svg class="pferd" viewBox="50 0 300 360" aria-hidden="true"><defs><clipPath id="kopf"><path d="${KOPF}"/></clipPath></defs>
<path class="ohr" fill="${schatten}" d="M214 66C212 44 220 26 232 14C240 30 242 52 234 74Z"/>
<path fill="${fell}" d="${KOPF}"/>
<g clip-path="url(#kopf)">
<path fill="${schatten}" d="M209 208C222 176 216 150 236 128C262 176 250 280 214 372H150C190 310 214 250 209 208Z"/>
<path fill="${schatten}" d="M86 260C104 252 118 236 138 226C160 216 186 220 206 200L214 214L190 250L100 290Z" opacity=".75"/>
<path fill="${licht}" d="M196 58C172 62 158 92 150 112C130 144 100 172 72 206L84 210C110 184 142 154 164 118C172 100 186 84 206 76Z"/>
<path fill="${maul}" d="M50 204C74 204 92 214 98 230C102 246 104 262 112 276L60 284Z"/>
</g>
<path fill="none" stroke="${schatten}" stroke-width="3" stroke-linecap="round" d="M206 150C216 172 210 196 192 210"/>
<path d="M74 222c5-6 13-4 13 2c-1 6-8 8-13 5z" fill="#120d0c"/><path d="M69 252c10-1 18-4 27-10" fill="none" stroke="#120d0c" stroke-width="2.4" stroke-linecap="round"/>
<g class="auge"><path d="M156 124c7-8 19-8 25 1c-6 9-18 10-25-1z" fill="#160f0d"/><circle cx="166" cy="122" r="2.3" fill="#fff"/></g><path d="M152 119c9-10 22-10 31 0" fill="none" stroke="${schatten}" stroke-width="3.4" stroke-linecap="round"/>
<g fill="none" stroke="#ffd23f" stroke-width="7.5" stroke-linejoin="round"><path d="M112 164C122 180 136 206 141 247"/><path d="M137 210C160 200 184 176 199 150C210 128 214 104 215 78"/></g><circle cx="139" cy="211" r="8" fill="none" stroke="#fff3c4" stroke-width="4"/>
<path fill="${maehne}" d="M200 64C232 48 272 70 300 112C336 164 346 250 352 372H286C292 320 268 312 280 268C254 262 268 226 254 206C262 180 240 172 244 146C228 140 232 112 214 104C214 90 206 80 200 64Z"/>
<path fill="none" stroke="${hell}" stroke-width="5" stroke-linecap="round" d="M226 72C262 86 284 124 290 168M252 118C278 156 290 196 296 244M268 196C290 232 300 280 304 340M290 116C318 164 328 236 332 330"/>
<path fill="${maehne}" d="M206 60C190 62 176 78 170 104C182 98 190 100 196 90C200 102 212 96 216 78Z"/>
<path class="ohr vorn" fill="${fell}" d="M190 70C182 44 188 22 200 6C212 22 220 46 214 72Z"/><path class="ohr vorn" fill="${schatten}" d="M197 64C192 46 194 32 201 20C208 34 210 50 206 66Z"/></svg>`;
}
export const szene = (licht, fell) => landschaft(licht) + pferd(FELLE[fell] ? fell : 'fuchs');
