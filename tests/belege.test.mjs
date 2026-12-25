import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zuZeilen, kasten } from '../src/belege/zeilen.js';
import { betraege, bildeBelege, erkenneArt, formel, monateZwischen, personenIn, rhythmus, schlageVor, ZIELE } from '../src/belege/regeln.js';
import { blattVon, nummerText, parteiAusStempeln, stempelVon } from '../src/belege/nummern.js';
import { bisher, personenVon, uebernimm } from '../src/belege/uebernahme.js';
import { betrag, leeresFormular } from '../src/ui/formular.js';
import { musterfall } from '../src/ui/beispiel.js';

// «Bezeichnung | Betrag» je Zeile
const seite = (nr, text) => ({
  nr,
  zeilen: zuZeilen(text.trim().split('\n').flatMap((z, i) => z.split('|').map((t, j) => ({ text: t.trim(), x: 50 + j * 350, y: 50 + i * 20, w: t.trim().length * 5, h: 11 })))),
});
const PERSONEN = [
  { id: 'e1', name: 'Martin Muster', rolle: 'eltern' }, { id: 'e2', name: 'Sandra Muster', rolle: 'eltern' },
  { id: 'k1', name: 'Lena Muster', rolle: 'kind' }, { id: 'k2', name: 'Nino Muster', rolle: 'kind' },
];
const kurz = (text, einreicher = 'e2', personen = PERSONEN) => {
  const s = [seite(1, text)];
  return schlageVor(bildeBelege(s)[0], s, personen, einreicher).map((v) => [v.person, v.ziel.text, v.betrag, v.pruefen]);
};

test('Beträge in Belegen lesen', () => {
  const r = (t, g) => betraege(t, g).map((b) => b.rappen / 100);
  assert.deepEqual(r("Fr. 1'390.00"), [1390]);
  assert.deepEqual(r('CHF 1’390.–'), [1390]);
  assert.deepEqual(r("93'600"), [93600]);
  assert.deepEqual(r('413.-- und 12,50'), [413, 12.5]);
  assert.deepEqual(r('geb. 14.03.2016 am 01.02.25, Nr. 756.1234.5678.90'), []);
  assert.deepEqual(r('48600'), []);
  assert.deepEqual(r('11 48600', true), [48600]);
  assert.equal(betraege('Rabatt -6.40')[0].minus, true);
});

test('Zeitraum erkennen', () => {
  for (const [t, n] of [['Prämie pro Monat', 1], ['Jahresabo', 12], ['Januar 2026', 1], ['Zins pro Quartal', 3], ['pro Semester', 6], ['Betrag', null], ['Jahresprämie, zahlbar monatlich', null]]) assert.equal(rhythmus(t), n, t);
  assert.equal(monateZwischen('von 01.03.2025 bis 31.12.2025'), 10);
  assert.equal(betrag(formel(4860000, 12)), 405000);
});

test('Personen: voller Name vor Vorname, ein Lesefehler erlaubt', () => {
  assert.deepEqual(personenIn('Kinderzulage Lena Muster', PERSONEN), ['k1']);
  assert.deepEqual(personenIn('Frau Sandra Beispiel', PERSONEN), ['e2']);
  assert.deepEqual(personenIn('Sandia Muster', PERSONEN), ['e2']);
  assert.deepEqual(personenIn('Familie Muster', PERSONEN), []);
  assert.deepEqual(personenIn('Martin und Sandra Muster', PERSONEN), ['e1', 'e2']);
});

test('Schiefer Scan: Bezeichnung und Betrag bleiben in einer Zeile', () => {
  const n = 0.0157;
  const st = (text, x, zeile) => ({ text, x, y: 100 + zeile * 15 + (x + 30) * n, w: 60, h: 10, neigung: n });
  const z = zuZeilen([st('Nettolohn', 40, 1), st("48'600", 500, 1), st('Bruttolohn', 40, 0), st("55'080", 500, 0)]);
  assert.deepEqual(z.map((x) => x.text), ["Bruttolohn  55'080", "Nettolohn  48'600"]);
  const k = kasten(z[1], z[1].text.indexOf("48'"), z[1].text.length);
  assert.ok(k.x === 500 && k.w === 60);
});

