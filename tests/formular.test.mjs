import { test } from 'node:test';
import assert from 'node:assert/strict';
import { betrag, fuegePhaseEin, grundbetragStandard, leeresFormular, loescheKind, loeschePhase, neuePosition, neuesKind, phasenVorschlaege, wertAm, zuFall } from '../src/ui/formular.js';
import { ergaenze, exportInhalt, ladeEntwurf, ladeFaelle, leseImport, loescheFall, sichereEntwurf, speichereFall } from '../src/ui/faelle.js';
import { aargau } from './faelle/ag-formular.mjs';
import { berechneFall } from '../src/fall.js';
import { erstelleUnterhaltstext } from '../src/texte/unterhaltstext.js';
import { fr } from '../src/rechnen/geld.js';

const beitraege = (f) => {
  const { fall, fehler } = zuFall(f);
  assert.deepEqual(fehler, []);
  return berechneFall(fall).map((p) => p.ergebnis.beitraege.map((b) => (b.bar ?? b.ehegatte) / 100));
};
const ENTSCHEID = [[1010, 845, 3700], [1210, 1040, 3735], [1305, 1360, 3210]];

test('Aargauer Fall ergibt über das Formular die Beiträge des Aargauer Entscheids', () => {
  assert.deepEqual(beitraege(aargau()), ENTSCHEID);
  const t = erstelleUnterhaltstext(zuFall(aargau()).fall);
  assert.ok(JSON.stringify(t.erwaegungen).includes("Fr. 1'390.-- abzüglich Wohnkostenanteil der Kinder von Fr. 500.--"));
});

test('Bezug der Familienzulagen: Übersetzung, Speichern, ältere Fälle ohne Angabe', () => {
  const f = aargau();
  f.kinder[0].einkommen[0].bezug = 'e1';
  const g = ergaenze(JSON.parse(JSON.stringify(f)));
  assert.equal(zuFall(g).fall.phasen[0].kinder.k1.einkommen[0].bezug, 'e1');
  assert.deepEqual(beitraege(g), ENTSCHEID); // alleinige Obhut: ohne Wirkung
  delete f.kinder[0].einkommen[0].bezug;
  assert.equal(ergaenze(JSON.parse(JSON.stringify(f))).kinder[0].einkommen[0].bezug, '');
});

test('Beträge lesen', () => {
  assert.equal(betrag("Fr. 1'390.50"), 139050);
  assert.equal(betrag('16080/12'), 134000);
  assert.equal(betrag('750.--'), 75000);
  assert.equal(betrag('12,5'), 1250);
  assert.equal(betrag(' '), null);
  for (const x of ['abc', '-5', '1/0', '1.234']) assert.throws(() => betrag(x), x);
});

test('Leeres Feld übernimmt die vorherige Phase, 0 beendet', () => {
  const ph = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.equal(wertAm({ a: '5', c: '0' }, ph, 1), '5');
  assert.equal(wertAm({ a: '5', c: '0' }, ph, 2), '0');
});

test('Phase einfügen ändert nichts am Ergebnis, löschen erhält die Werte der folgenden', () => {
  const f = aargau();
  fuegePhaseEin(f, '2026-03-01', 'Test');
  const b = beitraege(f);
  assert.deepEqual(b[1], b[2]);
  loeschePhase(f, f.phasen[2].id);
  assert.deepEqual(beitraege(f), ENTSCHEID);
  loeschePhase(f, f.phasen[0].id);
  assert.equal(f.phasen[0].ab, '2025-03-01');
  assert.deepEqual(beitraege(f), ENTSCHEID.slice(1));
  fuegePhaseEin(f, '2025-01-01');
  assert.deepEqual(beitraege(f)[0], ENTSCHEID[1]);
});

test('Standard-Grundbeträge nach Obhut, Alter und Wohnform', () => {
  const f = aargau();
  const [v, m] = f.eltern;
  assert.equal(grundbetragStandard(f, v, 0), fr(1200));
  assert.equal(grundbetragStandard(f, m, 0), fr(1350));
  assert.equal(grundbetragStandard(f, f.kinder[1], 1), fr(400));
  assert.equal(grundbetragStandard(f, f.kinder[1], 2), fr(600));
  m.partnerschaft = true;
  assert.equal(grundbetragStandard(f, m, 0), fr(1000));
});

