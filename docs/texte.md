# Textregeln

`erstelleUnterhaltstext(fall)` in `src/texte/unterhaltstext.js`; Aufbau des Falls in `src/fall.js`.
Vorlage für den Aufbau: OGer AG ZSU.2025.372. Die Formulierungen sind eigene.

## Aufbau

Rechtliche Grundlagen · Obhut und Phasen · Einkommen · Bedarf (je Person, Phasen als Spalten) · Überschuss ·
Kinderunterhalt · volljährige Kinder · (nach)ehelicher Unterhalt · Dispositiv.

Die rechtlichen Bausteine erscheinen nur, wenn sie zum Fall passen (`src/texte/rechtliches.js`).

## Ermessen bleibt beim Gericht

Der Text erfindet keine Begründung. Fehlt eine, steht ein `[Platzhalter]`, der auch in `offen` aufgeführt ist:
bestrittene oder nicht belegte Posten ohne Würdigung, hypothetisches Einkommen, Betreuungsbedingtheit des Mankos,
Verteilung des Überschusses, Beteiligung des Obhutsinhabers, nachehelicher Unterhalt, Grund je Phase, Vermögen, Teuerung.
Auffälligkeiten der Rechnung stehen in `warnungen`.

## Fundstellen

| Norm / Entscheid | Verwendet für | Geprüft |
|---|---|---|
| Art. 125, 176, 277, 285 ZGB; Art. 276, 301a ZPO | Grundlagen, Dispositiv | Wortlaut, Stand 1.7.2026 |
| BGE 147 III 265 E. 5.5, 7.2, 7.3, 8.1 | Methode, Bedarf, Reihenfolge, Obhut | gelesen |
| BGE 144 III 481 E. 4.7.6 | Schulstufenmodell | gelesen |
| BGE 149 III 441 E. 2.7; BGE 152 III 81 E. 5.4 | Überschuss bei Unverheirateten | gelesen |
| BGE 147 III 265 E. 6.6; 147 III 293 E. 4.5; 147 III 301 E. 4.3 | Verbindlichkeit der Methode | nur über das Zitat in BGE 152 III 81 E. 5.3.1 |
| LGVE 2009 I Nr. 42 | Existenzminimum Luzern | Abdruck im Luzerner Steuerbuch |

## Offen (Luzerner Praxis)

- Ziffern, Parteibezeichnungen und Schreibweise der Beträge (jetzt wie krg-kostenentscheid: `Fr. 750.--`)
- Wortlaut der Teuerungsklausel (jetzt Platzhalter) und der Klausel zu den Familienzulagen
- Dispositiv: ob Bar- und Betreuungsunterhalt getrennt ausgewiesen werden
- ZGB: Für den 1.1.2027 meldet die Rechtssammlung eine neue Fassung; betroffene Artikel vor Gebrauch nachprüfen

## Vom Text zur Eingabe

Absätze, Tabellenzeilen und einzelne Beträge tragen in der Vorschau ihre Quelle (`quelle`, Schlüssel in `src/ui/sprung.js`). Ein Klick öffnet den Posten samt Belegseite. Errechnete Beträge führen zu allen Eingaben, auf denen sie beruhen. Die Kopie für Word enthält davon nichts. Neue Textbausteine mit Beträgen brauchen eine Quelle; `tests/sprung.test.mjs` prüft, dass jede zu einer Eingabe führt.