test('Spalten verschmelzen nicht zu einer Zahl', () => {
  const st = (text, x, w) => ({ text, x, y: 10, w, h: 10 });
  assert.deepEqual(betraege(zuZeilen([st('Franchise 300', 0, 70), st('418.60', 300, 30)])[0].text).map((b) => b.rappen), [41860]);
  // pdf.js liefert Lücken auch als eigenes Stück mit Leerschlag
  assert.deepEqual(betraege(zuZeilen([st('Franchise 300', 0, 70), st(' ', 70, 230), st('418.60', 300, 30)])[0].text).map((b) => b.rappen), [41860]);
  assert.deepEqual(betraege('Total 1 390.00').map((b) => [b.rappen, b.leerschlag]), [[139000, true]]);
});

test('Lohnausweis: Ziffer 11, Teiljahr', () => {
  assert.deepEqual(kurz("Lohnausweis\nSandra Muster\nvon 01.01.2025 bis 31.12.2025\n8. Bruttolohn total | 55080\n11. Nettolohn | 48600"), [['e2', 'Nettolohn inkl. Anteil 13. Monatslohn', '48600/12', false]]);
  assert.deepEqual(kurz("Lohnausweis\nSandra Muster\nvon 01.04.2025 bis 31.12.2025\n11. Nettolohn | 36'000")[0].slice(2), ['36000/9', true]);
});

test('Lohnabrechnung ist immer monatlich', () => {
  assert.deepEqual(kurz("Lohnabrechnung Mai 2026\nHerr Martin Muster\nBruttolohn | 7'100.00\nAHV | -376.30\nNettolohn | 6'020.45\nFerienguthaben Jahr | 25")[0].slice(0, 3), ['e1', 'Nettolohn inkl. Anteil 13. Monatslohn', '6020.45']);
});

test('Miete: Brutto vor Netto, sonst Summe; Kaution und Parkplatz nie', () => {
  assert.equal(kurz("Mietvertrag\nMieterin: Sandra Muster\nParkplatz | 130.00\nKaution | 4'920.00\nNettomiete | 1'640.00\nNebenkosten | 220.00\nBruttomiete | 1'860.00")[0][2], '1860');
  assert.deepEqual(kurz("Mietvertrag\nMieterin: Sandra Muster\nNettomietzins | 1'640.00\nNebenkosten akonto | 220.00")[0], ['e2', 'Wohnkosten', '1860', true]);
});

test('Police mit mehreren Personen: KVG einzeln, VVG summiert', () => {
  const v = kurz('Musterkasse Versicherungspolice\nVersicherte Person: Sandra Muster\nObligatorische Krankenpflegeversicherung KVG, Franchise 300 | 418.60\nSpitalversicherung VVG | 38.40\nZusatzversicherung VVG | 17.20\nVersicherte Person: Lena Muster\nObligatorische Krankenpflegeversicherung KVG | 104.30\nVersicherte Person: Paul Fremd\nObligatorische Krankenpflegeversicherung KVG | 99.00\nTotal KVG | 621.90');
  assert.deepEqual(v, [['e2', 'Krankenkasse (KVG)', '418.60', false], ['k1', 'Krankenkasse (KVG)', '104.30', false], ['', 'Krankenkasse (KVG)', '99', true], ['e2', 'Zusatzversicherung (VVG)', '55.60', false]]);
});

test('Weitere Belegarten', () => {
  assert.deepEqual(kurz("Steueramt Musterstadt\nSteuerrechnung 2026\nSandra Muster\nSteuerbares Einkommen total | 41'300.00\nTotal Steuern | 2'700.00"), [['e2', 'Steuern', '2700/12', false]]);
  assert.deepEqual(kurz('Kita Muster\nRechnung Januar 2026\nKind: Nino Muster\nBetreuung | 860.00\nTotal | 956.00'), [['k2', 'Fremdbetreuung', '956', false]]);
  assert.deepEqual(kurz('Bank Muster\nHypothekarzins\nMartin Muster\nZinssatz 1.35 %\nHypothekarzins pro Quartal | 1\'350.00\nAmortisation | 2\'000.00')[0].slice(0, 3), ['e1', 'Wohnkosten', '1350/3']);
  assert.deepEqual(kurz('Jahresabo Verbund 2. Klasse\nPreis Jahresabo | 846.00')[0], ['e2', 'Arbeitsweg', '846/12', true]);
});