test('Alternierende Obhut teilt den Grundbetrag und verlangt den Ort der Kosten', () => {
  const f = aargau();
  const k = f.kinder[0];
  k.obhut = { [f.phasen[0].id]: 'alternierend' };
  k.anteilE1 = { [f.phasen[0].id]: '40' };
  assert.ok(zuFall(f).fehler.some((x) => /bei welchem Elternteil/.test(x.text)));
  for (const x of k.bedarf) if (x.art !== 'grundbetrag') x.bei = 'e2';
  const { fall, fehler } = zuFall(f);
  assert.deepEqual(fehler, []);
  assert.deepEqual(fall.phasen[0].kinder.k1.bedarf.slice(0, 2).map((p) => [p.bei, p.betrag]), [['e1', fr(240)], ['e2', fr(360)]]);
  berechneFall(fall);
});

test('Wohnkostenanteile in beiden Haushalten mindern die jeweiligen Wohnkosten', () => {
  const f = aargau();
  const id = f.phasen[0].id;
  const k = f.kinder[0];
  k.obhut = { [id]: 'alternierend' };
  for (const x of k.bedarf) if (x.art !== 'grundbetrag') x.bei = 'e2';
  k.bedarf.push({ ...neuePosition('Wohnkostenanteil', 'be', 'wohnanteil'), bei: 'e1', betraege: { [id]: '300' } });
  const { fall, fehler } = zuFall(f);
  assert.deepEqual(fehler, []);
  const wohnen = (e) => fall.phasen[0].eltern[e].bedarf.find((p) => p.text === 'Wohnkosten').betrag;
  assert.equal(wohnen('e1'), fr(2480));
  assert.equal(wohnen('e2'), fr(890));
});

test('Volljährigkeit folgt aus dem Geburtsdatum', () => {
  const f = aargau();
  f.kinder[0].geboren = '2008-01-15';
  assert.ok(zuFall(f).fehler.some((x) => x.ort.startsWith('C., Grundbetrag')));
  f.kinder[0].bedarf[0].betraege = { [f.phasen[0].id]: '1200' };
  const { fall } = zuFall(f);
  assert.equal(fall.phasen[1].kinder.k1.volljaehrig, undefined);
  assert.equal(fall.phasen[2].kinder.k1.volljaehrig, true);
});

test('Fehler nennen den Ort', () => {
  const f = leeresFormular();
  const orte = zuFall(f).fehler.map((x) => x.ort);
  assert.ok(orte.includes('Phasen') && orte.includes('Kind 1'));
  const b = aargau();
  b.eltern[0].bedarf[1].betraege[b.phasen[0].id] = 'zwei';
  assert.deepEqual(zuFall(b).fehler[0], { ort: 'Kläger, Wohnkosten, Phase 1', text: '«zwei» ist kein gültiger Betrag.' });
  const w = aargau();
  w.eltern[1].bedarf[1].betraege[w.phasen[0].id] = '400';
  assert.ok(zuFall(w).fehler.some((x) => /übersteigt/.test(x.text)));
});

test('Phasenvorschläge ohne bereits erfasste Grenzen und nach dem Ende', () => {
  const f = aargau();
  const v = phasenVorschlaege(f);
  assert.ok(!v.some((p) => p.ab === '2026-06-01'));
  assert.ok(v.some((p) => p.ab === '2031-05-01'));
  f.bis = '2028-12-31';
  assert.deepEqual(phasenVorschlaege(f), []);
});

test('Kinder erhalten eindeutige Kennungen, Löschen entfernt Anpassungen', () => {
  const f = aargau();
  loescheKind(f, 'k1');
  assert.ok(f.anpassungen.every((a) => a.kind !== 'k1'));
  assert.equal(neuesKind(f.kinder).id, 'k3');
});

function speicher() {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
}

test('Speichern, Entwurf, Export und Import erhalten das Ergebnis', () => {
  const s = speicher();
  const a = speichereFall({ formular: aargau() }, s);
  speichereFall({ id: a.id, formular: { ...aargau(), name: 'Neu' } }, s);
  assert.deepEqual(ladeFaelle(s).map((x) => x.name), ['Neu']);
  loescheFall(a.id, s);
  assert.equal(ladeFaelle(s).length, 0);
  sichereEntwurf({ id: null, formular: aargau() }, s);
  assert.deepEqual(beitraege(ladeEntwurf(s).formular), ENTSCHEID);
  assert.deepEqual(beitraege(leseImport(exportInhalt(aargau())).formular), ENTSCHEID);
  assert.throws(() => leseImport('{}'), /nicht aus dieser App/);
  assert.throws(() => leseImport('x'), /JSON/);
});

test('Beschädigte Daten werden zu einem brauchbaren Formular', () => {
  const f = ergaenze({ name: 5, eltern: 'x', kinder: [null, { id: 'k1', name: 'A', einkommen: [1] }, { id: 'k1' }], phasen: [], anpassungen: [{}] });
  assert.equal(new Set(f.kinder.map((k) => k.id)).size, 3);
  assert.equal(f.phasen.length, 1);
  assert.ok(Array.isArray(zuFall(f).fehler));
});
