// Welches Gerät ist das, und wo schaltet man dort Standort, Mitteilungen und Sensoren wieder frei? Reine Texte, die Blätter dazu stehen in rechteblatt.js.

/** system: 'iphone' | 'android' | 'rechner', browser: 'chrome' | 'safari' | 'anderer', app: vom Home-Bildschirm gestartet */
export function umgebung(kennung = navigator.userAgent, finger = navigator.maxTouchPoints, app = matchMedia('(display-mode: standalone)').matches || !!navigator.standalone) {
  const system = /iPhone|iPad|iPod/.test(kennung) || (/Macintosh/.test(kennung) && finger > 1) ? 'iphone' : /Android/.test(kennung) ? 'android' : 'rechner';
  const fremd = /SamsungBrowser|EdgA?\/|OPR\/|Firefox|CriOS|FxiOS|EdgiOS/.test(kennung);
  return { system, app, browser: fremd ? 'anderer' : system === 'iphone' ? 'safari' : /Chrome\//.test(kennung) ? 'chrome' : 'anderer' };
}

export const NAME = { standort: 'Standort', mitteilungen: 'Mitteilungen', bewegung: 'Bewegungssensoren' };
/** Der Weg von Hand als Liste von Schritten, dazu ein Hinweis, falls es daran nicht liegt. */
export function anleitung(recht, { system, browser, app }, seite) {
  if (system === 'iphone') {
    if (recht === 'bewegung') return { schritte: ['Schließ die App ganz: vom unteren Rand nach oben wischen, kurz halten und Ackerlotse nach oben wegschieben.', 'Öffne sie wieder und starte den Küchentest.', 'Tippe bei der Frage nach Bewegung und Ausrichtung auf „Erlauben“.'] };
    if (recht === 'mitteilungen') return { schritte: ['Öffne die App „Einstellungen“ auf dem iPhone.', 'Tippe auf „Mitteilungen“.', 'Such „Ackerlotse“ in der Liste und tippe darauf.', 'Schalte „Mitteilungen erlauben“ ein.'] };
    return {
      schritte: ['Öffne die App „Einstellungen“ auf dem iPhone.', 'Tippe auf „Datenschutz & Sicherheit“, dann auf „Ortungsdienste“. Der Schalter ganz oben muss an sein.', browser === 'anderer' ? 'Tippe in der Liste auf deinen Browser.' : 'Tippe auf „Safari-Websites“. Steht „Ackerlotse“ selbst in der Liste, nimm das.', 'Wähle „Beim Verwenden der App“ und schalte „Genauer Standort“ ein.', 'Komm hierher zurück und tippe auf „Nochmal versuchen“.'],
      sonst: 'War dort schon alles erlaubt? Nach mehrmaligem Ablehnen fragt das iPhone eine Zeit lang nicht mehr. Schließ die App ganz und versuch es morgen noch einmal.',
    };
  }
  if (system === 'android' && recht === 'mitteilungen' && app) return { schritte: ['Halte das Ackerlotse-Symbol auf dem Startbildschirm gedrückt.', 'Tippe auf „App-Info“ oder das kleine „i“.', 'Tippe auf „Benachrichtigungen“ und schalte sie ein.'] };
  const punkt = recht === 'mitteilungen' ? 'Benachrichtigungen' : NAME[recht];
  if (system === 'android') return {
    schritte: browser === 'chrome' ? ['Öffne Chrome und tippe oben rechts auf die drei Punkte.', 'Tippe auf „Einstellungen“, dann auf „Website-Einstellungen“.', `Tippe auf „${punkt}“ und in der Liste auf „${seite}“.`, 'Wähle „Zulassen“ und komm hierher zurück.'] : ['Öffne die Einstellungen deines Browsers.', `Such dort die Berechtigungen für Websites und darin „${punkt}“.`, `Erlaube es für „${seite}“ und komm hierher zurück.`],
    ...(recht === 'standort' && { sonst: 'War dort schon alles erlaubt? Dann ist vielleicht der Standort am Handy aus. Wische von oben nach unten und schalte „Standort“ ein.' }),
  };
  return { schritte: ['Klicke im Browser auf das Symbol links neben der Adresse.', `Stell „${punkt}“ auf „Zulassen“.`, 'Lade die Seite neu.'] };
}
