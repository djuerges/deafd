# DeAfD – Einstellungen im Detail

Das Popup (Symbol in der Symbolleiste) oder die große Einstellungsseite („In eigenem Tab öffnen") öffnen. Änderungen wirken sofort auf offene Tabs.

## Voreinstellungen

Ein Klick stellt mehrere Optionen auf einmal um. Wer danach eine einzelne Option ändert, sieht „Benutzerdefiniert".

| Voreinstellung | Wirkung |
|---|---|
| Einklappen, Schlagzeile beim Darüberfahren | Standard. Treffer werden zu einer kleinen Leiste; Darüberfahren zeigt die Schlagzeile, Klick zeigt den Inhalt. |
| Strikt: alles ausblenden | Blendet komplett aus, prüft jede Erwähnung (nicht nur Schlagzeilen) und sperrt ganze Artikel. |
| Verpixeln (Klick zum Anzeigen) | Treffer bleiben an ihrem Platz, sind aber verschwommen und leicht ausgeblendet; Klick zeigt den Inhalt. Das Layout verschiebt sich nicht. |
| Bilder → süße Tiere (eingebaute Zeichnungen) | Text bleibt, Treffer-Bilder werden durch eingebaute Tierzeichnungen ersetzt (funktioniert offline). |
| Bilder → zufällige Tierfotos (online) | Dasselbe mit zufälligen Tierfotos von placedog.net, cataas.com und placebear.com. |
| Nur Bilder ausblenden | Treffer-Bilder verschwinden, Text bleibt. |
| Nur Text ausblenden | Treffer-Text wird eingeklappt, Bilder bleiben. |

## Schalter

- **Aktiviert**: Hauptschalter.
- **Deaktivieren auf** (aktuelle Seite): schaltet die Erweiterung für eine Seite ab, z. B. wenn du dort zum Thema recherchierst.
- **Ganze Artikel ausblenden** (standardmäßig aus; die Voreinstellung „Strikt" schaltet es ein): Artikelseiten, deren Schlagzeile, URL oder (Treffer in „Jeder Erwähnung") Schlagwörter passen, werden von einer Vollbild-Sperre mit „Zurück" und „Trotzdem anzeigen" verdeckt.
- **Link-URLs, Bilder, Alt-Texte prüfen**: prüft auch Link-URLs (`/politik/afd-...`), Bilddateinamen sowie `alt`, `title` und `aria-label`. Ohne diese Option zählt nur sichtbarer Text (gesperrte Domains und Pfade wirken weiterhin).

- **Auf dieser Seite alles anzeigen**: Knopf unter dem Zähler im Popup. Zeigt alles Ausgeblendete im aktuellen Tab, bis du neu lädst; die Einstellungen bleiben unverändert.

## Blockieren

| Wert | Wirkung |
|---|---|
| Alles (Text + Bilder) | Der ganze Eintrag (Karte, Beitrag, Ergebnis) wird ausgeblendet. |
| Nur Bilder & Videos | Nur Bilder und Videos passender Einträge werden ausgeblendet oder ersetzt; Text bleibt. Winzige Icons bleiben unberührt. |
| Nur Text | Nur der passende Text wird ausgeblendet; Bilder bleiben. |

Die Vollbild-Sperre für Artikel funktioniert nur mit „Alles (Text + Bilder)".

## Bei Treffer

| Wert | Wirkung |
|---|---|
| Einklappen (Klick zum Anzeigen) | Eine kleine Leiste ersetzt den Eintrag. Benachbarte Leisten werden zusammengefasst („3 Inhalte · zum Vorschauen darüberfahren"). Klick zeigt den Inhalt. |
| Komplett ausblenden (ohne Spur) | Der Eintrag verschwindet ohne Spur (`display: none`; die Skripte der Seite laufen weiter). |
| Verpixeln (Klick zum Anzeigen) | Der Eintrag bleibt an seinem Platz, aber verpixelt. Klick zeigt ihn. |
| Bilder ersetzen | Bilder werden durch andere Bilder ersetzt (siehe unten). Alles, was kein Bild ist, wird stattdessen eingeklappt. |

### Die eingeklappte Leiste zeigt

| Wert | Wirkung |
|---|---|
| Schlagzeile beim Darüberfahren | Die Leiste bleibt klein und ändert nie ihre Größe. Beim Darüberfahren erscheint eine schwebende Vorschau mit der oder den Schlagzeilen und dem Klick-Hinweis. |
| Schlagzeile immer | Die Schlagzeile ist Teil der Leiste (bis zu zwei Zeilen). |
| Nur Hinweis | Nur ein allgemeiner Hinweis, nirgends eine Schlagzeile. |

### Ersetzen durch

| Wert | Wirkung |
|---|---|
| Süße Tiere (eingebaute Zeichnungen) | Neun eingebaute Zeichnungen. Offline, es wird nichts geladen. |
| Zufällige Tierfotos (online) | Zufällige Tierfotos von placedog.net, cataas.com und placebear.com. Diese Dienste sehen deine IP-Adresse und die angefragte Größe, aber nicht die besuchte Seite (es wird kein Referrer gesendet). Lässt sich ein Foto nicht laden, wird die eingebaute Zeichnung verwendet. |

## Einstellungen, die voneinander abhängen

Das Popup verhindert unsinnige Kombinationen:

- **Bilder ersetzen** funktioniert nur, wenn ausschließlich Bilder blockiert werden. Wer es wählt, bekommt bei *Blockieren* automatisch *Nur Bilder & Videos*; wählt man danach *Alles (Text + Bilder)* oder *Nur Text*, springt *Bei Treffer* zurück auf die eingeklappte Leiste.
- **Die eingeklappte Leiste zeigt** spielt nur für die eingeklappte Leiste eine Rolle und ist bei den anderen Modi ausgegraut.
- **Ganze Artikel ausblenden** (und die Sperre für blockierte Seiten) gibt es nur bei *Blockieren: Alles*; sonst ist der Schalter ausgegraut.

## Treffer in

| Wert | Wirkung |
|---|---|
| Schlagzeilen & Titeln | Schlagzeilen, Links, Titel und kurzer Text (bis etwa 140 Zeichen). Wenigste Fehltreffer. |
| Jeder Erwähnung | Jede Erwähnung überall, auch in langen Absätzen und in Artikel-Schlagwörtern. |

## Listen

Pro Zeile ein Eintrag. Gespeichert wird mit dem Knopf unter den Listen.

- **Stichwörter**: Parteibegriffe. Ein Begriff mit Großbuchstaben nach dem ersten Buchstaben (wie `AfD`) unterscheidet Groß- und Kleinschreibung, alle anderen nicht. Begriffe passen nur als ganzes Wort, ein Genitiv-„s" wird toleriert (`Weidels`).
- **Namen von Politikern**: Politiker. Dieselben Regeln wie bei den Stichwörtern. Bei häufigen Nachnamen lieber den vollen Namen eintragen.
- **Gesperrte Domains**: Links auf diese Seiten werden überall ausgeblendet (Subdomains eingeschlossen); wer sie öffnet, sieht die Vollbild-Sperre. Schema und `www.` werden ignoriert.
- **Gesperrte URL-Pfade**: blendet Links aus, deren Pfad den Eintrag enthält, ohne Beachtung der Groß-/Kleinschreibung; `*` ist ein Platzhalter (`/thema/afd*`).
- **Ausnahmen**: Ein Eintrag oder Artikel, der auch einen dieser Begriffe enthält, wird nie ausgeblendet. Ausnahmen gewinnen immer.

## Häufige Fragen

**Warum wird eine ganze Seite gesperrt?** Schlagzeile, URL oder (bei „Jeder Erwähnung") Schlagwörter haben gepasst, oder die Seite steht auf der Sperrliste. „Trotzdem anzeigen" zeigt sie für diesen Besuch.

**Wie hole ich etwas zurück?** Auf die Leiste klicken. Die Seite oder die Erweiterung mit den Schaltern oben deaktivieren.

**Warum verschwindet etwas Harmloses?** Ein Stichwort oder Name hat gepasst, oft ein kurzer Nachname. Einen Eintrag unter „Ausnahmen" ergänzen oder den Begriff entfernen.

**Ein normales Wort wird fälschlich ausgeblendet.** Kurze Begriffe sind riskant. `JA` (die Jugendorganisation) passt nur in Großbuchstaben, daher erwischt es auch Schlagzeilen wie „JA oder NEIN"; solche Wendungen unter „Ausnahmen" eintragen oder `JA` aus den Stichwörtern entfernen.

**Wird etwas irgendwohin gesendet?** Nein, außer bei den optionalen Online-Tierfotos. Siehe [PRIVACY.md](../PRIVACY.md).
