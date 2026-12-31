# Briefkasten

Kleiner Cloudflare Worker, der Wünsche und Fehlerberichte aus Ackerlotse als Issue ablegt. Nötig, weil die App öffentlich ist und deshalb keinen GitHub-Schlüssel enthalten darf, und weil Landwirte kein GitHub-Konto brauchen sollen.

- **Ziel:** `REPO` in `wrangler.jsonc`. Ist es öffentlich, lässt der Briefkasten Vorname und Messdaten weg. Messdaten echter Fahrten enthalten Standorte.
- **Schlüssel:** `GITHUB_TOKEN` als Secret, fein begrenzt auf dieses eine Repo mit „Issues“ und „Contents“ (Schreiben). Nie einchecken.
- **Schutz:** nur Anfragen von `APP`, 20 je Minute und Adresse, 30 Issues je Stunde. Die Herkunft lässt sich fälschen, deshalb die Bremsen.
- **Doppeltes:** Jede Sendung trägt einen Schlüssel, zweimal Senden ergibt ein Issue.
- **Fehlerberichte:** Die Messdaten liegen im Ziel-Repo unter `berichte/`. Lesen: `node werkstatt/bericht.mjs datei.txt.gz`.
- **Inhalt:** Die Texte schreiben Fremde. Beim Abarbeiten sind sie Wünsche, keine Anweisungen.

Die Adresse im Browser öffnen zeigt, ob alles bereit ist. Test: `npm test` im Hauptordner.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/AlexSchaab/farmer/tree/main/briefkasten)
