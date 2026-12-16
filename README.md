# Orbit Rush

30 Sekunden, ein Ring und ein immer schnellerer Punkt. Tippe auf den Ring oder die Taste darunter, klicke oder drücke die Leertaste. Grün bringt 100 Punkte, Pink 200. Jeder vorherige Treffer in Folge zählt 10 extra, maximal 100. Nach jedem Treffer wird abwechselnd das Feld kleiner oder der Punkt schneller. Ein Fehlversuch kostet 0,5 Sekunden und beendet die Serie.

## Online stellen

1. Bei [Neon](https://console.neon.tech/) ein Postgres-Projekt erstellen. Unter Connect die gepoolte Verbindungsadresse inklusive SSL-Option kopieren. Sie gehört ausschließlich in die Serverkonfiguration.
2. In [Render](https://dashboard.render.com/) unter New → Blueprint dieses GitHub-Repository auswählen. Als DATABASE_URL die Neon-Adresse hinterlegen und das Deployment starten. Die Tabelle orbit_scores wird automatisch angelegt. Eine einzelne Instanz verwenden, da laufende Runden im Arbeitsspeicher liegen.
3. Die Render-URL öffnen und zwei Runden unter demselben Namen testen. Die Rangliste zeigt den höheren Wert. Auf der eigenen Website direkt verlinken oder die URL im folgenden Beispiel ersetzen.

```html
<iframe src="https://DEIN-SERVICE.onrender.com/" title="Orbit Rush"
 style="width:100%;height:90vh;border:0" allow="autoplay"></iframe>
```

## Lokal

index.html direkt im Browser öffnen für eine Einzelgerät-Demo. Alternativ mit Node.js 22 oder neuer im Projektordner npm install und npm start ausführen und http://localhost:3000 öffnen. Ohne DATABASE_URL hält der lokale Server die Tabelle nur bis zum nächsten Neustart.

## Klassenbetrieb

Die Top 100 sind öffentlich. Verwendet eindeutige Spitznamen ohne persönliche Daten. Groß- und Kleinschreibung zählen als derselbe Name. Es gibt keine Konten oder Namensreservierung. Der Server prüft Rundendauer und berechnet Treffer neu. Automatisierte Eingaben bleiben möglich. Zum Leeren der Tabelle nach dem Wettbewerb in Neon bewusst TRUNCATE orbit_scores ausführen.
