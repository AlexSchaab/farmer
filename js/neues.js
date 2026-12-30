// Was ist neu? Neueste Version zuerst, in Worten für den Landwirt. Bei jeder neuen Version oben einen Eintrag ergänzen.
// npm test prüft, dass der oberste Eintrag zur Version passt.
export const NEUES = [
  { version: 9, am: '2026-12-30', punkte: ['„Was wünschst du dir?“ unten auf der Startseite: Schreib auf, was die App können soll, was dich stört oder was dir gefällt.', 'Deine Wünsche bleiben gemerkt. Senden kannst du sie sofort oder später gesammelt, zum Beispiel über WhatsApp oder Mail.'] },
  { version: 8, am: '2026-12-30', punkte: ['Dein Schlepper ist auf der Startseite: tagsüber ganz nah, morgens, abends und nachts mit Licht auf der Wiese.', 'Himmel und Wolken gehen mit der Tageszeit, das Rundumlicht blinkt.'] },
  { version: 7, am: '2026-12-30', punkte: ['Nicht nur Steine: Merk dir auch Kanaldeckel, Baumstümpfe, Masten, Löcher, Nassstellen und mehr. Die Warnung sagt an, was kommt.', 'Beim Fahren: „Etwas anderes“ antippen, die Stelle ist sofort festgehalten. Dann in Ruhe auswählen, was es ist.', 'Eigene Kategorien legst du unter Einstellungen > Eigene Kategorien an.', 'Zum Teilen sollten beide Handys diese Version haben.'] },
  { version: 6, am: '2026-12-30', punkte: ['„Steine teilen“: Schick deine Steine und Flächen an ein anderes Handy, auch von iPhone zu Android. Dort werden sie zusammengeführt.', 'Räumst du einen Stein, verschwindet er nach dem nächsten Teilen auch auf dem anderen Handy.'] },
  { version: 5, am: '2026-12-30', punkte: ['Diese Übersicht: Hier siehst du, was mit jeder Version dazugekommen ist.', 'Die Versionsnummer steht unten auf der Startseite.'] },
  { version: 4, am: '2026-12-30', punkte: ['Küchentest: Der Stein bleibt besser an seinem Platz, weil der Kreisel die Drehung misst.', '„Ich stehe am Stein“ stellt die Position im Küchentest wieder richtig.', '„Hat nicht geklappt“ hält die Messdaten fest. Den Bericht kannst du per Mail, WhatsApp oder AirDrop teilen.'] },
  { version: 3, am: '2026-12-30', punkte: ['Startseite mit persönlichem Gruß, deinem Hof und deinem Pferd.', 'Deine Flächen und dein Jahr auf einen Blick.'] },
  { version: 2, am: '2026-12-30', punkte: ['Erste Fassung: Flächen antippen oder einzeichnen, Steine merken und vor Steinen gewarnt werden.', 'Küchentest zum Ausprobieren ohne Schlepper.', 'Karte ohne Internet, Luftbild mit Internet.', 'QR-Code zum Teilen der App.'] },
];
/** Einträge, die seit der zuletzt gesehenen Version dazugekommen sind */
export const seit = (version) => NEUES.filter((n) => n.version > version);
