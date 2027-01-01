# Ackerlotse

Steinkarte für Landwirte: Fläche antippen, beim Mähen auf STEIN tippen, beim nächsten Mal rechtzeitig gewarnt werden. Installierbare PWA, offline nutzbar, ohne Konto. Alle Daten bleiben auf dem Gerät, bis man sie selbst teilt oder den Hof gemeinsam nutzt. Reines HTML, CSS und JavaScript ohne Build-Schritt und ohne Abhängigkeiten, gleiches Gerüst wie Trubel, Bonbuch und ZapBank.

„Ackerlotse“ ist ein Arbeitsname.

## Starten und testen

`npm start`, dann `http://localhost:8000` öffnen. Tests: `npm test`. Standort und Sensoren gibt es am Handy nur über HTTPS, also über GitHub Pages.

**Küchentest:** Fläche eintragen, „Küchentest“ antippen. Drinnen springt GPS um 10 bis 30 Meter, deshalb zählt die App Schritte und misst die Drehung mit dem Kreisel. Der Kompass stellt nur den Anfang ein und gleicht langsam ab, weil Metall ihn drinnen verbiegt. „Ich stehe am Stein“ stellt den Ort wieder richtig, wenn sich über viele Schritte Fehler summieren. Ein Schritt zählt auf dem Feld als 2, 3,5 oder 6 Meter. Ohne Sensoren, etwa am Rechner, lenkt man mit dem Finger oder den Pfeiltasten.

**Steine teilen:** Ein Gerät schickt einen Link, in dem Steine und Flächen gepackt hinter dem `#` stecken (`alsLink()`), ab 8000 Zeichen eine Datei. Das andere führt zusammen. Es gibt keinen Server, der Teil hinter dem `#` verlässt das Gerät nur in der Nachricht. Auf Android öffnet der Link die App oder Chrome, beide haben dieselben Daten. Installiert nimmt die App Dateien und Nachrichten auch aus dem Teilen-Menü (`share_target`). Änderungen daran holt Chrome erst nach bis zu 24 Stunden, bei geschlossener App, am Ladekabel und im WLAN. Von Hand geht es über `about://webapks`. iOS kennt kein `share_target` und öffnet Links in Safari, das andere Daten hat als die App auf dem Home-Bildschirm. Deshalb geht es dort über „Kopieren“ und „Steine einfügen“. Regeln in `mische()`: Der neuere Stand gewinnt, bis 2,5 Meter Abstand gilt es als derselbe Stein, geräumt gewinnt gegen ältere Treffer. `auch` merkt sich die Kennungen vom anderen Gerät, so ändert zweimal Einlesen nichts. Gelöschte Flächen werden nicht weitergemeldet. Version 6 und älter kennt keine Kategorien und zeigt alles als Stein. Kommt so ein Punkt zurück, bleibt die hier bekannte Kategorie erhalten.

**Gemeinsamer Hof:** „Hof teilen“ hält mehrere Handys von selbst auf demselben Stand. Jedes behält seine eigene Kopie und arbeitet ohne Netz weiter. Der Rechenteil steht in `js/hofteilen.js`, die Blätter in `js/hofblatt.js`, der Speicher ist der Worker in `hofspeicher/`. Das Geheimnis steckt nur im Einladungslink (`#hof=`) und auf den Handys (`ackerlotse.hof`, nicht in der Sicherung). Daraus entstehen Adresse und Schlüssel (HKDF, AES-GCM), der Speicher sieht nur Verschlüsseltes. Geteilt wird, was `packe()` enthält. Eine Runde (`gleicheAb()`) holt den Stand, führt mit `mische(…, { hof: true })` zusammen und legt nur ab, was dort fehlt, sonst schaukeln sich zwei Handys mit eigenen Kennungen auf. Abgeglichen wird beim Öffnen, nach Änderungen und jede Minute, nie während einer Fahrt. Ist ein Blatt offen, geht nur Eigenes raus. Gelöschte Flächen stehen mit `hof: true` in `geraeumt`. Das gilt nur im gemeinsamen Hof, „Steine teilen“ löscht weiterhin keine Flächen. Deshalb Flächen immer mit `loesche()` löschen. Kommt ein Feld in `packe()` dazu, lassen ältere Versionen es beim Ablegen weg. Ist das schlimm, `format` erhöhen, dann warten ältere Apps auf ihr Update.

