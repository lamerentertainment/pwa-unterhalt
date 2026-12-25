# Belegimport

PDF → Seiten → Zeilen → Belege → Vorschläge → Bestätigung durch einen Menschen → Formular.

- **Lesen** (`src/belege/einlesen.js`): Digitale Seiten liefern ihren Text. Gescannte Seiten gehen durch PP-OCRv5 im Browser (aus `pwa-pdf-einfuegen`). Modell und Laufzeit liegen unter `public/vendor/` und werden beim Bauen geholt (`scripts/vendor.mjs`, feste Revision, SHA-256). Die App selbst lädt nichts von fremden Servern.
- **Regeln** (`src/belege/regeln.js`): Belegart, Betrag, Zeitraum und Person. Kein Sprachmodell.
- **Übernahme** (`src/belege/uebernahme.js`): erst nach Klick auf «Übernehmen», mit Fundstelle als Beleg.

## Belegarten

| Art | Posten | Besonderes |
|---|---|---|
| Lohnausweis | Nettolohn | Ziffer 11, geteilt durch die Monate im Ausweis; Familienzulagen sind von Hand abzuziehen |
| Lohnabrechnung | Nettolohn | Monatsbetrag; 13. Monatslohn von Hand |
| Mietvertrag | Wohnkosten | Brutto vor Netto plus Nebenkosten; ohne Kaution und Parkplatz |
| Hypothekarzins | Wohnkosten | ohne Amortisation |
| Krankenkassenpolice | KVG, VVG | je versicherte Person; mehrere VVG-Prämien summiert |
| Leistungsabrechnung | Gesundheitskosten | |
| Steuerrechnung | Steuern | Hinweis auf gemeinsame Veranlagung |
| Fremdbetreuung | Fremdbetreuung | |
| Abonnement ÖV | Arbeitsweg | |
| Familienzulagen | Familienzulagen | je Kind |
| Taggeld, Rente | Ersatzeinkommen | |

## Grenzen

- Geprüft an selbst erstellten Mustern, nicht an echten Belegen. Tabellen mit Spalten je Versicherung («Name | KVG | VVG») werden nicht verstanden.
- Unbekannte Belege erhalten keinen Vorschlag. Ein Klick auf einen Betrag im PDF setzt ihn beim gewählten Vorschlag ein.
- Das interne Sprachmodell für unklare Belege ist nicht eingebaut.
- `public/beispiel/musterdossier.pdf` entsteht mit `scripts/musterdossier.mjs`.
