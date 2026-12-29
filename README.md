# pwa-unterhalt

Offline-PWA für gerichtliche Unterhaltsberechnungen (Kinder- und Ehegattenunterhalt): Belegdossier
einlesen, Posten prüfen, rechnen, Erwägungen und Dispositiv erzeugen.

**Stand: Etappe 5, Steuerschätzung** (`docs/steuern.md`).

```sh
npm install
npm run dev         # Entwicklung
npm run build && npm run preview   # fertige App mit Offline-Speicher auf http://localhost:4180
npm test            # Node ab Version 20; Rechenkern und Texte ohne Abhängigkeiten
npm run beispiel    # schreibt ausgabe/beispiel.html
npm run build && firebase deploy --only hosting:app   # https://pwa-unterhalt.web.app (Projekt pwa-pdf-einfuegen)
```

- `src/einstellungen.js` Ansätze, Stichtage, Rundung
- `src/rechnen/` reine Funktionen: `unterhalt.js` (eine Phase), `bedarf.js`, `phasen.js`, `geld.js`
- `src/fall.js` Aufbau eines Falls mit allen Phasen
- `src/texte/` Erwägungen und Dispositiv, Ausgabe als Text und HTML (`docs/texte.md`)
- `src/ui/formular.js` Formular und Übersetzung in einen Fall; `src/ui/faelle.js` Speicherung im Browser, Export, Import
- `src/ui/sprung.js` Klick im Text führt zur Eingabe und zur Belegseite (`docs/texte.md`)
- `src/components/`, `src/App.vue` Oberfläche (Vue)
- `src/components/AnleitungTeil.vue` Kurzanleitung und Erklärung zur lokalen Verarbeitung (https://pwa-unterhalt.web.app/#anleitung)
- `src/belege/` Belegimport: Texterkennung, Regeln, Übernahme
- `src/steuern/` Steuerschätzung Kanton Luzern und Bund; `src/ui/steuern.js` Übernahme in den Bedarf
- `public/sw.js` Offline-Speicher: nach dem ersten Laden kommt alles aus dem Browser; die CSP lässt keine fremden Server zu
- `tests/faelle/` publizierte Entscheide als Testfälle
- `docs/rechenregeln.md` Regeln mit Fundstellen, offene Praxisfragen

Etappen: 1 Rechenkern · 2 Erwägungen und Dispositiv · 3 Oberfläche mit Handeingabe ·
4 Belegdossier (OCR aus `pwa-pdf-einfuegen`) · 5 Steuerschätzung (erstellt), Patchwork, Vorsorgeunterhalt, Abänderung.

## Version nachprüfen

Die Fusszeile der App und https://pwa-unterhalt.web.app/version.json nennen den Commit, aus dem die App gebaut
wurde. Vor dem Deploy committen und pushen, sonst steht dort «lokale Änderungen».

## Lizenz

[MIT](LICENSE)
