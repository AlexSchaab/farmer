// Führung für den Landwirt: Texte, erste Schritte und wie oft ein Hinweis schon da war. Reine Logik ohne Oberfläche, die steht in tipps.js.

/** Ab dem wievielten Mal sich ein Hinweis für immer abschalten lässt */
export const AB = 5;
const GLEICH = 30_000; // Neu gezeichnet zählt nicht als neues Mal
const PAUSE = 10 * 60_000; // So lange bleibt „Verstanden“ weg

/**
 * Zählt je Hinweis, wie oft er da war. Jeder neue Hinweis in der App läuft hierüber, damit er sich gleich verhält.
 * Echte Warnungen vor Hindernissen und Fehlermeldungen gehören nicht hierher, die bleiben immer an.
 * laden(): { id: { n, aus } }, sichern(stand), an(): Hinweise insgesamt eingeschaltet
 */
export class Merker {
  constructor({ laden, sichern, an = () => true, jetzt = Date.now }) { Object.assign(this, { laden, sichern, an, jetzt, zuletzt: new Map(), still: new Map() }); }
  offen(id) { return this.an() && !this.laden()[id]?.aus && !(this.still.get(id) > this.jetzt()); }
  /** Zählt ein Mal. null: nicht zeigen, sonst { n, abschaltbar } */
  zeige(id) {
    if (!this.offen(id)) return null;
    const alle = this.laden(), t = this.jetzt(); let n = alle[id]?.n ?? 0;
    if (!n || t - (this.zuletzt.get(id) ?? -Infinity) > GLEICH) this.sichern({ ...alle, [id]: { ...alle[id], n: ++n } });
    this.zuletzt.set(id, t); return { n, abschaltbar: n >= AB };
  }
  verstanden(id) { this.still.set(id, this.jetzt() + PAUSE); }
  nieWieder(id) { const alle = this.laden(); this.sichern({ ...alle, [id]: { ...alle[id], aus: true } }); }
  vonVorn() { this.still.clear(); this.zuletzt.clear(); this.sichern({}); }
}

