# Steuerschätzung

Geschätzt werden die Einkommenssteuern beider Eltern bei Wohnsitz im Kanton Luzern: Kanton, Gemeinde, Kirche, Personalsteuer und direkte Bundessteuer. Das Ergebnis ist ein Vorschlag. In den Bedarf kommt es erst mit «In den Bedarf übernehmen», und jeder Betrag bleibt überschreibbar.

## Quellen

| Daten | Quelle |
|---|---|
| Tarif und Abzüge Luzern 2025–2027 (§§ 40, 42, 57, 62, 232 StG LU) | [Dienststelle Steuern, Berechnungstabellen und Steuertarife](https://steuern.lu.ch/publikationen/nav_einheiten_tarife/b_berechnungstabellen_steuertarife); Wegleitung 2025 |
| Steuereinheiten der 80 Gemeinden 2025 und 2026 | [Gemeindeübersicht](https://steuern.lu.ch/publikationen/nav_einheiten_tarife/stnap_steuereinheiten_2026), eingelesen mit `scripts/steuergemeinden.mjs` |
| Tarif und Abzüge Bund 2025–2027 (Art. 33, 35, 36 DBG) | [Steuertarife ESTV](https://www.estv.admin.ch/de/steuertarife-zur-direkten-bundessteuer), Form. 58c; [Rundschreiben 2-220](https://www.estv.admin.ch/dam/de/sd-web/sqbIsYvx0tZg/2-220-D-2026-de.pdf) |
| Steueranteil des Kindes | BGE 147 III 457 E. 4.2.3.5 |

Jährlich nachführen: `src/steuern/daten.js` und die Gemeinden. Fehlt ein Jahr, gilt das nächstgelegene, mit Hinweis.

## Rechenweg

1. Einkünfte aus den Einkommensposten mal 12, dazu «Weitere Einkünfte» pro Jahr. Der Empfänger versteuert Kinderalimente, Ehegattenunterhalt und Familienzulagen, der Zahler zieht seine Beiträge ab. Beiträge an Volljährige sind weder abziehbar noch steuerbar.
2. Berufskosten nur bei Lohn: Posten «Arbeitsweg» und «Auswärtige Verpflegung» bis zum Höchstbetrag, dazu die Pauschale von 3 %. Als Lohn gilt ein Posten nach seinem Text (Lohn, Bonus, Gratifikation …; nicht Ersatzeinkommen oder selbständiger Erwerb).
3. Versicherungen, Kinder-, Eigen- und Fremdbetreuungsabzug, in Luzern der degressive Sozialabzug.
4. Familientarif für den Elternteil, der mit dem Kind lebt. Bei alternierender Obhut: wer Kinderalimente erhält, sonst wer mehr betreut, bei gleicher Betreuung wer mehr verdient. Familienzulagen versteuert dann, wer sie nach der Eingabe bezieht; einen Steueranteil des Kindes rechnen wir darauf beim anderen Elternteil nicht aus (Annahme).
5. Die Summe wird auf ganze Franken im Monat gerundet. Beim Empfänger geht der Steueranteil des Kindes in dessen Bedarf, beim Elternteil bleibt der Rest.
6. Steuern und Unterhalt werden abwechselnd neu gerechnet, bis sie zusammenpassen. Kippt dabei die Zuordnung des Familientarifs hin und her, weil ein kleiner Beitrag von der Steuer selbst abhängt, hält die App sie fest und weist darauf hin.

## Prüfung

- Tarif Luzern: alle Zeilen der amtlichen Tabellen 2025–2027 (62 905 Zeilen, je Alleinstehende und Familien), keine Abweichung.
- Tarif Bund für Alleinstehende: je 58 Zeilen von Form. 58c für 2025 und 2026, keine Abweichung. Elterntarif und 2027: nur einzelne Werte und der lückenlose Anschluss der Stufen.
- Gesamtrechnung: sieben erfundene Fälle ohne Alimente, auf den Franken gleich wie der [Steuerrechner der ESTV](https://swisstaxcalculator.estv.admin.ch).
- Nicht extern geprüft: Lohnabzüge und die Verteilung zwischen getrennten Eltern. Diese Regeln stammen aus Gesetz und Wegleitung.

## Annahmen, von einer Fachperson zu prüfen

1. Eine Phase wird mit den Tarifen des Jahres gerechnet, in dem sie beginnt, und so, als dauerte sie das ganze Jahr.
2. Beide Eltern werden getrennt besteuert, auch für das Jahr der Trennung.
3. Kinderabzug: mit Kinderalimenten ganz beim Empfänger, ohne Alimente je zur Hälfte. Bei Volljährigen beim Elternteil, der mehr trägt. Lebt ein volljähriges Kind bei einem Elternteil, ist der Familientarif dort von Hand auf «ja» zu stellen.
4. Fremdbetreuung bei alternierender Obhut: je Elternteil der halbe Höchstbetrag. Eigenbetreuung dann je zur Hälfte.
5. Der Versicherungsabzug wird ausgeschöpft; ohne Lohn gilt der höhere Ansatz ohne Säule 2 und 3a.
6. Gerechnet wird mit den Beiträgen, die die App ermittelt, nicht mit abweichend bezahlten.

Nicht erfasst: Vermögenssteuer, Quellensteuer, andere Kantone, Liegenschaften (nur über die Eingabefelder), Krankheitskosten.