**Gemähte Flächen:** `js/gemaeht.js` rechnet aus den Fahrten eines Tages, welche Flächen gemäht sind: gefahrene Meter auf der Fläche mal Breite. Unter 15 % gilt sie als nur überfahren, unter 70 % als erst zum Teil gemäht. Es zählen Fahrten mit `getan: 'gemäht'`, bei älteren entscheidet das Gerät. Haken von Hand liegen je Tag im Local Storage unter `ackerlotse.gemaeht`. „Liste senden“ schickt lesbaren Text mit Kartenlinks und dazu das Paket vom Steine-Teilen, nur mit diesen Flächen und mit `wenden` darin. Version 21 und älter überliest `wenden` und führt nur zusammen. Der Empfänger hat die Liste unter `ackerlotse.wenden`, bis er sie weglegt. Beides gehört nicht zur Sicherung.

**Was steht an:** `js/route.js` bestimmt die nächste Fläche und baut die Adressen für Google Maps und Apple Karten, der Start ist dort immer der jetzige Ort. Die Liste liegt im Local Storage unter `ackerlotse.route` als `[{ id, am, hand }]` in Fahrreihenfolge. Fertig ist eine Fläche, wenn sie seit `am` zu 70 % befahren oder von Hand abgehakt ist. Zuerst kommt die eigene Liste, danach offene Flächen aus Listen zum Wenden, die nächstgelegene zuerst.

**Kategorien:** Die Vorauswahl steht in `js/arten.js`, eigene liegen in `kategorien`. Jeder Punkt trägt seine Kategorie in `kat`, ohne Angabe ist es ein Stein. Kennungen der Vorauswahl nie ändern, sie stehen in gespeicherten Punkten. Gelöschte eigene Kategorien bleiben mit `weg` erhalten, damit alte Punkte ihren Namen behalten.

**Landwirte:** Kollegen, für die man fährt, liegen in `landwirte` (`js/landwirte.js`). Eine Fläche gehört über `landwirt` zu einem davon, `null` oder ohne Angabe zum eigenen Hof. Hindernisse haben keine eigene Zuordnung, es zählt die Fläche, auf der sie liegen. Die Fahrt merkt sich ihn ebenfalls als `landwirt`: Ohne ausdrückliche Wahl (`auto`) folgt er der Fläche mit den meisten gefahrenen Metern, siehe `hauptfeld()` in `js/fahrt.js`. Gewarnt wird immer vor allen Hindernissen, egal welches Profil gewählt ist. Beim Teilen gehen Name und Farbe mit, die Notiz nicht. Version 10 und älter kennt keine Landwirte und lässt die Angabe weg, hier bleibt sie dann erhalten.

**Losfahren:** Die Startkarte auf der Startseite ist immer schon ausgefüllt, ein Tipp auf „Losfahren“ genügt. Was die App selbst weiß, steht in `js/startklar.js`: Fläche unter dem Schlepper, nächste Fläche, zuletzt gefahrenes Gerät, passender Traktor. Fragen vor der Fahrt gibt es nur vor der allerersten. Neue Angaben bitte erraten und änderbar machen, nicht abfragen. Im Stand zeigt die Fahrt das Gerät an, dort lässt es sich berichtigen (`setzeGeraete()`).