/** Die Hinweise an Ort und Stelle. schritte werden nummeriert. */
export const TIPPS = {
  symbol: { titel: 'So findest du das Symbol', schritte: ['Geh auf den Startbildschirm und such „Ackerlotse“.', 'Nicht da? Wisch vom unteren Rand nach oben, dann siehst du alle deine Apps. Such dort „Ackerlotse“.', 'Halte das Symbol gedrückt und zieh es auf den Startbildschirm.'], fuss: 'Auch dort nicht? Dann hilft „Symbol fehlt“ hier unten.' },
  startkarte: { titel: 'So geht es am schnellsten', text: 'Tippe auf das Bild von dem Gerät, das gerade dran ist, dann auf „Losfahren“. Auf welcher Fläche du bist und wem sie gehört, merkt die App von selbst. Sind zwei Geräte dran, tippe auf „Mehrere anhängen“.' },
  anhaengen: { titel: 'So hängst du mehrere Geräte an', schritte: ['Tippe jedes Gerät an, das gerade dran ist, zum Beispiel Frontmähwerk und Schmetterlingsmähwerk.', 'Noch einmal antippen hängt es wieder ab.', 'Tippe auf „Fertig“. Nach der Fahrt steht die Kombination als eigenes Bild auf der Startseite, dann reicht ein Tipp.'] },
  karteLeer: { titel: 'So trägst du dein erstes Feld ein', schritte: ['Schieb die Karte mit einem Finger, bis du dein Feld siehst. Mit zwei Fingern wird sie größer.', 'Tippe mitten auf dein Feld. Die Grenze ist meistens schon da.', 'Tippe auf „Als Fläche eintragen“ und gib ihm einen Namen.'] },
  karte: { titel: 'Was möchtest du tun?', text: 'Tippe auf eine deiner Flächen, um Steine einzutragen oder dort loszufahren. Eine neue Fläche trägst du ein, indem du auf ein anderes Feld tippst.' },
  flaeche: { titel: 'So geht es hier weiter', text: 'Weißt du schon, wo Steine liegen? Dann setz sie von Hand. Sonst fahr einfach los und tippe auf STEIN, sobald du einen triffst.' },
  zeichnen: { text: 'Oben rechts kannst du das Luftbild einschalten, dann siehst du den Feldrand. Eine falsche Ecke tippst du noch einmal an, dann ist sie weg.' },
  setzen: { text: 'Mit zwei Fingern machst du die Karte größer, dann triffst du genauer. Daneben getippt? „Letzten zurück“ nimmt ihn wieder weg.' },
  fahrt: { titel: 'Während der Fahrt', schritte: ['Sitzt das Handy fest und ist der Ton laut? Lass die App offen, sonst kann sie nicht warnen.', 'Stein getroffen? Sofort auf STEIN tippen. Den kurzen Moment bis zum Tipp rechnet die App zurück.', 'Vor gemerkten Stellen warnt dich die App von selbst, mit Ton und Ansage.', 'Bist du fertig, tippe auf „Fahrt beenden“.'], fuss: 'Dieser Hinweis verschwindet, sobald du fährst.' },
  gemaeht: { titel: 'Für den, der morgen wendet', schritte: ['Schau, ob alle gemähten Flächen angehakt sind. Antippen setzt den Haken oder nimmt ihn weg.', 'Tippe auf „Liste senden“ und wähle zum Beispiel WhatsApp.', 'Die Nachricht hilft auch ohne diese App: Zu jeder Fläche steht ein Link zu Google Maps darin.'] },
  hof: { titel: 'So geht es', schritte: ['Tippe unten auf „Hof teilen“.', 'Schick die Einladung, zum Beispiel über WhatsApp.', 'Der andere tippt auf den Link und dann auf „Mitmachen“. Mehr ist nicht nötig, das macht ihr nur einmal.'] },
  wenden: { titel: 'So arbeitest du die Liste ab', text: 'Auf der Karte siehst du, wo die Flächen liegen. Ist eine gewendet, tippe sie hier an, dann bekommt sie einen Haken. Fährst du mit der App und dem Heuwender, passiert das von selbst.' },
  route: { titel: 'So führt dich die Liste', text: 'Die App nimmt die oberste offene Fläche als nächste. Fährst du eine mit der App fertig, bekommt sie von selbst einen Haken. Ohne App gefahren? Dann tippe sie hier an.' },
  routeWahl: { titel: 'So planst du deinen Tag', schritte: ['Tippe die Flächen in der Reihenfolge an, in der du sie fahren willst. Die Nummer zeigt, wann sie dran ist.', 'Noch einmal antippen nimmt sie wieder heraus.', 'Tippe auf „Fertig“. Ab dann steht auf der Startseite, wohin es als Nächstes geht.'] },
  weg: { titel: 'So kommst du hin', schritte: ['Tippe unten auf die Karten-App. Sie zeigt dir den Weg von da, wo du gerade bist.', 'Bist du angekommen, öffne wieder Ackerlotse und tippe auf „Losfahren“.'] },
  bilanz: { titel: 'Und jetzt?', text: 'Alles steht auf der Karte. Beim nächsten Mal warnt dich die App rechtzeitig davor. Hast du einen Stein weggeräumt, tippe ihn auf der Karte an und dann auf „Geräumt, weg damit“.' },
  bilanzTest: { titel: 'Genau so geht es auf dem Feld', text: 'Dort nimmt die App GPS statt deiner Schritte und warnt früher. Du musst nur losfahren und auf STEIN tippen, wenn du einen triffst.' },
};