test('Unbekanntes bleibt ohne Vorschlag und eigener Beleg', () => {
  const s = [seite(1, 'Jahresabo Verbund\nPreis | 846.00'), seite(2, 'Restaurant\nSumme | 55.50'), seite(3, 'Musterkasse Versicherungspolice\nSeite 1 von 2\nKrankenversicherung KVG | 400.00'), seite(4, 'Seite 2 von 2\nBedingungen')];
  const b = bildeBelege(s);
  assert.deepEqual(b.map((x) => [x.art, x.seiten]), [['arbeitsweg', [1]], [null, [2]], ['krankenkasse', [3, 4]]]);
  assert.deepEqual(schlageVor(b[1], s, PERSONEN, 'e2'), []);
  assert.equal(erkenneArt(seite(1, 'Klageantwort\nBeweis: Lohnausweis, Mietvertrag, Police').zeilen), null);
});

test('Übernahme ins Formular', () => {
  const f = musterfall();
  const phase = f.phasen[0].id;
  assert.deepEqual(personenVon(f).map((p) => p.name), ['Martin Muster', 'Sandra Muster', 'Lena Muster', 'Nino Muster']);
  const s = [seite(1, 'KB 4\nMietvertrag\nMieterin: Sandra Muster\nBruttomiete | 1\'860.00')];
  const [b] = bildeBelege(s);
  assert.equal(b.nr, 'kläg.Bel. 4');
  const [v] = schlageVor(b, s, personenVon(f), 'e2');
  uebernimm(f, { ...v, phase, beleg: b.nr });
  uebernimm(f, { ...v, phase, beleg: b.nr });
  const wohnen = f.eltern[1].bedarf.filter((x) => x.text.startsWith('Wohnkosten'));
  assert.deepEqual(wohnen.map((x) => [x.art, x.betraege[phase], x.beleg, x.status]), [['wohnkosten', '1860', 'kläg.Bel. 4', 'belegt']]);
  assert.equal(bisher(f, 'e2', v.ziel, phase), '1860');
  uebernimm(f, { ...v, betrag: '130', phase, beleg: 'KB 5', weise: 'zusaetzlich', text: 'Parkplatz' });
  assert.equal(f.eltern[1].bedarf.at(-1).text, 'Parkplatz');
  assert.equal(f.eltern[1].bedarf.at(-1).art, '');
  assert.throws(() => uebernimm(leeresFormular(), { ...v, person: '', phase }), /Person/);
});

// Erkenntnisse aus veröffentlichten Mustern (Helsana, Comparis, Kilchberg, WEKA); Texte und Zahlen hier frei nachgestellt
test('Formular: Betrag unter der Bezeichnung, in der richtigen Spalte', () => {
  const st = (text, x, y) => ({ text, x, y, w: 90, h: 10 });
  const s = [{ nr: 1, zeilen: zuZeilen([
    st('Mietvertrag für Wohnräume', 40, 10), st('Muster, Sandra', 40, 30),
    st('Nettomietzins, CHF', 40, 60), st('Einstellhallenplatz, CHF', 215, 60), st("1'540.00", 40, 75), st('120.00', 215, 75),
    st('Nebenkosten Akonto, CHF', 40, 100), st('Total Bruttomietzins, CHF', 388, 100), st('230.00', 40, 115), st("1'890.00", 388, 115),
  ]) }];
  const [v] = schlageVor(bildeBelege(s)[0], s, PERSONEN, 'e1');
  assert.deepEqual([v.person, v.betrag], ['e2', '1890']);
});

test('Police einer Person: Gesamttotal mit Rabatten statt Summe der Produkte', () => {
  assert.deepEqual(kurz('Police Zusatzversicherung\nSandra Muster, Versicherten-Nr. 123\nSpitalzusatzversicherung | 40.00\nFamilienrabatt zu Ihren Gunsten | 2.00\nIhr Gesamtrabatt VVG beträgt CHF 2.00\nGesamttotal pro Monat | 38.00', 'e1'), [['e2', 'Zusatzversicherung (VVG)', '38', false]]);
});

