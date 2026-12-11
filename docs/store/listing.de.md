# Chrome Web Store: Eintrag (Deutsch)

Texte in das Developer Dashboard kopieren. Screenshots: `assets/store/de-*.png` (1280×800).

## Name
DeAfD

## Kurzbeschreibung (max. 132 Zeichen)
Blendet AfD-Inhalte (Schlagzeilen, Beiträge, Videos, Kommentare) auf den Seiten aus, die du besuchst. Alles läuft lokal.

## Kategorie
Produktivität (alternativ: Soziales & Kommunikation)

## Ausführliche Beschreibung
DeAfD blendet Inhalte über die AfD auf den Seiten aus, die du besuchst: Nachrichtenseiten, Suchergebnisse, soziale Netzwerke und Videoplattformen. Alles läuft lokal in deinem Browser. Es gibt kein Konto, kein Tracking und keinen Server.

Was es tut
• Findet den Parteinamen, Abkürzungen und eine lange Liste von Politikern (Bundestag, Landtage, Landesregierungen) in Schlagzeilen, Links, Bilddateinamen, Alt-Texten und Teaser-Texten
• Blendet die ganze Teaser-Karte samt Bild aus, statt eine Hälfte stehen zu lassen
• Sperrt ganze Artikel mit einem „Trotzdem anzeigen"-Knopf und blockiert Links zu Parteiseiten und AfD-nahen Medien
• Funktioniert bei endlosem Scrollen und Single-Page-Apps und blendet aus, bevor etwas gezeichnet wird (kein Flackern)

Wie es aussieht (deine Wahl)
• Zu einer kleinen Leiste einklappen, mit der Schlagzeile beim Darüberfahren und Klick zum Anzeigen
• Komplett ausblenden oder verpixeln und per Klick aufdecken
• Bilder durch süße Tierzeichnungen ersetzen (offline) oder optional durch zufällige Tierfotos
• Alles blockieren, nur Bilder und Videos oder nur Text

Voreinstellungen stellen alles mit einem Klick um. Alle Listen (Stichwörter, Namen, gesperrte Domains, URL-Pfade, Ausnahmen) sind bearbeitbar. Die Oberfläche gibt es auf Deutsch und Englisch.

Datenschutz
Standardmäßig keine Netzwerkanfragen und keine Analyse. Die optionalen Tierfotos kommen von placedog.net, cataas.com oder placebear.com. Details: https://github.com/djuerges/deafd/blob/main/PRIVACY.md

Open Source: https://github.com/djuerges/deafd

## Einziger Zweck
Inhalte mit AfD-Bezug auf Webseiten nach den eigenen Stichwort-, Namens- und Domainlisten des Nutzers ausblenden.

## Begründung der Berechtigungen
- **storage**: speichert Einstellungen und Listenänderungen auf diesem Gerät.
- **activeTab**: das Popup zeigt, wie viele Inhalte auf der aktuellen Seite ausgeblendet wurden, und bietet „Auf dieser Seite deaktivieren" an.
- **Content-Script auf http/https-Seiten (alle Seiten)**: Die Erweiterung muss auf beliebigen Webseiten Text und Linkadressen lesen, um Treffer zu finden; nichts wird irgendwohin gesendet. Eine feste Seitenliste ist nicht möglich, weil der Nutzer selbst bestimmt, wo er liest.
- **Remote-Code**: keiner. Der gesamte Code liegt im Paket.

## Datenschutzerklärung (URL)
https://github.com/djuerges/deafd/blob/main/PRIVACY.md

## Werbegrafiken
Small tile (440×280, required): `assets/store/promo-de-440x280.png`. Marquee (1400×560, optional): `assets/store/promo-de-1400x560.png`. Regenerate: `node scripts/promo-tiles.js`.