/** Küchentest Schritt für Schritt. Je Stufe der Text für „schritte“ und „lenken“ */
export const UEBUNG = [
  { titel: 'Schritt 1 von 4: Stein merken', schritte: 'Geh ein paar Schritte und tippe dann unten auf STEIN.', lenken: 'Zieh den Punkt links nach oben, dann fährst du. Tippe dann auf STEIN.' },
  { titel: 'Schritt 2 von 4: Weg vom Stein', schritte: 'Der Stein ist gemerkt. Geh jetzt geradeaus weiter, weg von ihm.', lenken: 'Der Stein ist gemerkt. Fahr jetzt geradeaus weiter, weg von ihm.' },
  { titel: 'Schritt 3 von 4: Zurück zum Stein', schritte: 'Weit genug. Dreh dich um und geh wieder auf den Stein zu.', lenken: 'Weit genug. Dreh um, indem du den Punkt schräg zur Seite ziehst, und fahr auf den Stein zu.' },
  { titel: 'Geschafft! So warnt dich die App', schritte: 'Genau so hörst und siehst du es auch auf dem Feld, bevor du am Stein bist.', lenken: 'Genau so hörst und siehst du es auch auf dem Feld, bevor du am Stein bist.' },
];
/** Nächste Stufe der Übung. weg: Meter bis zum eigenen Teststein, null ohne Stein. warnt: Die App warnt gerade vor ihm */
export function uebungsStufe(stufe, { weg, warnt }) {
  if (stufe >= 3) return 3;
  if (weg == null) return 0;
  if (warnt && stufe >= 2) return 3; // davor ist es noch der Stein, über dem man gerade steht
  return Math.max(stufe, weg > 13 ? 2 : 1);
}

/** Was am Anfang zu tun ist. stand: { name, flaechen, gemessen, geuebt, fahrten }, weg: übersprungene Kennungen */
export function ersteSchritte(stand, weg = []) {
  const alle = [
    { id: 'name', name: 'Stell dich vor', text: 'Sag der App, wie du und dein Hof heißen. Das dauert eine halbe Minute.', knopf: 'Name eintragen', fertig: !!stand.name, kann: true },
    { id: 'flaeche', name: 'Trag dein erstes Feld ein', text: 'Du tippst es einfach auf der Karte an. Die Grenzen sind meistens schon da.', knopf: 'Feld aussuchen', fertig: stand.flaechen > 0 },
    { id: 'ueben', name: 'Probier es zu Hause aus', text: 'Im Küchentest läufst du mit dem Handy herum und erlebst, wie die App vor einem Stein warnt. Es kann nichts schiefgehen.', knopf: 'Küchentest starten', fertig: !!stand.geuebt, kann: true },
    { id: 'geraet', name: 'Miss Traktor und Gerät aus', text: 'Damit die App weiß, wo dein Mähwerk läuft. Du brauchst ein Maßband. Die App zeigt dir, wo du messen musst.', knopf: 'Ausmessen', fertig: !!stand.gemessen, kann: true },
    { id: 'fahrt', name: 'Fahr das erste Mal los', text: 'Handy in die Halterung, Gerät antippen, „Losfahren“. Die Fläche erkennt die App selbst. Triffst du einen Stein, tippe auf den großen Knopf.', knopf: 'Losfahren', fertig: stand.fahrten > 0 },
  ].map((s) => ({ ...s, erledigt: s.fertig || weg.includes(s.id) }));
  return { alle, dran: alle.find((s) => !s.erledigt) ?? null };
}

