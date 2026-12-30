// Wünsche und Rückmeldungen: aufschreiben, auf dem Gerät merken, als lesbaren Text weitergeben. Reines Rechnen ohne Oberfläche.
// Eintrag: { id, art, text, am, version, geteilt }. geteilt: Zeitpunkt oder null. Kennungen in WUNSCHARTEN nie ändern, sie sind gespeichert.
export const WUNSCHARTEN = {
  wunsch: { name: 'Wunsch', frage: 'Was soll die App können? Zum Beispiel: Ich möchte sehen, wann ich welche Wiese gedüngt habe.' },
  problem: { name: 'Stört mich', frage: 'Was klappt nicht gut oder ist umständlich?' },
  lob: { name: 'Gefällt mir', frage: 'Was soll so bleiben?' },
};
export const wunschArt = (w) => WUNSCHARTEN[w.art] ?? WUNSCHARTEN.wunsch;
export const nochOffen = (liste) => liste.filter((w) => !w.geteilt);
/** iPhone, Android oder Computer. Mehr verrät der Text über das Gerät nicht. */
export const geraet = (kennung = navigator.userAgent, finger = navigator.maxTouchPoints) => /iPhone|iPod/.test(kennung) ? 'iPhone' : /iPad/.test(kennung) || (/Macintosh/.test(kennung) && finger > 1) ? 'iPad' : /Android/.test(kennung) ? 'Android' : 'Computer';

/** Text zum Verschicken, älteste zuerst. Steht für sich: Wer ihn bekommt, braucht die App nicht. */
export function wunschText(liste, von = '', womit = geraet()) {
  const tag = (t) => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }), sortiert = [...liste].sort((a, b) => a.am - b.am);
  return [`Rückmeldung zu Ackerlotse${von ? ` von ${von}` : ''} (${womit})`, ...sortiert.map((w, i) => `${sortiert.length > 1 ? `${i + 1}. ` : ''}${wunschArt(w).name}, ${tag(w.am)}, Version ${w.version}:\n${w.text.trim()}`)].join('\n\n');
}

const LANG = 6000; // Zeichen: Längere Adressen schneiden manche Apps ab
/** Adressen, die WhatsApp und Mail mit fertigem Text öffnen, den Empfänger wählt der Anwender. null: zu lang dafür */
export function sendeWege(text) {
  const t = encodeURIComponent(text);
  return t.length > LANG ? { whatsapp: null, mail: null } : { whatsapp: `https://wa.me/?text=${t}`, mail: `mailto:?subject=${encodeURIComponent('Rückmeldung zu Ackerlotse')}&body=${encodeURIComponent(text.replace(/\n/g, '\r\n'))}` };
}
