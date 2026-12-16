# Orbit Rush & Snake

30 Sekunden, ein Ring und ein immer schnellerer Punkt. Tippe auf den Ring oder die Taste darunter, klicke oder drücke die Leertaste. Grün bringt 100 Punkte, Pink 200. Die gelbe Mitte gibt genau 400 Punkte und verlängert die Runde um 0,5 Sekunden. Jeder vorherige Treffer in Folge zählt 10 extra, maximal 100. Nach jedem Treffer wird abwechselnd das Feld kleiner oder der Punkt schneller. Ein Fehlversuch kostet 0,5 Sekunden und beendet die Serie.

## Snake

Über den Reiter Snake oder den Link /?game=snake starten. Wischen, Bildschirmtasten, Pfeiltasten oder WASD zum Steuern. Jede Frucht gibt 100 Punkte, macht die Schlange länger und erhöht das Tempo bis zum Tempolimit. Wand oder eigener Körper beenden die Runde. Die Ranglisten sind getrennt.

## Online stellen

1. Bei [Neon](https://console.neon.tech/) ein Postgres-Projekt erstellen. Unter Connect die gepoolte Verbindungsadresse inklusive SSL-Option kopieren. Sie gehört ausschließlich in die Serverkonfiguration.
2. In [Render](https://dashboard.render.com/) unter New → Blueprint dieses GitHub-Repository auswählen. Als DATABASE_URL die Neon-Adresse hinterlegen und das Deployment starten. Die Tabellen orbit_scores und snake_scores werden automatisch angelegt. Eine einzelne Instanz verwenden, da laufende Runden im Arbeitsspeicher liegen.
3. Die Render-URL öffnen und zwei Runden unter demselben Namen testen. Die Rangliste zeigt den höheren Wert. Auf der eigenen Website direkt verlinken oder die URL im folgenden Beispiel ersetzen.

```html
<iframe src="https://DEIN-SERVICE.onrender.com/" title="Orbit Rush"
 style="width:100%;height:90vh;border:0" allow="autoplay"></iframe>
```

## Lokal

index.html direkt im Browser öffnen für eine Einzelgerät-Demo. Alternativ mit Node.js 22 oder neuer im Projektordner npm install und npm start ausführen und http://localhost:3000 öffnen. Ohne DATABASE_URL hält der lokale Server die Tabelle nur bis zum nächsten Neustart.

## Klassenbetrieb

Die Top 100 sind öffentlich. Verwendet eindeutige Spitznamen ohne persönliche Daten. Groß- und Kleinschreibung zählen als derselbe Name. Es gibt keine Konten oder Namensreservierung. Der Server prüft Rundendauer und berechnet Treffer neu. Automatisierte Eingaben bleiben möglich. Zum Leeren der Tabelle nach dem Wettbewerb in Neon bewusst TRUNCATE orbit_scores ausführen.

## Rift

Unter /rift mit einem eigenen Spitznamen und Passwort registrieren. Die anderen Spiele bleiben ohne Anmeldung nutzbar. Pro Browserprofil ist ein Konto gleichzeitig aktiv. Für einen Test zwei verschiedene Browserprofile oder Geräte verwenden und in beiden „Duell suchen“ drücken.

Wähle acht Karten. Tippe erst eine Karte und dann eine der drei Bahnen an. Energie regeneriert sich automatisch und nach 90 Sekunden schneller. Einheiten rücken automatisch vor. Jede Karte hat eine eigene Abklingzeit. Nach 150 Sekunden entscheiden verbliebene Türme und anschließend ihre Gesamtlebenspunkte. Bei Gleichstand gibt es keine Pokaländerung. Bei einem Verbindungsabbruch bleiben 15 Sekunden zur Rückkehr.

Bei gleicher Wertung beträgt der Einsatz 30 Pokale. Die Änderung beträgt gerundet 60 / (1 + 10^((Siegerwertung − Verliererwertung) / 400)), begrenzt auf 5 bis 55. Die Wertung sinkt maximal bis null. Die Suche bevorzugt ähnliche Wertungen und öffnet sich nach 12 Sekunden vollständig.

Die bestehende DATABASE_URL wird verwendet. Die Tabelle rift_players entsteht beim Start. Konten, Decks und Pokale bleiben in Postgres. Passwörter werden mit scrypt und individuellen Salts verarbeitet. Kein Passwort-Reset. Laufende Partien, Warteschlange und Sitzungen liegen im Arbeitsspeicher einer einzelnen Node-Instanz. Ein Neustart beendet Partien ohne Wertung und erfordert erneutes Anmelden. Ohne Datenbank sind auch die Konten temporär.

Tests mit node test.js und node rift-test.js ausführen. Der zweite Test startet einen isolierten Server auf Port 3189 ohne Datenbank.

### Bot-Training

Im Deckmenü startet Mira (leicht) oder Vega (schwer) ein Trainingsduell mit der aktuellen Auswahl. In der Warteschlange wechselt „Gegen Mira trainieren“ direkt von der Spielersuche zum Training. Beide Bots unterliegen denselben Energie- und Kartenregeln wie menschliche Spieler. Training verändert keine Pokale. Vor dem Training „Speichern“ drücken, wenn die Auswahl dauerhaft bleiben soll.
