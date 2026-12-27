import { test } from 'node:test';
import assert from 'node:assert/strict';
import { musterfall } from '../src/ui/beispiel.js';
import { aargau } from './faelle/ag-formular.mjs';
import { dossiersVon, entferneDossier, leeresFormular, zuFall } from '../src/ui/formular.js';
import { vonBase64 } from '../src/belege/speicher.js';
import { ergaenze, exportInhalt, leseImport } from '../src/ui/faelle.js';
import { zieleVon } from '../src/ui/sprung.js';
import { uebernimm } from '../src/belege/uebernahme.js';
import { setzeAkte, setzeBelegnummer, setzeKuerzel, zitat } from '../src/belege/zitat.js';
import { ZIELE } from '../src/belege/regeln.js';
import { erstelleUnterhaltstext } from '../src/texte/unterhaltstext.js';
import { dispositivHtml, erwaegungenHtml } from '../src/texte/ausgabe.js';

const text = (f) => {
  const { fall, fehler } = zuFall(f);
  assert.deepEqual(fehler, []);
  return erstelleUnterhaltstext(fall);
};
const alleBloecke = (t) => [...t.erwaegungen.slice(1).flatMap((a) => [...a.bloecke, ...(a.unter ?? []).flatMap((u) => u.bloecke)]), ...t.dispositiv.flat()];
const quellen = (b) => [b.quelle, ...(b.stellen ?? []).map((s) => s.quelle), ...(b.tabelle?.zeilen ?? []).map((z) => z.quelle)].filter(Boolean);

test('Jede Quelle im Text führt zu einer Eingabe', () => {
  const alternierend = aargau();
  alternierend.anpassungen = [];
  for (const k of alternierend.kinder) {
    k.obhut = { [alternierend.phasen[0].id]: 'alternierend' };
    for (const x of k.bedarf) if (x.art !== 'grundbetrag') x.bei = 'e2';
  }
  const scheidung = aargau();
  Object.assign(scheidung, { verfahren: 'scheidung' });
  scheidung.kinder[0].geboren = '2006-01-01';
  scheidung.kinder[0].bedarf[0].betraege = { [scheidung.phasen[0].id]: '1200' };
  scheidung.anpassungen = scheidung.anpassungen.filter((a) => a.kind !== scheidung.kinder[0].id);
  for (const f of [aargau(), alternierend, scheidung]) {
    const t = text(f);
    const keys = [...alleBloecke(t).flatMap(quellen), t.quellen.ueberschuss, ...Object.values(t.quellen.beitrag), ...Object.values(t.quellen.offen)];
    assert.ok(keys.length > 60);
    for (const l of keys) for (const k of l) assert.ok(zieleVon(f, [k]).length, `ohne Ziel: ${k}`);
    // Jede Tabellenzeile mit Zahlen und jeder Betrag im Dispositiv führt irgendwohin
    for (const b of alleBloecke(t)) if (b.tabelle) for (const z of b.tabelle.zeilen) if (z.art !== 'titel' && !b.quelle) assert.ok(z.quelle?.length, z.text);
    for (const b of t.dispositiv.flat()) if (typeof b === 'string') assert.doesNotMatch(b, /Fr\. \d/);
    for (const o of t.offen) assert.ok(t.quellen.offen[o].length, `offen ohne Ziel: ${o}`);
  }
});

test('Zeile im Bedarf führt zum Posten, Betrag im Dispositiv zu Kind und Eltern', () => {
  const f = aargau();
  const t = text(f);
  const wohnen = f.eltern[0].bedarf.find((x) => x.art === 'wohnkosten');
  const zeile = t.erwaegungen.find((a) => a.titel === 'Bedarf').unter[0].bloecke[1].tabelle.zeilen.find((z) => z.text === wohnen.text);
  assert.deepEqual(zieleVon(f, zeile.quelle), [{ key: `posten/${wohnen.id}`, teil: 'e1', text: `Kläger: ${wohnen.text}` }]);
  const betrag = t.dispositiv[0].find((b) => b.text?.includes("Fr. 1'210.--"));
  assert.equal(betrag.phase, 1);
  assert.deepEqual(zieleVon(f, betrag.quelle).slice(0, 3).map((z) => z.text), ['C.: Bedarf', 'C.: Einkommen', 'Kläger: Einkommen']);
});

test('Quellen erscheinen nur in der Vorschau, nicht in der Kopie für Word', () => {
  const f = aargau();
  f.eltern[0].einkommen[0].text = 'Lohn <b>"A"</b>';
  const t = text(f);
  assert.doesNotMatch(erwaegungenHtml(t.erwaegungen) + dispositivHtml(t.dispositiv), /data-|tabindex|<span/);
  const v = erwaegungenHtml(t.erwaegungen, '1', true);
  assert.match(v, /<tr data-quelle="posten\/[^"]+" tabindex="0">/);
  assert.doesNotMatch(v, /<b>"A"/);
  const roh = (h) => h.replace(/ data-\w+="[^"]*"| tabindex="0"|<\/?span[^>]*>/g, '');
  assert.equal(roh(v), erwaegungenHtml(t.erwaegungen, '1'));
  assert.equal(roh(dispositivHtml(t.dispositiv, 1, true)), dispositivHtml(t.dispositiv));
});

test('Mehrere Einkommensposten: jeder Teil des Satzes führt zu seinem Posten', () => {
  const f = aargau();
  f.eltern[0].einkommen.push({ ...structuredClone(f.eltern[0].einkommen[0]), id: 'pneu', text: 'Bonus' });
  const h = erwaegungenHtml(text(f).erwaegungen, '1', true);
  assert.match(h, /<span data-quelle="posten\/pneu"[^>]*>Bonus Fr\./);
});