test('Prämienübersicht: je Person Grund- und Zusatzversicherung', () => {
  assert.deepEqual(kurz('Prämienübersicht\nMartin Muster, Versicherten-Nr. 1\nGrundversicherung | 425.35\nZusatzversicherung | 49.10\nSandra Muster, Versicherten-Nr. 2\nGrundversicherung | 484.05\nZusatzversicherung | 60.80').map((x) => x.slice(0, 3)),
    [['e1', 'Krankenkasse (KVG)', '425.35'], ['e2', 'Krankenkasse (KVG)', '484.05'], ['e1', 'Zusatzversicherung (VVG)', '49.10'], ['e2', 'Zusatzversicherung (VVG)', '60.80']]);
});

test('Fremde Personen werden nie der einreichenden Partei zugeordnet', () => {
  assert.equal(kurz('Leistungsabrechnung\nAntonia Muster, Versicherten Nr. 5\nTotal zu Ihren Lasten | 173.50\nSandra Muster, Versicherten Nr. 6\nzu Ihren Gunsten | 20.00')[0][0], '');
  assert.equal(kurz("Lohnabrechnung März 2026\nFirma AG | Frau\nWeg 1 | Anna Fremd\nNettolohn | 4'845.85")[0][0], '');
});

test('Zulagen im Lohnbeleg werden beziffert', () => {
  const s = [seite(1, "Lohnabrechnung März 2026\nSandra Muster\nDazu kommt die Kinderzulage, zusätzlich sind CHF 154.15 Spesen zu zahlen\nKinderzulagen | 200.00\nAusbildungszulagen | 250.00\nNettolohn | 4'845.85")];
  const [v] = schlageVor(bildeBelege(s)[0], s, PERSONEN, 'e2');
  assert.ok(v.pruefen && v.hinweise.some((h) => h.includes('Fr. 450.')));
});

test('Steuerrechnung: geschuldete, nicht einfache Steuer; Belegnummer nicht aus der E-Mail-Adresse', () => {
  assert.equal(kurz("Gemeindesteueramt\nSchlussrechnung Staats- und Gemeindesteuern\nSandra Muster\nTotal einf. Staatssteuer | 5'213.00\nGeschuldete Steuern | 8'990.35\nSaldo | 0.00")[0][2], '8990.35/12');
  assert.equal(bildeBelege([seite(1, 'kb3.stadt@kasse.ch\nPolice\nKrankenversicherung KVG | 1.00')])[0].nr, '');
});

test('Übersicht und Police mit demselben Betrag zählen nur einmal', () => {
  const f = leeresFormular();
  const id = f.eltern[0].id;
  const ziel = ZIELE.kvg;
  for (const beleg of ['S. 7', 'S. 8']) uebernimm(f, { person: id, ziel, betrag: '484.05', phase: f.phasen[0].id, beleg });
  const posten = f.eltern[0][ziel.feld].filter((x) => x.beleg);
  assert.deepEqual([posten.length, posten[0].betraege[f.phasen[0].id], posten[0].beleg], [1, '484.05', 'S. 7; S. 8']);
});

test('Titel unterhalb der Anschrift; ein Beilagenverzeichnis ist kein Beleg', () => {
  const brief = 'Musterkasse\nTeam Muster\n041 000 00 00\nRechnung Nr. 5\nSandra Muster\nWeg 1\nStadt\n16. Dezember 2025';
  assert.equal(erkenneArt(seite(1, `${brief}\nLeistungsabrechnung\nTotal zu Ihren Lasten | 20.00\nGrundversicherung Franchise | 300.00\nZusatzversicherung | 1.00`).zeilen), 'gesundheit');
  assert.equal(erkenneArt(seite(1, 'Klageantwort\nBeilagenverzeichnis\n1\n2\n3\n4\nLohnausweis\nMietvertrag\nSteuerrechnung').zeilen), null);
});

test('Taggeldabrechnung mit Kinderzulagen; Lohnausweis mit langer dreisprachiger Bezeichnung', () => {
  assert.equal(erkenneArt(seite(1, "Abrechnung\nHerr\nMuster Georg\nVers. Verdienst\nTaggeld | 189.85\nEntschädigung | 2'126.30\nKinderzulagen | 116.60\nAHV | 109.50\nNetto | 2'055.45\nAuszahlung | 2'055.45").zeilen), 'taggeld');
  const s = [seite(1, 'Lohnausweis\nSandra Muster\n7. Autres prestations – Altre prestazioni Familienzulagen | 2580\n11. Nettolohn | 48080')];
  assert.ok(schlageVor(bildeBelege(s)[0], s, PERSONEN, 'e2')[0].hinweise.some((h) => h.includes('Fr. 2580.')));
});

