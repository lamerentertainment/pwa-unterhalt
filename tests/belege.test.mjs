import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zuZeilen, kasten } from '../src/belege/zeilen.js';
import { betraege, bildeBelege, erkenneArt, formel, monateZwischen, personenIn, rhythmus, schlageVor } from '../src/belege/regeln.js';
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
  assert.equal(b.nr, 'KB 4');
  const [v] = schlageVor(b, s, personenVon(f), 'e2');
  uebernimm(f, { ...v, phase, beleg: b.nr });
  uebernimm(f, { ...v, phase, beleg: b.nr });
  const wohnen = f.eltern[1].bedarf.filter((x) => x.text.startsWith('Wohnkosten'));
  assert.deepEqual(wohnen.map((x) => [x.art, x.betraege[phase], x.beleg, x.status]), [['wohnkosten', '1860', 'KB 4', 'belegt']]);
  assert.equal(bisher(f, 'e2', v.ziel, phase), '1860');
  uebernimm(f, { ...v, betrag: '130', phase, beleg: 'KB 5', weise: 'zusaetzlich', text: 'Parkplatz' });
  assert.equal(f.eltern[1].bedarf.at(-1).text, 'Parkplatz');
  assert.equal(f.eltern[1].bedarf.at(-1).art, '');
  assert.throws(() => uebernimm(leeresFormular(), { ...v, person: '', phase }), /Person/);
});