**Standortprüfung:** Wählt man eine Fläche selbst aus, vergleicht `daneben()` in `js/erkennung.js` die erste brauchbare Ortung mit der gewählten Fläche. Gefragt wird ab 50 Metern neben dem Rand, auf einer anderen eingetragenen Fläche ab 10 Metern, jeweils zuzüglich der gemeldeten Ungenauigkeit. „Abbrechen“ verwirft die Fahrt. Nach fünfmal Weiterfahren lässt sich die Frage abstellen (`ortsfrage`).

**Traktor und Geräte:** Jeder Traktor wird einmal vom Handy aus gemessen, jedes Gerät vom Anbaupunkt am Traktor. Alle stehen in `traktoren`, `traktor` ist der gerade gewählte. Ein Gerät merkt sich in `traktor` die Kennung des Traktors, der es zuletzt gezogen hat. So bleibt beim Gerätewechsel nur ein Tipp. `masse()` rechnet daraus alles vom Handy aus. Liegt im Local Storage unter `ackerlotse.maschinen` und ist Teil der Sicherung, nicht des Teilens. Kennungen in `GERAETE` nie ändern. Übliche Maße dort sind Schätzwerte, `gemessen` merkt sich, ob nachgemessen wurde. Steine warnen nur in der Spur des Geräts, Kategorien mit `breit` auch in der des Traktors.

**Mehrere Geräte zugleich:** `aktiv` ist das zuerst gewählte Gerät, `dazu` sind die weiteren, `dran()` liefert alle von vorn nach hinten. `gespannMasse()` rechnet `masse()` je Gerät (`werke`), jedes warnt, malt und zieht nach in seiner eigenen Spur. `flaeche` ist die gemeinsame Breite ohne Überlappung. Eine Fahrt merkt sich bei mehreren `geraetIds`, daraus macht `gespanne()` die Kombinationen auf der Startkarte. Bei STEIN liegt der Punkt zuerst in der Mitte zwischen den Geräten, die Antwort auf „Welches Gerät war es?“ rückt ihn an die richtige Stelle.

**Führung und Hinweise:** Texte, erste Schritte, Küchentest-Übung und „Wie geht das?“ stehen in `js/anleitung.js`, gezeigt werden sie über `js/tipps.js`. Ein neuer Hinweis ist ein Eintrag in `TIPPS` und ein Aufruf `tipp('kennung')`. Gezählt wird je Hinweis im Local Storage unter `ackerlotse.tipps`, ab dem fünften Mal (`AB`) gibt es „Nicht mehr zeigen“. Neu gezeichnet innerhalb von 30 Sekunden zählt nicht mit. Unter Einstellungen > Hilfe und Hinweise lassen sich alle ab- und wieder einschalten. Warnungen vor Hindernissen und Fehlermeldungen laufen nie darüber. Während der Fahrt verschwindet die Führung, sobald der Schlepper rollt.

**Saubere Startseite:** Blätter mit `offen: true` gehören zur Karte. `start()` räumt beim Wechsel von der Karte alles Offene weg, wer zur Startseite führt, muss nichts selbst schließen. `sichereZurueck()` sorgt dafür, dass die Zurück-Taste erst das Blatt schließt. Nach Änderungen an Blättern oder Wegen durch die App `npm start` und `node werkstatt/rundgang.cjs` laufen lassen (braucht Playwright): Es tippt sich zufällig durch die App und meldet, wenn etwas auf der Startseite liegen bleibt.

**Fehlerbericht:** „Hat nicht geklappt“ hält die Messwerte fest (`js/protokoll.js`), teilen geht sofort oder später unter Einstellungen. `node werkstatt/bericht.mjs datei.txt` fasst die Datei zusammen und spielt einen Küchentest mit dem aktuellen Rechenweg nach. Berichte einer echten Fahrt enthalten Standorte und gehören nicht in dieses öffentliche Repository, auch nicht in Issues.

