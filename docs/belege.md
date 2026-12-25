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
- `public/beispiel/musterdossier.pdf` entsteht mit `scripts/musterdossier.mjs`.

## Fundstellen

Beim Übernehmen speichert der Posten Dateiname, Prüfsumme, Seite und Lage des Betrags im PDF (`fundstellen`).

Das PDF selbst liegt unverschlüsselt in der Datenbank des Browsers (IndexedDB, `src/belege/speicher.js`), ausserhalb des Falls. Der Export enthält es als Base64, die Datei wird damit rund ein Drittel grösser als das PDF. Beim Import zählt nur, was zur Prüfsumme passt. PDFs, die weder der offene noch ein gespeicherter Fall braucht, werden gelöscht: sofort, wenn dieses Fenster sie kannte, sonst nach einem Tag (`src/ui/pdfs.js`). Vorschläge, die noch nicht übernommen sind, werden nicht gespeichert.
