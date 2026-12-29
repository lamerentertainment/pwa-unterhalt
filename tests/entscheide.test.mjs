import { test } from 'node:test';
import assert from 'node:assert/strict';
import { berechnePhase } from '../src/rechnen/unterhalt.js';
import { fr, rund } from '../src/rechnen/geld.js';
import ag from './faelle/ag-zsu-2025-372.mjs';
import sg from './faelle/sg-fs-2024-26.mjs';
import { fall as ag208, erwartet as ag208Soll } from './faelle/ag-zsu-2025-208.mjs';
import { berechneFall } from '../src/fall.js';

const betrag = (e, fuer) => {
  const b = e.beitraege.find((x) => x.fuer === fuer);
  return b.bar ?? b.ehegatte;
};
const hat = (e, art) => e.hinweise.some((h) => h.art === art);

for (const f of ag) {
  test(`OGer AG ZSU.2025.372, ${f.name}`, () => {
    const e = berechnePhase(f.eingabe);
    assert.equal(e.ueberschuss, fr(f.ueberschuss));
    for (const [id, x] of Object.entries(f.anteile)) assert.equal(e.eltern[id].ueberschussanteil, fr(x));
    for (const k of e.kinder) assert.equal(k.rechnerischerUeberschussanteil, fr(f.rechnerisch));
    for (const [id, x] of Object.entries(f.beitraege)) assert.equal(betrag(e, id), fr(x), id);
  });
}

test('OGer AG ZSU.2025.208: alternierende Obhut, der Pflichtige behält die Kinderzulagen', () => {
  berechneFall(ag208).forEach(({ ergebnis: e }, i) => {
    const { ueberschuss, ...beitraege } = ag208Soll[i];
    assert.equal(e.ueberschuss, fr(ueberschuss));
    for (const [id, x] of Object.entries(beitraege)) assert.equal(betrag(e, id), fr(x), `Phase ${i + 1}, ${id}`);
    assert.ok(!hat(e, 'bezug_offen'));
  });
});

for (const f of sg) {
  test(`KGer SG FS.2024.26-EZE2, ${f.name}`, () => {
    const e = berechnePhase(f.eingabe);
    assert.equal(e.ueberschuss, fr(f.ueberschussAusTotalen ?? f.ueberschuss));
    assert.equal(e.kinder[0].quote.Vater, f.quoteVater);
    assert.equal(e.kinder[0].von, 'Vater');
    assert.equal(betrag(e, 'C'), fr(f.beitrag));
    if (f.gerechnet) assert.equal(rund(e.kinder[0].gerechnet, 500), fr(f.gerechnet));
  });
}

// BGE 147 III 265 E. 8.3: Obhut beim Vater, Mutter pflichtig, geschieden
const bge = (mutterEinkommen, mutter, vater, anpassungen) => berechnePhase({
  zivilstand: 'geschieden', ehegattenunterhalt: false, anpassungen,
  eltern: [
    { id: 'Vater', einkommen: fr(7200), bedarf: [{ betrag: fr(vater), stufe: 'be' }] },
    { id: 'Mutter', einkommen: fr(mutterEinkommen), bedarf: [{ betrag: fr(mutter), stufe: 'be' }] },
  ],
  kinder: [{ id: 'C', einkommen: fr(200), bedarf: [{ betrag: fr(1030), stufe: 'be' }], obhut: 'Vater' }],
});

test('BGE 147 III 265 E. 8.3.1: Pflichtige trägt nur, was über ihrem Existenzminimum liegt', () => {
  const e = bge(3800, 3498, 3691);
  assert.equal(e.ueberschuss, fr(2981));
  assert.equal(e.kinder[0].anspruch, fr(1426.2));
  assert.equal(e.kinder[0].gerechnet, fr(302));
  assert.equal(e.kinder[0].traegt.Vater, fr(1124.2));
  assert.ok(hat(e, 'leistungsgrenze') && hat(e, 'beteiligung_obhutsinhaber'));
  const ermessen = bge(3800, 3498, 3691, [{ art: 'barunterhalt', kind: 'C', betrag: fr(200), grund: 'Vater wesentlich leistungsfähiger' }]);
  assert.equal(betrag(ermessen, 'C'), fr(200));
});

test('BGE 147 III 265 E. 8.3.2: Anspruch, Rest der Eltern und Ermessensentscheid', () => {
  const e = bge(6300, 4183, 3791);
  assert.equal(e.ueberschuss, fr(4696));
  assert.equal(e.kinder[0].gerechnet, fr(1769.2));
  assert.equal(e.eltern.Vater.verbleibt, fr(3409));
  assert.equal(e.eltern.Mutter.verbleibt, fr(347.8));
  assert.ok(hat(e, 'beteiligung_obhutsinhaber'));
  const ermessen = bge(6300, 4183, 3791, [{ art: 'barunterhalt', kind: 'C', betrag: fr(1000), grund: 'Vater wesentlich leistungsfähiger' }]);
  assert.equal(betrag(ermessen, 'C'), fr(1000));
  assert.equal(ermessen.eltern.Mutter.verbleibt, fr(1117));
  assert.equal(rund(ermessen.eltern.Vater.verbleibt, 100), fr(2640)); // BGE: 2'639, Überschussanteil dort auf Franken abgerundet
});
