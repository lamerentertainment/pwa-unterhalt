import { test } from 'node:test';
import assert from 'node:assert/strict';
import { berechneSteuern, bundestarif, kantonstarif } from '../src/steuern/tarif.js';
import { einheitenVon, schaetzeSteuern } from '../src/steuern/schaetzung.js';
import { istUebernommen, schaetze, uebernimmSteuern, weichtAb } from '../src/ui/steuern.js';
import { neuePosition, neuerPosten, zuFall } from '../src/ui/formular.js';
import { ergaenze } from '../src/ui/faelle.js';
import { aargau } from './faelle/ag-formular.mjs';
import { berechneFall } from '../src/fall.js';
import { erstelleUnterhaltstext } from '../src/texte/unterhaltstext.js';

test('Tarif Luzern: Werte der amtlichen Berechnungstabelle und der Wegleitung', () => {
  assert.equal(kantonstarif(2025, 'familie', 78800), 2359);
  assert.equal(kantonstarif(2025, 'familie', 1424300), 79760.9);
  assert.equal(kantonstarif(2025, 'familie', 1424400), 79766.4);
  assert.equal(kantonstarif(2026, 'allein', 10600), 3.5);
  assert.equal(kantonstarif(2027, 'allein', 10699), 3);
});

test('Tarif Bund: Werte von Form. 58c, Kinderermässigung, Mindestbetrag', () => {
  assert.equal(bundestarif(2025, 'allein', 100000), 2688);
  assert.equal(bundestarif(2025, 'familie', 200000), 11887);
  assert.equal(bundestarif(2026, 'allein', 793900), 91298.15);
  assert.equal(bundestarif(2027, 'allein', 797500), 91712.5);
  assert.equal(bundestarif(2026, 'familie', 79100, 2), 929 - 526);
  assert.equal(bundestarif(2026, 'familie', 53400, 1), 0);
});

// Totale aus dem Steuerrechner der ESTV (swisstaxcalculator.estv.admin.ch), abgefragt am 25.12.2026:
// alleinstehend oder mit Kindern im Haushalt, ohne Kirchensteuer, selbständiger Erwerb netto
test('Gesamtrechnung stimmt auf den Franken mit dem Rechner der ESTV überein', () => {
  for (const [jahr, gemeinde, netto, kinder, total] of [
    [2025, 'Emmen', 90000, 0, 14837], [2026, 'Emmen', 90000, 0, 14473], [2026, 'Luzern', 45000, 0, 3687], [2026, 'Luzern', 140000, 0, 23395],
    [2026, 'Emmen', 70000, 2, 2727], [2026, 'Luzern', 110000, 1, 10665], [2025, 'Emmen', 55000, 2, 283],
  ]) {
    const r = berechneSteuern({
      jahr, einheiten: einheitenVon({ gemeinde, konfession: 'andere' }, jahr).einheiten, familie: kinder > 0, kinderImHaushalt: kinder, lohn: 0, einkuenfte: netto,
      fahrkosten: 0, verpflegung: 0, unterhalt: 0, weitereAbzuege: 0, kinder: Array(kinder).fill({ abzug: 1, eigenbetreuung: 1, fremdbetreuung: 0, anteil: 1 }),
    });
    assert.ok(Math.abs(r.total - total) <= 1, `${jahr} ${gemeinde} ${netto}: ${r.total} statt ${total}`);
  }
});

test('Lohn: Berufspauschale, Höchstbeträge und Drittbetreuung', () => {
  const r = berechneSteuern({
    jahr: 2026, einheiten: 3.3, familie: true, kinderImHaushalt: 1, lohn: 60000, einkuenfte: 60000, fahrkosten: 9000, verpflegung: 5000, unterhalt: 0, weitereAbzuege: 1000,
    kinder: [{ abzug: 1, eigenbetreuung: 0.5, fremdbetreuung: 20000, anteil: 0.5 }],
  });
  const von = (l, t) => l.find((x) => x.text.startsWith(t))?.betrag;
  assert.deepEqual([von(r.kanton.abzuege, 'Fahr'), von(r.bund.abzuege, 'Fahr'), von(r.kanton.abzuege, 'Ausw'), von(r.kanton.abzuege, 'Übrige')], [6500, 3300, 3200, 2000]);
  assert.deepEqual([von(r.kanton.abzuege, 'Fremd'), von(r.bund.abzuege, 'Fremd'), von(r.kanton.abzuege, 'Eigen')], [9100, 12900, 1000]);
});