**Installieren auf Android:** `id` im Manifest zählt ab der Internetadresse, nicht ab dem Ordner. Mit `./` hieße die App `https://alexschaab.github.io/` und wäre für Chrome dieselbe wie jede andere App dort, die es auch so macht. Deshalb steht dort `/farmer/`, bitte nie mehr ändern. Chrome 154 bis 156 lässt laut Berichten ohnehin nur eine App je Internetadresse zu („bereits installiert“, aber kein Symbol), ab 157 ist das behoben. Welche Apps Chrome kennt, zeigt `about://webapks`. Nach dem Installieren erklärt `symbolBlatt()`, wo das Symbol liegt.

**Abgelehnte Rechte:** Eine Web-App kann die Einstellungen des Handys nicht öffnen. `js/rechteblatt.js` lässt deshalb zuerst das Handy selbst noch einmal fragen und zeigt sonst eine Anleitung passend zum Gerät. Chrome ab Version 144 bringt dafür den Knopf `<geolocation>` mit, der auch nach einem Nein fragt. Das iPhone fragt nach dem ersten Nein erneut, nach mehreren eine Zeit lang nicht mehr, bei den Bewegungssensoren erst nach einem Neustart der App.

**Wünsche und Feedback:** Die Startseite und die Einstellungen führen zu „Was wünschst du dir?“ (`js/wuensche.js`). Einträge liegen in `wuensche`, sind Teil der Sicherung und gehen mit einem Tipp an den Briefkasten (`js/briefkasten.js`, `BRIEFKASTEN`), der sie als Issue ablegt. Ohne Netz bleiben sie mit `wartet` vorgemerkt. Ist `BRIEFKASTEN` leer, gehen sie als lesbarer Text über WhatsApp, Mail, Teilen-Menü oder Zwischenablage raus, einzeln oder gesammelt. „Gesendet“ heißt nur, dass die andere App geöffnet wurde, deshalb lässt sich alles noch einmal senden. Einen festen Empfänger gibt es nicht, weil App und Repository öffentlich sind.

## Neue Version veröffentlichen

1. Ändern, dann in `js/neues.js` oben einen Eintrag für die neue Version schreiben. Die App zeigt ihn nach dem Update und unter „Was ist neu?“.
2. `node stempel.mjs` ausführen. Das zählt die Version hoch und schreibt die Prüfsummen in `sw.js`.
3. Auf `main` bringen. GitHub Pages liefert aus (Settings > Pages > „Deploy from a branch“, `main`, `/ (root)`).

Die App sucht beim Öffnen, beim Zurückkehren und alle 15 Minuten nach einer neuen Version und startet neu, sobald keine Fahrt läuft und nichts offen ist.

## Aufbau

