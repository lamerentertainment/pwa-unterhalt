# Belegimport

PDF → Seiten → Zeilen → Belege → Vorschläge → Bestätigung durch einen Menschen → Formular.

- **Lesen** (`src/belege/einlesen.js`): Digitale Seiten liefern ihren Text, ausgefüllte Formularfelder eingeschlossen. Gescannte Seiten gehen durch PP-OCRv5 im Browser (aus `pwa-pdf-einfuegen`). Modell und Laufzeit liegen unter `public/vendor/` und werden beim Bauen geholt (`scripts/vendor.mjs`, feste Revision, SHA-256). Die App selbst lädt nichts von fremden Servern.
- **Regeln** (`src/belege/regeln.js`): Belegart, Betrag, Zeitraum und Person. Kein Sprachmodell.
- **Übernahme** (`src/belege/uebernahme.js`): erst nach Klick auf «Übernehmen», mit Fundstelle als Beleg.

## Belegarten

| Art | Posten | Besonderes |
|---|---|---|
| Lohnausweis | Nettolohn | Ziffer 11, geteilt durch die Monate im Ausweis; enthaltene Familienzulagen werden beziffert, abzuziehen von Hand |
| Lohnabrechnung | Nettolohn | Monatsbetrag; 13. Monatslohn von Hand |
| Mietvertrag | Wohnkosten | auch Formulare mit dem Betrag unter der Bezeichnung; Brutto vor Netto plus Nebenkosten; ohne Kaution und Parkplatz |
| Hypothekarzins | Wohnkosten | ohne Amortisation |
| Krankenkassenpolice | KVG, VVG | je versicherte Person; mehrere VVG-Prämien summiert; bei Policen einer Person das Gesamttotal nach Rabatten |
| Leistungsabrechnung | Gesundheitskosten | |
| Steuerrechnung | Steuern | Hinweis auf gemeinsame Veranlagung |
| Fremdbetreuung | Fremdbetreuung | |
| Abonnement ÖV | Arbeitsweg | |
| Familienzulagen | Familienzulagen | je Kind |
| Taggeld, Rente | Ersatzeinkommen | |

## Grenzen

- Geprüft an selbst erstellten und an veröffentlichten Mustern (Helsana, Raiffeisen, WEKA, ESTV, Comparis, Gemeinde Kilchberg, KIGA Baselland; lokal unter `quellen/`, wegen des Urheberrechts nicht im Repo), nicht an echten Belegen. Zu Hypothekarzins, Fremdbetreuung und Familienzulagen fand sich kein veröffentlichtes Muster.
- Kommt die Person im Beleg im Fall nicht vor, bleibt das Feld leer. Das gelingt nur bei erkennbarer Anschrift («Herr/Frau») oder Versichertennummer.
- Tabellen mit Spalten je Versicherung («Name | KVG | VVG») werden nicht verstanden.
- Unbekannte Belege erhalten keinen Vorschlag. Ein Klick auf einen Betrag im PDF setzt ihn beim gewählten Vorschlag ein.
- Das interne Sprachmodell für unklare Belege ist nicht eingebaut.

## Beispielfall und Musterdossier

- Inhalt des Dossiers: `scripts/musterseiten.mjs` (20 Seiten, Belege beider Parteien, fünf davon als Scan). `scripts/musterdossier.mjs` erzeugt daraus `public/beispiel/musterdossier.pdf` und `src/ui/musterbelege.js` mit Prüfsumme, Beträgen und Fundstellen.
- `src/ui/beispiel.js`: `beispiel()` ist der ausgefüllte Fall und nimmt die Beträge aus `musterbelege.js`, `musterfall()` derselbe Fall ohne Beträge. Erfunden, im Aufbau angelehnt an OGer AG ZSU.2025.372.
- `tests/beispiel.test.mjs` prüft PDF, Fundstellen und Beträge gegeneinander.
- Absichtlich nicht übernommen: gemeinsame Steuerrechnung (stattdessen Schätzung), Einzahlungen in die Säule 3a, Parkplätze, Restaurantquittung.


## Fundstellen

Beim Übernehmen speichert der Posten Dateiname, Prüfsumme, Seite und Lage des Betrags im PDF (`fundstellen`).

Das PDF selbst liegt unverschlüsselt in der Datenbank des Browsers (IndexedDB, `src/belege/speicher.js`), ausserhalb des Falls. Der Export enthält es als Base64, die Datei wird damit rund ein Drittel grösser als das PDF. Beim Import zählt nur, was zur Prüfsumme passt. PDFs, die weder der offene noch ein gespeicherter Fall braucht, werden gelöscht: sofort, wenn dieses Fenster sie kannte, sonst nach einem Tag (`src/ui/pdfs.js`). Vorschläge, die noch nicht übernommen sind, werden nicht gespeichert. Wird ein PDF erneut geöffnet, gelten Vorschläge als übernommen, deren Stelle schon als Fundstelle im Fall steht.

## Belegnummer und Zitat

Zitiert wird nach Luzerner Übung: «kläg.Bel. 5», «bekl.Bel. 2», «amtl.Bel. 18», bei mehrseitigen Belegen mit der Seite im Beleg («kläg.Bel. 7 S. 1»; so z. B. OGer LU 11 08 146 vom 4. Mai 2009, KGer LU 1F 19 2 vom 29. Oktober 2019). Für Gesuchsteller ist keine publizierte Abkürzung gefunden; «gesuchst.Bel.» und «gesuchsg.Bel.» sind Vorschläge.

Die Nummer kommt vom Stempel oben auf der Seite (`src/belege/nummern.js`):

1. Beschriftet («kläg.Bel. 5», «KB 5», «Beilage 5»): Partei aus dem Stempel, sonst aus dem Kürzel des Dossiers («Zitiert als»).
2. Keine beschrifteten Stempel im Dossier: blosse Zahlen in einer oberen Ecke, nur als aufsteigende Reihe ab zwei Belegen, immer mit «Nr. prüfen».
3. Seite ohne Stempel und ohne andere Belegart: Nummer des vorherigen Belegs, mit «Nr. prüfen».

Klebt der Stempel als Bild oder Anmerkung auf einer digitalen Seite, liest die Texterkennung nur deren Kopf (oberste 18 %).

Mit Aktennummer des PDF lautet das Zitat «kläg.Bel. 4, act. 12 S. 3» (Seite im PDF), ohne alles «Belegdossier S. 3» (`src/belege/zitat.js`). Spätere Änderungen ersetzen das Zitat in allen Posten; von Hand geänderte Angaben im Feld «Beleg» bleiben stehen.