const mitGemeinde = (f, a = 'Emmen', b = 'Luzern') => {
  f.eltern[0].steuer.gemeinde = a;
  f.eltern[1].steuer.gemeinde = b;
  return f;
};
const rechne = (f) => {
  const { fall, fehler } = zuFall(f);
  assert.deepEqual(fehler, []);
  return { fall, s: schaetze(f, fall) };
};

test('Übernahme: Schätzung und Unterhalt passen zusammen, eine zweite Schätzung ändert nichts', () => {
  const f = mitGemeinde(aargau());
  const { fall, s } = rechne(f);
  assert.ok(s.schaetzung.every((x) => x.stabil));
  assert.ok(weichtAb(f, fall, s) && !istUebernommen(f));
  uebernimmSteuern(f, fall, s);
  const danach = rechne(f);
  assert.ok(!weichtAb(f, danach.fall, danach.s) && istUebernommen(f));

  // Unterhalt der fertigen Rechnung = Unterhalt, von dem die Steuern ausgehen
  berechneFall(danach.fall).forEach(({ ergebnis }, i) => {
    const bezahlt = (ergebnis.kinder.reduce((a, k) => a + k.barunterhalt + k.betreuungsunterhalt, 0) + ergebnis.ehegatte.betrag) * 0.12;
    const { eltern, kinder } = s.schaetzung[i];
    assert.ok(Math.abs(eltern.e1.unterhalt - bezahlt) < 25, `${eltern.e1.unterhalt} / ${bezahlt}`);
    assert.equal(eltern.e2.monat, eltern.e2.anteil + kinder.k1.betrag + kinder.k2.betrag);
    assert.deepEqual([eltern.e1.tarif, eltern.e2.tarif], ['allein', 'familie']);
  });
  const texte = JSON.stringify(erstelleUnterhaltstext(danach.fall).erwaegungen);
  assert.ok(texte.includes('Schätzung mit den Steuertarifen 2025 und 2026, Gemeinde Emmen, 3,7 und 3,6 Einheiten'));
  assert.ok(texte.includes('BGE 147 III 457'));

  f.eltern[0].einkommen[0].betraege[f.phasen[0].id] = '9000';
  const spaeter = rechne(f);
  assert.ok(weichtAb(f, spaeter.fall, spaeter.s));
});

test('Nur ein Elternteil geschätzt: die Steuern des anderen bleiben unverändert', () => {
  const f = mitGemeinde(aargau(), 'Emmen', '');
  const vorher = JSON.stringify([f.eltern[1].bedarf, f.kinder]);
  const { fall, s } = rechne(f);
  uebernimmSteuern(f, fall, s);
  assert.equal(JSON.stringify([f.eltern[1].bedarf, f.kinder]), vorher);
});

test('Alternierende Obhut: Steueranteil beim Empfänger, Tarif folgt den Alimenten', () => {
  const f = mitGemeinde(aargau());
  f.anpassungen = [];
  for (const k of f.kinder) {
    k.obhut = { [f.phasen[0].id]: 'alternierend' };
    for (const x of k.bedarf) if (x.art !== 'grundbetrag') x.bei = 'e2';
  }
  const { fall, s } = rechne(f);
  uebernimmSteuern(f, fall, s);
  const danach = rechne(f);
  assert.ok(!weichtAb(f, danach.fall, danach.s));
  assert.equal(s.schaetzung[0].eltern.e2.tarif, 'familie');
  assert.ok(f.kinder.every((k) => k.bedarf.filter((x) => x.stufe === 'steuern').every((x) => x.bei === 'e2')));
});

test('Alternierende Obhut: Familienzulagen versteuert der Elternteil, der sie bezieht', () => {
  const erhalten = (bezug) => {
    const f = mitGemeinde(aargau());
    f.anpassungen = [];
    for (const k of f.kinder) {
      k.obhut = { [f.phasen[0].id]: 'alternierend' };
      for (const x of k.bedarf) if (x.art !== 'grundbetrag') x.bei = 'e2';
      for (const x of k.einkommen) x.bezug = bezug;
    }
    return rechne(f).s.schaetzung[0].eltern;
  };
  assert.equal(erhalten('e2').e1.erhalten, 0);
  assert.ok(erhalten('e1').e1.erhalten > 0);
  assert.deepEqual(erhalten(''), erhalten('e2'));
});