- `js/start.js`: Startseite mit Modulen, `js/himmel.js`: Titelbild nach Tageszeit aus `bilder/`, gebaut von `werkstatt/bilder.py` (Originalfotos nie einchecken, sie zeigen das Kennzeichen), `js/hof.js`: Sonnenstand, Jahreszahlen, Profil
- `icons/`: App-Symbole, aus einer Bildvorlage gebaut von `werkstatt/icon.py`, fremde Logos entfernt (Vorlage nie einchecken). Bei einem neuen Motiv auch die Dateinamen ändern, sonst bemerkt Chrome den Wechsel bei installierten Apps nicht.
- `js/app.js`: Oberfläche, `js/fahrt.js`: eine Fahrt von Losfahren bis Bilanz
- `js/startklar.js`: was die App vor dem Losfahren schon weiß
- `js/ortung.js`: GPS mit Kalman-Filter, rechnet zwischen zwei Messungen weiter
- `js/geraete.js`: Gerätearten, Maße und wo das Gerät arbeitet (auch gezogen in der Kurve), `js/geraetblatt.js`: Auswählen und Ausmessen, `js/skizze.js`: Zeichnung dazu
- `js/anleitung.js`: Texte und Logik der Führung, `js/tipps.js`: Hinweise anzeigen und abschalten
- `js/warner.js`: Was liegt in der Spur des Geräts, was in der des Traktors? Warnt ab der eingestellten Entfernung, mindestens 6 Sekunden vorher
- `js/erkennung.js`: erkennt eingetragene Flächen, Felder aus der Karte und selbst umfahrene Runden
- `js/schritte.js`: Küchentest, `js/karte.js`: zeichnet die Karte, `js/geo.js`: Geometrie in Metern
- `js/db.js`: IndexedDB mit `felder`, `steine`, `fahrten`, `geraeumt`, `kategorien`, `landwirte`, `wuensche`, `berichte`, dazu Sicherung als Datei
- `js/wuensche.js`: Wünsche und Feedback als Text
- `js/landwirte.js`: Landwirte und wem welche Fläche gehört
- `js/arten.js`: Kategorien, `js/artwahl.js`: Zeichen, Kacheln und Farbwahl dazu
- `js/mitteilung.js`, `js/update.js`, `sw.js`, `stempel.mjs`: Mitteilungen, Offline-Betrieb, Updates
- `js/rechteblatt.js`: abgelehnte Rechte noch einmal erfragen oder den Weg in die Einstellungen zeigen, `js/rechte.js`: die Anleitungen je Gerät
- `js/hofteilen.js`, `js/hofblatt.js`: gemeinsamer Hof, Rechenteil und Oberfläche
- `js/austausch.js`: Steine und Flächen packen, prüfen, zusammenführen, `js/datei.js`: Teilen-Menü oder Download
- `js/gemaeht.js`: gemähte Flächen eines Tages und Liste zum Wenden
- `js/route.js`: nächste Fläche und der Weg dorthin
- `js/teilen.js`: QR-Code und Link zum Weitergeben, fest auf `https://alexschaab.github.io/farmer/`
- `daten/gebiet.json`: Karte und vorerkannte Felder, gebaut von `werkstatt/gebiet.py`
- `hofspeicher/`: Cloudflare Worker für den gemeinsamen Hof, eigene `README.md`. Gehört nicht zur App
- `briefkasten/`: Cloudflare Worker, der Rückmeldungen als Issue ablegt, eigene `README.md`. Gehört nicht zur App

## Neues Modul

Die Startseite zeichnet jedes Modul gleich. Ein Modul ist eine Beschreibung wie `ackerlotse()` in `js/app.js` (Name, Vorschau, Zahlen, Knöpfe) und kommt in `start()` in die Liste. Name, Hof, Pferd und Fellfarbe liegen im Local Storage unter `ackerlotse.profil` und sind Teil der Sicherung.

## Startgebiet

Rechteck um Stockum-Püschen, Elbingen, Mähren und Roßbach (Westerwald). Für mehr Gebiet `RECHTECK` in `werkstatt/gebiet.py` vergrößern, Skript ausführen, neu stempeln.

## Grenzen

- Handy-GPS ist im Freien meist auf 3 bis 5 Meter genau. Die App glättet, verbreitert die Warnspur um den gemeldeten Fehler und mittelt Steine, die mehrmals getroffen werden.
- Eine Web-App bekommt im Hintergrund kein GPS. Beim Fahren muss sie offen sein, den Bildschirm hält sie selbst wach.
- Feldgrenzen stammen aus Satellitenbildern und OpenStreetMap, nicht aus dem Kataster.
- Die App ersetzt nicht den Blick aufs Feld.

## Quellen

- Karte: © OpenStreetMap-Mitwirkende, über Overture Maps. `daten/gebiet.json` ist daraus abgeleitet und steht unter der [ODbL](https://opendatacommons.org/licenses/odbl/).
- Feldgrenzen: [Fields of The World, Global Data 2nd Edition](https://source.coop/ftw/global-data-2e), 2025, Taylor Geospatial und Microsoft AI for Good, CC BY 4.0, bearbeitet.
- Luftbild (nur online): © GeoBasis-DE / LVermGeoRP, dl-de/by-2-0, www.lvermgeo.rlp.de
- Schrift Mona Sans: SIL Open Font License (`fonts/LICENSE.txt`)