/** „Wie geht das?“ ziel: was der Knopf darunter öffnet, siehe hilfeBlatt() in app.js */
export const HILFE = [
  { id: 'symbol', frage: 'Das App-Symbol fehlt auf dem Handy (Android)', schritte: ['Warte eine Minute. Wisch dann auf dem Startbildschirm vom unteren Rand nach oben und such „Ackerlotse“. Halte das Symbol gedrückt und zieh es auf den Startbildschirm.', 'Auch dort nicht? Öffne den Play Store, such „Chrome“ und tippe auf „Aktualisieren“, falls das dort steht. Manche älteren Versionen von Chrome installieren die App nicht richtig.', 'Öffne danach Ackerlotse in Chrome, tippe oben rechts auf die drei Punkte und auf „Zum Startbildschirm hinzufügen“, dann auf „Installieren“.', 'Klappt es immer noch nicht, wähle dort statt „Installieren“ die Verknüpfung. Die App geht damit genauso, nur steht oben die Adresszeile.', 'Lösch dabei keine Browserdaten. Darin liegen deine Flächen und Steine.'] },
  { frage: 'Wie trage ich eine Fläche ein?', schritte: ['Öffne die Karte und schieb sie mit dem Finger zu deinem Feld.', 'Tippe auf das Feld und dann auf „Als Fläche eintragen“.', 'Gib ihm einen Namen und speichere.', 'Fehlt die Grenze? Dann tippe auf „Selbst einzeichnen“ und setz die Ecken nacheinander.'], ziel: 'karte', knopf: 'Zur Karte' },
  { frage: 'Wie merke ich mir einen Stein?', schritte: ['Tippe auf der Startseite auf „Losfahren“ und fahr wie immer.', 'Triffst du einen Stein, tippe auf den großen Knopf STEIN.', 'Vertippt? „Rückgängig“ steht ein paar Sekunden lang darüber.', 'Liegen viele beieinander, tippe am Anfang auf „Viele Steine“ und am Ende auf „Strecke stoppen“.'], ziel: 'fahren', knopf: 'Losfahren' },
  { frage: 'Kann ich Steine auch ohne Fahren eintragen?', schritte: ['Tippe auf der Karte auf deine Fläche.', 'Wähle „Hindernisse von Hand setzen“.', 'Tippe auf jede Stelle und dann auf „Fertig“.'], ziel: 'karte', knopf: 'Zur Karte' },
  { frage: 'Was ist mit Masten, Löchern oder Kanaldeckeln?', schritte: ['Tippe beim Fahren auf „Etwas anderes“. Die Stelle ist sofort festgehalten.', 'Such dann in Ruhe aus, was es ist.', 'Was fehlt, legst du in den Einstellungen unter „Eigene Kategorien“ an.'] },
  { frage: 'Der Stein ist weggeräumt. Was nun?', schritte: ['Mach die Karte mit zwei Fingern größer und tippe auf den Stein.', 'Tippe auf „Geräumt, weg damit“. Ab dann warnt die App dort nicht mehr.'], ziel: 'karte', knopf: 'Zur Karte' },
  { frage: 'Ich habe ein anderes Gerät dran', schritte: ['Tippe auf der Startseite auf das Bild von dem Gerät. Mehr ist nicht nötig.', 'Vergessen? Solange der Schlepper steht, kannst du es auch während der Fahrt oben ändern.', 'Fehlt es, wisch die Bilder zur Seite, tippe auf „Gerät hinzufügen“ und miss es einmal aus.'], ziel: 'geraete', knopf: 'Traktor und Geräte' },
  { frage: 'Ich habe zwei Geräte gleichzeitig dran', schritte: ['Tippe auf der Startseite auf „Mehrere anhängen“.', 'Tippe jedes Gerät an, das dran ist, zum Beispiel Frontmähwerk und Schmetterlingsmähwerk. Dann auf „Fertig“.', 'Die App warnt vor Steinen in der Spur von jedem Gerät. Bei den Hektar zählt sie nichts doppelt.', 'Triffst du einen Stein, tippe wie immer auf STEIN. Danach fragt die App, welches Gerät es war. Eine Antwort macht die Stelle genauer, musst du aber nicht geben.', 'Nach der Fahrt steht die Kombination als eigenes Bild auf der Startseite.'], ziel: 'geraete', knopf: 'Traktor und Geräte' },
  { frage: 'Ich habe mehrere Traktoren', schritte: ['Öffne „Traktor und Geräte“ und tippe auf „Weiteren Traktor hinzufügen“.', 'Gib ihm einen Namen und miss ihn einmal aus.', 'Ab dann wählst du ihn auf der Startseite über den Geräten. Die App merkt sich, welches Gerät an welchem Traktor hängt.'], ziel: 'geraete', knopf: 'Traktor und Geräte' },
  { frage: 'Ich fahre für einen anderen Landwirt', schritte: ['Leg ihn einmal unter „Landwirte“ an.', 'Trag seine Flächen ein oder ordne sie ihm zu.', 'Fährst du auf eine seiner Flächen, rechnet die App die Fahrt von selbst ihm zu.', 'Stimmt es einmal nicht, änderst du es nach der Fahrt oder vorher auf der Startseite ganz oben unter „Ändern“.'], ziel: 'landwirte', knopf: 'Landwirte' },
  { frage: 'Alle auf dem Hof sollen dieselben Flächen sehen', schritte: ['Tippe auf der Startseite auf „Hof teilen“ und dort noch einmal auf „Hof teilen“.', 'Schick die Einladung zum Beispiel über WhatsApp.', 'Der andere tippt auf den Link und dann auf „Mitmachen“. Beim iPhone zuerst „Kopieren“, dann in der App auf „Hof teilen“ und „Einladung einfügen“.', 'Ab dann kommt Neues von selbst an, sobald die App offen ist und Netz hat.'], ziel: 'hof', knopf: 'Hof teilen' },
  { frage: 'Die Steine sollen auch auf ein anderes Handy', schritte: ['Tippe auf „Steine teilen“ und dann auf „Steine senden“.', 'Schick die Nachricht zum Beispiel über WhatsApp.', 'Auf dem anderen Handy auf den Link tippen. Beim iPhone dort „Kopieren“ wählen, dann in der App „Steine einfügen“.'], ziel: 'teilen', knopf: 'Steine teilen' },
  { frage: 'Welche Flächen sind heute gemäht, und wie erfährt es der, der wendet?', schritte: ['Tippe auf der Startseite auf „Gemähte Flächen“. Was du heute mit dem Mähwerk gefahren bist, ist schon angehakt.', 'Hast du ohne die App gemäht, tippe auf „Fläche fehlt?“ und hake sie selbst an.', 'Tippe auf „Liste senden“ und schick sie zum Beispiel über WhatsApp.', 'Wer die App hat, tippt auf den Link und sieht alle Flächen auf seiner Karte. Beim iPhone dort „Kopieren“ wählen, dann in der App „Steine einfügen“.'], ziel: 'gemaeht', knopf: 'Gemähte Flächen' },
  { frage: 'Wohin muss ich als Nächstes, und wie komme ich hin?', schritte: ['Tippe auf der Startseite auf „Was steht an?“ und dann die Flächen in der Reihenfolge an, in der du fahren willst.', 'Auf der Startseite, beim Fahren und nach jeder Fahrt steht dann, welche Fläche als Nächstes kommt.', 'Tippe auf „Weg dorthin“. Die Karten-App deines Handys zeigt dir den Weg.', 'Hat dir jemand eine Liste zum Wenden geschickt? Die zählt von selbst mit.'], ziel: 'route', knopf: 'Was steht an?' },
  { frage: 'Ich habe einen Wunsch oder etwas klappt nicht', schritte: ['Tippe unten auf der Startseite auf „Was wünschst du dir?“ und schreib es auf.', 'Tippe auf „Senden“. Es geht direkt an den Entwickler. Ohne Netz sendet die App es später von selbst.', 'Alles Geschriebene steht auf der Startseite unter „Gespeicherte Rückmeldungen“.'] },
  { frage: 'Das GPS ist ungenau oder wird nicht gefunden', schritte: ['Geh ins Freie. Unter Dach oder dicht am Haus geht es schlecht.', 'Das Handy braucht freie Sicht zum Himmel, am besten in einer Halterung an der Scheibe.', 'Warte bis zu einer Minute. Der Punkt neben „GPS“ wird grün, wenn es gut ist.'] },
  { frage: 'Muss die App beim Fahren offen bleiben?', schritte: ['Ja. Nur dann bekommt sie deinen Standort und kann warnen.', 'Der Bildschirm bleibt während der Fahrt von selbst an. Steck das Handy am besten ans Ladekabel.'] },
  { frage: 'Was passiert, wenn mein Handy kaputtgeht?', schritte: ['Alles liegt auf deinem Handy. Teilst du deinen Hof, haben auch die anderen Handys alle Flächen und Steine. Lass dich auf dem neuen Handy einfach wieder einladen.', 'Fahrten und Geräte gehen nicht mit. Tippe deshalb in den Einstellungen ab und zu auf „Alles sichern“ und bewahre die Datei woanders auf.', 'Auf dem neuen Handy holst du alles mit „Sicherung einlesen“ zurück.'], ziel: 'einstellungen', knopf: 'Einstellungen' },
];