// Seite im Format A4 mit Text an bestimmter Stelle: [Text, x, y]
const a4 = (nr, stuecke, kopf) => {
  const z = (l) => zuZeilen(l.map(([text, x, y]) => ({ text, x, y, w: text.length * 6, h: 11 })));
  return { nr, breite: 595, hoehe: 842, zeilen: z(stuecke), ...(kopf && { kopf: z(kopf) }) };
};
const TEXT = [['Schreiben ohne Merkmale', 60, 300], ['Freundliche Grüsse', 60, 500], ['Muster', 60, 520], ['Ende', 60, 540]];

test('Stempel in den üblichen Schreibweisen', () => {
  const s = (t) => { const x = stempelVon(seite(1, `${t}\nMusterfirma\nText`)); return x && `${x.kuerzel} ${x.zahl}`.trim(); };
  for (const t of ['kläg.Bel. 5', 'kläg. Bel. 5', 'Klägerische Beilage 5', 'klag.Bel. 5', 'KB 5', 'KB-5', 'Klägerischer Beleg Nr. 5', 'Klägerin Beleg 5']) assert.equal(s(t), 'kläg.Bel. 5', t);
  for (const t of ['bekl.Bel. 12', 'BB 12', 'Beklagtische Beilage 12', 'beklagt. Bel. 12']) assert.equal(s(t), 'bekl.Bel. 12', t);
  assert.equal(s('amtl.Bel. 3'), 'amtl.Bel. 3');
  assert.equal(s('Gesuchsgegnerische Beilage 3'), 'gesuchsg.Bel. 3');
  assert.equal(s('Beilage 7'), '7');
  for (const t of ['Belegnummer 47110815', 'kb3.stadt@kasse.ch', "Beleg 1'200.00", 'Bekleidung 12', 'Beleg 14.03.2026', 'Klage vom 3. Mai']) assert.equal(s(t), null, t);
});

test('Nummern je Dossier: Kürzel der Partei, Folgeseiten, Seite im Beleg', () => {
  const s = [
    a4(1, [['Beilage 1', 480, 30], ...TEXT]), a4(2, TEXT), a4(3, [['Mietvertrag', 60, 100], ['Bruttomietzins', 60, 200]]),
    a4(4, TEXT, [['bekl.Bel. 2', 40, 30]]), a4(5, [['Beilage 3', 480, 30], ...TEXT]), a4(6, [['Beilage 3', 480, 30], ...TEXT]),
  ];
  const b = bildeBelege(s, 'kläg.Bel.');
  assert.deepEqual(b.map((x) => [x.seiten, x.nr, x.pruefeNr]), [
    [[1], 'kläg.Bel. 1', false], [[2], 'kläg.Bel. 1', true], [[3], '', false], [[4], 'bekl.Bel. 2', false], [[5, 6], 'kläg.Bel. 3', false],
  ]);
  assert.deepEqual([blattVon(b, b[0], 1), blattVon(b, b[1], 2), blattVon(b, b[2], 3), blattVon(b, b[4], 6)], [1, 2, 0, 2]);
  assert.equal(parteiAusStempeln(s), 'bekl.Bel.');
  assert.deepEqual([nummerText(' 4 ', 'kläg.Bel.'), nummerText('4a', ''), nummerText('act. 7', 'kläg.Bel.')], ['kläg.Bel. 4', 'Bel. 4a', 'act. 7']);
});

test('Blosse Zahl in der Ecke: nur als aufsteigende Reihe und zum Prüfen', () => {
  const zahl = (nr, n, x = 550) => a4(nr, [[String(n), x, 30], ...TEXT]);
  assert.deepEqual(bildeBelege([zahl(1, 1), a4(2, TEXT), zahl(3, 2, 30), zahl(4, 3)]).map((b) => [b.nr, b.pruefeNr]), [['Bel. 1', true], ['Bel. 1', true], ['Bel. 2', true], ['Bel. 3', true]]);
  assert.deepEqual(bildeBelege([a4(1, TEXT), zahl(2, 2)]).map((b) => b.nr), ['', '']);
  assert.deepEqual(bildeBelege([zahl(1, 1, 300), zahl(2, 2, 300)]).map((b) => b.nr), ['', '']);
});
