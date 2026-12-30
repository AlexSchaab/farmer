// Kleine Helfer: Elemente, Einstellungen, Ton, Sprache, Vibration, Hinweis, wacher Bildschirm.
export function el(was, attrs, ...kinder) {
  const [tag, ...klassen] = was.split('.');
  const n = document.createElement(tag || 'div');
  if (klassen.length) n.className = klassen.join(' ');
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kinder.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || (v === false && !k.startsWith('aria-'))) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'html') n.innerHTML = v; // nur für eigene Zeichnungen, nie für Eingaben
    else n.setAttribute(k, v === true && !k.startsWith('aria-') ? '' : v);
  }
  n.append(...kinder.flat(3).filter((k) => k != null && k !== false));
  return n;
}
export const knopf = (text, tipp, klasse = '', attrs = {}) => el(`button${klasse && '.' + klasse.split(' ').join('.')}`, { type: 'button', ...attrs, onclick: (e) => { ton.tipp(); tipp?.(e); } }, text);

// breite und versatz gelten seit Version 10 nicht mehr, geraetblatt.js macht daraus einmal das erste Gerät.
const VORGABE = { breite: 3, versatz: 3, abstand: 25, ton: true, sprache: true, thema: 'auto', luftbild: false, ortsfrage: true, schritt: 3.5, tipps: true };
export const werte = { ...VORGABE };
export const speicher = {
  lies(k, d) { try { return JSON.parse(localStorage.getItem('ackerlotse.' + k)) ?? d; } catch { return d; } },
  setze(k, v) { try { localStorage.setItem('ackerlotse.' + k, JSON.stringify(v)); } catch { /* privater Modus */ } },
};
Object.assign(werte, speicher.lies('werte', {}));
export function stelle(k, v) { werte[k] = v; speicher.setze('werte', werte); }

// ---- Ton ----
let ac, haupt;
export function audio() {
  if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); haupt = ac.createGain(); haupt.connect(ac.destination); }
  if (ac.state !== 'running') ac.resume().catch(() => {});
  return ac;
}
addEventListener('pointerdown', audio, { capture: true });
export function note(f, start = 0, dauer = .15, { art = 'triangle', vol = .4, bis } = {}) {
  if (!werte.ton || !audio()) return;
  const t = ac.currentTime + start, o = ac.createOscillator(), g = ac.createGain();
  o.type = art; o.frequency.setValueAtTime(f, t); if (bis) o.frequency.exponentialRampToValueAtTime(bis, t + dauer);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + dauer);
  o.connect(g).connect(haupt); o.start(t); o.stop(t + dauer + .02);
}
export const vib = (m) => { try { navigator.vibrate?.(m); } catch { /* nicht überall erlaubt */ } };
export const ton = {
  tipp() { note(420, 0, .05, { vol: .12, bis: 560 }); vib(8); },
  stein() { note(180, 0, .16, { art: 'square', vol: .45, bis: 70 }); note(880, .07, .16, { vol: .4 }); vib(45); },
  warnung() { for (const t of [0, .2, .4]) note(1180, t, .14, { art: 'square', vol: .7 }); vib([180, 70, 180, 70, 180]); },
  nah() { note(1500, 0, .07, { art: 'square', vol: .5 }); vib(30); },
  gut() { note(523, 0, .12); note(784, .1, .22); vib(25); },
};
export function sprich(text) {
  if (!werte.sprache || !('speechSynthesis' in window)) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; u.rate = 1.1; const v = speechSynthesis.getVoices().find((x) => x.lang.startsWith('de')); if (v) u.voice = v; speechSynthesis.speak(u); } catch { /* ohne Stimme bleiben Ton und Bild */ }
}

let uhr;
export function melde(text, ms = 3200) { const h = document.getElementById('hinweis'); h.textContent = text; h.className = 'da'; clearTimeout(uhr); uhr = setTimeout(() => { h.className = ''; }, ms); }

// ---- Bildschirm wach halten ----
let wach = null, sollWach = false;
export async function wachBleiben(an) {
  sollWach = an;
  try { if (an && !wach && !document.hidden) { wach = await navigator.wakeLock?.request('screen'); wach?.addEventListener('release', () => { wach = null; }); } if (!an) { await wach?.release(); wach = null; } } catch { /* nicht überall erlaubt */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && sollWach) wachBleiben(true); });
