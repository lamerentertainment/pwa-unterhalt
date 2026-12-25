# pwa-unterhalt

Offline-PWA für gerichtliche Unterhaltsberechnungen (Kinder- und Ehegattenunterhalt): Belegdossier
einlesen, Posten prüfen, rechnen, Erwägungen und Dispositiv erzeugen.

**Stand: Etappe 2, Rechenkern und Texte.** Noch keine Oberfläche, kein Belegimport.

```sh
npm test            # Node ab Version 20, keine Abhängigkeiten
npm run beispiel    # schreibt ausgabe/beispiel.html
```

- `src/einstellungen.js` Ansätze, Stichtage, Rundung
- `src/rechnen/` reine Funktionen: `unterhalt.js` (eine Phase), `bedarf.js`, `phasen.js`, `geld.js`
- `src/fall.js` Aufbau eines Falls mit allen Phasen
- `src/texte/` Erwägungen und Dispositiv, Ausgabe als Text und HTML (`docs/texte.md`)
- `tests/faelle/` publizierte Entscheide als Testfälle
- `docs/rechenregeln.md` Regeln mit Fundstellen, offene Praxisfragen

Etappen: 1 Rechenkern · 2 Erwägungen und Dispositiv · 3 Oberfläche mit Handeingabe ·
4 Belegdossier (OCR aus `pwa-pdf-einfuegen`) · 5 Steuerschätzung, Patchwork, Vorsorgeunterhalt, Abänderung.
