# Build a Pyramide

Ein 3D-Idle-Spiel im alten Ägypten: Steine hauen, tragen und Pyramiden bauen.

## Spielen

Öffne `index.html` im Browser. Mit GitHub Pages läuft das Spiel auch direkt online.

## Features

- 4 Pyramiden: Mini, Klassisch, Groß und Zikkurat
- Steinstufen: Sand, poliert, bemalt und Gold, mit Werkstätten am Nil
- Arbeiterdorf, Brauerei, Training, Hebel-Minispiel
- Tag und Nacht, Hitze und Kälte, Ereignisse wie die Nilflut
- Pharao-Besuch mit Aufträgen und Belohnungen
- Level, Erfolge, Artefakte in der Schatzkammer, tägliche Belohnung, Statistik
- Arbeiter sammeln Steine, während du weg bist
- Einstellungen und Controller-Unterstützung (z. B. PS5)

Gebaut mit [three.js](https://threejs.org/).

### Neu
- **Wochenaufgaben**: 3 Aufgaben pro Woche, Bonus-Schatztruhe
- **Marktstand**: Holz, Brot und Bier gegen Gold tauschen, Preise ändern sich jede Minute
- **Wasserrad am Nil**: treibt die Fabriken an, bei Nilflut doppelt
- **Bambus-Fließbänder** mit rollenden Bambusrollen
- **Abhängigkeiten**: Steinfabrik braucht Holzfäller, Arbeiter brauchen die Bäckerei
- **Werkstätten**: Schmiede, Ochsen-Mühle, Lehmziegel-Ofen, Kornspeicher und Seilerei (neuer Rohstoff Seile)
- **Arbeiter mit Namen und Level** zum Antippen
- **Imhotep, dein Berater** (👁️ oben): warnt bei Streik, Holz- und Brotmangel, vollem Lager und Hitze, erinnert an Hebel, Pharao, Truhen und Belohnungen und empfiehlt den nächsten Kauf, mit Knopf zum direkten Ausführen. Meldet sich auch von selbst (abschaltbar in den Einstellungen)
- **Endlos-Modus**: Wenn die Pyramide fertig ist, fragt das Spiel, ob du weiterspielen willst. Im Endlos-Modus werden alle weiteren Blöcke oben auf der Pyramide geopfert und bringen Gold. Alle 30+ Opfer beginnt eine neue Ära mit Schatztruhe. Neue Gebäude nur im Endlos-Modus (Tab „Ewig“): Obelisken, Tempel des Ra, Große Sphinx, Nil-Hafen, Palastgärten und Grabkammer
- **Weniger Ruckeln beim Kaufen**: Lichter bleiben fest in der Szene, damit beim Bauen keine Shader neu übersetzt werden müssen
- **Bessere Texturen**: Endlos-Gebäude aus Steinblöcken wie die Pyramide, Holzplanken am Hafen, Gras in den Gärten; auch Felsen, Kisten, Baumstämme, Boot, Fackeln und Mühlstein haben jetzt Texturen
- **Sandboden mit Textur**: Körnung, Wellen im Sand und Kiesel, auch auf den Dünen und an den Teichen
- **Nilufer mit Textur**: grasiger Uferstreifen am Wasser und nasser Sand dahinter
