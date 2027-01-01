# Hofspeicher

Kleiner Cloudflare Worker, über den mehrere Handys denselben Hof sehen. Je Hof liegt ein verschlüsseltes Paket in einem Durable Object, im Gratis-Tarif und in der EU (`ORT`).

- **Inhalt:** Der Speicher kann nichts lesen. Adresse und Schlüssel entstehen auf dem Handy aus dem Geheimnis im Einladungslink, hier kommt nur die Adresse an. Wer den Link hat, kann lesen, ändern und löschen.
- **Ablauf:** `GET ?stand=N` liefert das Paket oder 204, wenn N aktuell ist. `PUT ?stand=N` legt ab, wenn N noch aktuell ist, sonst 409, `stand=0` legt einen neuen Hof an. `DELETE` löscht alles. Die Adresse steht im Kopf `Authorization: Hof …`, nie in der Internetadresse. Aufrufprotokolle sind deshalb aus.
- **Schutz:** nur Anfragen von `APP`, 120 je Minute und Anschluss, 5 neue Höfe je Minute, 1,5 MB je Hof. Die Herkunft lässt sich fälschen, deshalb die Bremsen.
- **Grenzen im Gratis-Tarif:** 100.000 Anfragen am Tag. Ist das erreicht, warten die Apps und gleichen später ab.

Ausprobieren: `npm run dev` (ohne `ORT`, das gibt es nur bei Cloudflare). Veröffentlichen: `npm run deploy`. Die Adresse im Browser öffnen zeigt, ob er läuft. Test: `npm test` im Hauptordner.