test('Volljähriges Kind: Beitrag weder abgezogen noch versteuert, Kinderabzug beim leistungsfähigeren Elternteil', () => {
  const f = mitGemeinde(aargau());
  f.anpassungen = [];
  for (const k of f.kinder) Object.assign(k, { geboren: '2006-01-01' });
  for (const k of f.kinder) k.bedarf[0].betraege = { [f.phasen[0].id]: '1200' };
  const { s } = rechne(f);
  const { e1, e2 } = s.schaetzung[1].eltern;
  assert.equal(e2.tarif, 'allein');
  assert.ok(e1.kanton.abzuege.some((x) => x.text === 'Kinderabzug') && !e2.kanton.abzuege.some((x) => x.text === 'Kinderabzug'));
  assert.deepEqual(s.schaetzung[1].kinder, {});
});

test('Erwerb des Kindes erhöht seinen Steueranteil nicht', () => {
  const f = mitGemeinde(aargau());
  f.kinder[0].einkommen.push({ ...neuerPosten('Lehrlingslohn'), betraege: { [f.phasen[0].id]: '300' } });
  const { s, fall } = rechne(f);
  const zulage = fall.phasen[0].kinder.k1.einkommen[0].betrag;
  const u = berechneFall(fall)[0].ergebnis.kinder[0];
  assert.ok(Math.abs(s.schaetzung[0].kinder.k1.einkuenfte - (u.barunterhalt + zulage) * 0.12) < 600);
});

test('Eingaben: Einheiten von Hand, unbekannte Gemeinde, Speichern, mehrere Steuerposten', () => {
  const f = mitGemeinde(aargau(), 'hand', 'Luzern');
  assert.match(rechne(f).s.fehler, /Einheiten/);
  f.eltern[0].steuer.einheiten = '3,1';
  f.eltern[0].steuer.abzuege = { [f.phasen[0].id]: '7258' };
  const g = ergaenze(JSON.parse(JSON.stringify(f)));
  assert.deepEqual(g.eltern[0].steuer, f.eltern[0].steuer);
  g.eltern[0].bedarf.push({ ...neuePosition('Quellensteuer', 'steuern'), betraege: { [g.phasen[0].id]: '99' } });
  const { fall, s } = rechne(g);
  assert.equal(s.schaetzung[0].eltern.e1.einheiten, 3.1);
  uebernimmSteuern(g, fall, s);
  assert.equal(g.eltern[0].bedarf.filter((x) => x.stufe === 'steuern').length, 1);
  g.eltern[1].steuer.gemeinde = 'Zürich';
  assert.match(rechne(g).s.fehler, /Zürich/);
  assert.equal(schaetze(aargau(), zuFall(aargau()).fall), null);
});

test('Steuern und Unterhalt finden in vielen Konstellationen einen festen Wert', () => {
  let n = 0;
  const offen = [];
  let festgelegt = 0;
  for (const verfahren of ['eheschutz', 'kindesunterhalt']) for (const obhut of ['e2', 'alternierend']) for (const lohn1 of [3500, 5000, 7200, 9800, 14000, 25000]) for (const lohn2 of [0, 1500, 3200, 5200, 8000]) for (const manko of ['ja', 'nein']) {
    const f = mitGemeinde(aargau());
    const p = f.phasen[0].id;
    Object.assign(f, { verfahren, ehegattenunterhalt: verfahren === 'eheschutz', anpassungen: [] });
    f.eltern[0].einkommen = [{ ...neuerPosten('Lohn'), betraege: { [p]: String(lohn1) } }];
    f.eltern[1].einkommen = [{ ...neuerPosten('Lohn'), betraege: { [p]: String(lohn2) } }];
    f.eltern[1].betreuungsbedingt = { [p]: manko };
    for (const k of f.kinder) {
      k.obhut = { [p]: obhut };
      if (obhut === 'alternierend') for (const x of k.bedarf) if (x.art !== 'grundbetrag') x.bei = 'e2';
    }
    const { fall, s } = rechne(f);
    assert.ok(!s.fehler, s.fehler);
    s.schaetzung.forEach((x, i) => { n += 1; if (x.festgelegt) festgelegt += 1; if (!x.stabil) offen.push(`${verfahren} ${obhut} ${lohn1}/${lohn2} ${manko} P${i + 1}`); });
    if (s.schaetzung.every((x) => x.stabil)) {
      uebernimmSteuern(f, fall, s);
      const danach = rechne(f);
      assert.ok(!weichtAb(f, danach.fall, danach.s));
    }
  }
  assert.equal(n, 720);
  assert.deepEqual(offen, []);
  assert.ok(festgelegt > 0 && festgelegt < 40, `${festgelegt} festgelegt`);
});
