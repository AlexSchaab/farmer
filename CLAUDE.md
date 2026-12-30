# Ackerlotse (Steinkarte-PWA)

- Kein Build, keine Abhängigkeiten. Aufbau und Ablauf stehen in `README.md`.
- Nach jeder Änderung an der App: oben in `js/neues.js` einen Eintrag für die neue Version ergänzen (kurz, in Worten für den Landwirt), `node stempel.mjs` ausführen, `npm test`. Ohne Stempel bekommt kein Gerät das Update.
- `ORIGIN` in `js/geo.js` nie ändern: Alle gespeicherten Flächen und Steine sind Meter um diesen Punkt.
- Teststeine (`test: true`) dürfen nie in einer echten Fahrt auftauchen.
- Updates starten die App nur neu, wenn keine Fahrt läuft und nichts offen ist (`frei` in `js/app.js`).
- Fehlerberichte vom Nutzer mit `node werkstatt/bericht.mjs datei.txt` lesen und nie einchecken. Ändert sich ein Kanal in `js/protokoll.js`, auch das Skript anpassen.