test('Fundstellen: übernommen, ohne Doppel, gespeichert; ungültige aus Dateien verworfen', () => {
  const f = leeresFormular();
  const phase = f.phasen[0].id;
  const stelle = { pdf: 'abc', datei: 'dossier.pdf', seite: 3, phase, x: 0.1, y: 0.2, w: 0.1, h: 0.02 };
  const auf = (fundstellen) => uebernimm(f, { person: 'e1', ziel: ZIELE.wohnen, betrag: '1500', phase, beleg: 'KB 2', fundstellen });
  auf([stelle]);
  auf([stelle]);
  const id = auf([{ ...stelle, seite: 4 }]);
  const posten = (g) => g.eltern[0].bedarf.find((x) => x.id === id);
  assert.deepEqual(posten(f).fundstellen.map((x) => x.seite), [4, 3]);
  const roh = JSON.parse(JSON.stringify(f));
  posten(roh).fundstellen.push(null, { seite: '1' }, { ...stelle, x: 'calc(1px)' });
  assert.deepEqual(posten(ergaenze(roh)).fundstellen.map((x) => x.seite), [4, 3]);
  for (const x of roh.eltern[0].bedarf) delete x.fundstellen;
  assert.deepEqual(posten(ergaenze(roh)).fundstellen, []);
  assert.ok(musterfall().eltern[0].bedarf.every((x) => Array.isArray(x.fundstellen)));
});

test('Dossiers eines Falls: aus Liste und Fundstellen, Entfernen, Export und Import', () => {
  const f = leeresFormular();
  f.dossiers.push({ id: 'a1', datei: 'kb.pdf' });
  f.eltern[0].bedarf[0].fundstellen = [{ pdf: 'b2', datei: 'bb.pdf', seite: 1, phase: '', x: 0, y: 0, w: 0, h: 0 }];
  assert.deepEqual(dossiersVon(f), [{ id: 'a1', datei: 'kb.pdf' }, { id: 'b2', datei: 'bb.pdf' }]);
  const { formular, pdfs } = leseImport(exportInhalt(f, [{ id: 'a1', datei: 'kb.pdf', daten: 'JVBERg==' }]));
  assert.deepEqual(dossiersVon(formular), dossiersVon(f));
  assert.deepEqual(pdfs.map((p) => p.daten), ['JVBERg==']);
  assert.deepEqual([...vonBase64(pdfs[0].daten)], [37, 80, 68, 70]);
  assert.deepEqual(leseImport(exportInhalt(f)).pdfs, []);
  entferneDossier(f, 'b2');
  assert.deepEqual(dossiersVon(f).map((d) => d.id), ['a1']);
  assert.deepEqual(dossiersVon({ dossiers: [null, { id: 3 }], eltern: [null] }), []);
  assert.deepEqual(ergaenze({ ...f, dossiers: [null, { id: 'x' }, { id: 'a1', datei: 'kb.pdf', mehr: 1 }] }).dossiers, [{ id: 'a1', datei: 'kb.pdf', akte: '', kuerzel: '', von: '' }]);
});

test('Zitat: Akten- und Belegnummer, nachträglich geändert, Handeingaben bleiben', () => {
  assert.equal(zitat({ seite: 3 }), 'Belegdossier S. 3');
  assert.equal(zitat({ nr: 'KB 4', seite: 3 }), 'KB 4');
  assert.equal(zitat({ nr: 'kläg.Bel. 4', seite: 9, blatt: 2 }), 'kläg.Bel. 4 S. 2');
  assert.equal(zitat({ akte: ' act. 12 ', seite: 3 }), 'act. 12 S. 3');
  const f = aargau();
  const phase = f.phasen[0].id;
  f.dossiers = [{ id: 'abc', datei: 'd.pdf', akte: '' }];
  const auf = (person, ziel, seite) => uebernimm(f, {
    person, ziel, betrag: '2500', phase, beleg: 'KB 4',
    fundstellen: [{ pdf: 'abc', datei: 'd.pdf', seite, phase, x: 0, y: 0, w: 0, h: 0, beleg: 3, nr: 'KB 4', zitatSeite: seite, zitat: 'KB 4' }],
  });
  const finde = (id) => [...f.eltern, ...f.kinder].flatMap((p) => [...p.einkommen, ...p.bedarf]).find((x) => x.id === id);
  const a = finde(auf('e1', ZIELE.wohnen, 3));
  const b = finde(auf('e2', ZIELE.wohnen, 4));
  a.beleg = 'Parteibefragung S. 5; KB 4';
  setzeAkte(f, { id: 'abc', datei: 'd.pdf' }, 'act. 12');
  assert.deepEqual([a.beleg, b.beleg], ['Parteibefragung S. 5; KB 4, act. 12 S. 3', 'KB 4, act. 12 S. 4']);
  setzeBelegnummer(f, 'abc', 3, 'BB 7');
  assert.deepEqual([a.beleg, b.beleg], ['Parteibefragung S. 5; BB 7, act. 12 S. 3', 'BB 7, act. 12 S. 4']);
  assert.match(erwaegungenHtml(text(f).erwaegungen), /BB 7, act\. 12 S\. 4/);
  f.dossiers[0].kuerzel = 'BB';
  setzeKuerzel(f, f.dossiers[0], 'bekl.Bel.');
  assert.deepEqual([a.beleg, b.beleg], ['Parteibefragung S. 5; bekl.Bel. 7, act. 12 S. 3', 'bekl.Bel. 7, act. 12 S. 4']);
  b.beleg = 'von Hand';
  setzeAkte(f, { id: 'abc', datei: 'd.pdf' }, '');
  assert.deepEqual([a.beleg, b.beleg], ['Parteibefragung S. 5; bekl.Bel. 7', 'von Hand']);
});
