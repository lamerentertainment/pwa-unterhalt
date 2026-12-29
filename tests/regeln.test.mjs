import { test } from 'node:test';
import assert from 'node:assert/strict';
import { berechnePhase } from '../src/rechnen/unterhalt.js';
import { bedarfBis, grundbetragKind, steueranteilKind, VOLL } from '../src/rechnen/bedarf.js';
import { schlagePhasenVor } from '../src/rechnen/phasen.js';
import { fr } from '../src/rechnen/geld.js';

const be = (x, bei) => ({ betrag: fr(x), stufe: 'be', ...(bei && { bei }) });
const fam = (x, etappe, bei) => ({ betrag: fr(x), stufe: 'fam', etappe, ...(bei && { bei }) });
const fall = (o) => ({ zivilstand: 'unverheiratet', ehegattenunterhalt: false, ...o });
const hat = (e, art) => e.hinweise.some((h) => h.art === art);

test('Unverheiratet, alleinige Obhut: Überschuss nur zwischen Pflichtigem und Kindern (BGE 149 III 441)', () => {
  const e = berechnePhase(fall({
    eltern: [{ id: 'P', einkommen: fr(8000), bedarf: [be(4000)] }, { id: 'O', einkommen: fr(5000), bedarf: [be(3500)] }],
    kinder: [{ id: 'K', einkommen: fr(200), bedarf: [be(1200)], obhut: 'O' }],
  }));
  assert.equal(e.ueberschussbasis, 'pflichtiger');
  assert.equal(e.ueberschuss, fr(3000));
  assert.equal(e.kinder[0].ueberschussanteil, fr(1000));
  assert.equal(e.kinder[0].barunterhalt, fr(2000));
});

test('Unverheiratet, alternierend: Gesamtüberschuss, zwei Kinder je 1/6 (BGE 152 III 81)', () => {
  const kind = (id) => ({ id, einkommen: 0, bedarf: [be(500, 'P'), be(500, 'O')], obhut: 'alternierend', betreuung: { P: 50, O: 50 } });
  const e = berechnePhase(fall({
    eltern: [{ id: 'P', einkommen: fr(8000), bedarf: [be(4000)] }, { id: 'O', einkommen: fr(5000), bedarf: [be(4000)] }],
    kinder: [kind('K1'), kind('K2')],
  }));
  assert.equal(e.ueberschussbasis, 'familie');
  assert.equal(e.ueberschuss, fr(3000));
  assert.equal(e.kinder[0].ueberschussanteil, fr(500));
  // O deckt genau den eigenen Bedarf samt Anteil, P trägt den ganzen Barunterhalt: 1500 − 750 direkt
  assert.equal(e.kinder[0].quote.P, 1);
  assert.equal(e.kinder[0].barunterhalt, fr(750));
});

const betreuend = (o = {}) => fall({
  eltern: [{ id: 'P', einkommen: fr(6000), bedarf: [be(3000)] }, { id: 'O', einkommen: fr(1000), bedarf: [be(2500)], mankoBetreuungsbedingt: true }],
  kinder: [{ id: 'K', einkommen: 0, bedarf: [be(900)], obhut: 'O' }], ...o,
});

test('Betreuungsunterhalt deckt das Manko, ohne Überschussanteil', () => {
  const e = berechnePhase(betreuend());
  assert.equal(e.kinder[0].betreuungsunterhalt, fr(1500));
  assert.equal(e.ueberschuss, fr(600));
  assert.equal(e.kinder[0].barunterhalt, fr(1100));
  assert.equal(e.eltern.P.verbleibt, fr(400));
});

// Zahlen aus der öffentlichen Vorschau der Tabelle 11 auf berechnungsblaetter.ch (Auflage Oktober 2025, dort auf Franken gerundet)
const tabelle11 = (manko = true) => ({
  zivilstand: 'verheiratet', ehegattenunterhalt: true,
  eltern: [
    { id: 'P', einkommen: fr(10833), bedarf: [be(3640), fam(690, 'steuern')] },
    { id: 'O', einkommen: fr(1950), bedarf: [be(3114), fam(446, 'steuern'), fam(602, 'vorsorge')], mankoBetreuungsbedingt: manko },
  ],
  kinder: [
    { id: 'T', einkommen: fr(250), bedarf: [be(1230), fam(160, 'steuern')], obhut: 'O' },
    { id: 'S', einkommen: fr(250), bedarf: [be(1010), fam(138, 'steuern')], obhut: 'O' },
  ],
});

test('Vorsorge und Steuern auf dem Ehegattenunterhalt gehören nicht in den Betreuungsunterhalt', () => {
  const nahe = (ist, soll) => assert.ok(Math.abs(ist - fr(soll)) <= 200, `${ist / 100} statt ${soll}`);
  const e = berechnePhase(tabelle11());
  nahe(e.kinder[0].barunterhalt, 1516);
  nahe(e.kinder[1].barunterhalt, 1274);
  nahe(e.kinder[0].betreuungsunterhalt, 738);
  nahe(e.kinder[1].betreuungsunterhalt, 738);
  nahe(e.ehegatte.betrag, 1487);
  nahe(e.eltern.O.ausgeschieden.steuern, 135);
  assert.equal(e.eltern.O.ausgeschieden.vorsorge, fr(602));
  // Ein Höchstbetrag darüber ändert nichts, einer darunter gilt; das Total bleibt gleich
  assert.equal(berechnePhase(tabelle11(fr(1800))).ehegatte.betrag, e.ehegatte.betrag);
  const tief = berechnePhase(tabelle11(fr(1000)));
  assert.equal(tief.kinder[0].betreuungsunterhalt, fr(500));
  assert.deepEqual(tief.eltern.O.ausgeschieden, { vorsorge: 0, steuern: 0 });
  const total = (x) => x.ehegatte.betrag + x.kinder.reduce((t, k) => t + k.barunterhalt + k.betreuungsunterhalt, 0);
  assert.equal(total(tief), total(e));
});

test('Ohne Ehegattenunterhalt bleibt die Vorsorge ausser Betracht, die Steuern bleiben im Betreuungsunterhalt', () => {
  const e = berechnePhase({ ...tabelle11(), zivilstand: 'unverheiratet', ehegattenunterhalt: false });
  assert.equal(e.kinder[0].betreuungsunterhalt + e.kinder[1].betreuungsunterhalt, fr(1610));
  assert.equal(e.eltern.O.ausgeschieden.steuern, 0);
  assert.ok(hat(e, 'manko_ohne_anspruch'));
});

test('Begrenzter Ehegattenunterhalt: nur die Steuern auf dem begrenzten Betrag werden ausgeschieden', () => {
  const e = berechnePhase({ ...tabelle11(), anpassungen: [{ art: 'ehegattenunterhalt_hoechstens', betrag: 0, grund: 'Kein Anspruch.' }] });
  assert.equal(e.ehegatte.betrag, 0);
  assert.equal(e.kinder[0].betreuungsunterhalt + e.kinder[1].betreuungsunterhalt, fr(1610));
});

test('Matrix: Hinweis, wo sie keine brauchbaren Ergebnisse liefert', () => {
  const f = (betreuungP, einkommenP, einkommenO, mehr = {}) => berechnePhase(fall({
    eltern: [{ id: 'P', einkommen: fr(einkommenP), bedarf: [be(3000)] }, { id: 'O', einkommen: fr(einkommenO), bedarf: [be(3000)] }],
    kinder: [{ id: 'K', einkommen: 0, bedarf: [be(600, 'P'), be(600, 'O')], obhut: 'alternierend', betreuung: { P: betreuungP, O: 100 - betreuungP } }], ...mehr,
  }));
  assert.ok(hat(f(65, 9000, 7500), 'matrix_ungeeignet')); // P betreut mehr und ist leistungsfähiger
  assert.ok(hat(f(30, 9000, 6400), 'matrix_ungeeignet')); // O trüge weniger als 20 %
  assert.ok(!hat(f(50, 9000, 6400), 'matrix_ungeeignet')); // hälftige Betreuung: nur Leistungsfähigkeit
  assert.ok(!hat(f(40, 7000, 6800), 'matrix_ungeeignet'));
  assert.ok(!hat(f(65, 9000, 7500, { anpassungen: [{ art: 'barunterhalt', kind: 'K', betrag: 0, grund: 'Ermessen.' }] }), 'matrix_ungeeignet'));
});

test('Alternierende Obhut: Der Bezüger behält die Familienzulagen, der Ausgleich berücksichtigt sie', () => {
  const f = (bezug, mehr = {}) => berechnePhase(fall({
    eltern: [{ id: 'P', einkommen: fr(8000), bedarf: [be(4000)] }, { id: 'O', einkommen: fr(5000), bedarf: [be(4000)] }],
    kinder: [{ id: 'K', einkommen: fr(300), bedarf: [be(600, 'P'), be(600, 'O')], obhut: 'alternierend', betreuung: { P: 50, O: 50 }, bezug }], ...mehr,
  }));
  const ohne = f();
  const O = f({ O: fr(300) });
  const P = f({ P: fr(300) });
  assert.ok(hat(ohne, 'bezug_offen') && !hat(O, 'bezug_offen') && !hat(P, 'bezug_offen'));
  assert.equal(O.kinder[0].barunterhalt, ohne.kinder[0].barunterhalt);
  assert.equal(P.kinder[0].barunterhalt, O.kinder[0].barunterhalt + fr(300));
  assert.deepEqual(P.eltern.P.verbleibt, O.eltern.P.verbleibt); // wirtschaftlich gleich
  // Angepasster Betrag: Die Zulage deckt einen Teil der Last des Pflichtigen
  const a = f({ P: fr(300) }, { anpassungen: [{ art: 'barunterhalt', kind: 'K', betrag: fr(500), grund: 'Ermessen.' }] }).kinder[0];
  assert.equal(a.traegt.P, fr(500) + a.direkt.P - fr(300));
  assert.equal(a.traegt.P + a.traegt.O, a.anspruch);
  assert.throws(() => f({ P: fr(301) }), /Bezug/);
});

test('Familienzulagen über dem Bedarf des Kindes erhöhen den Ausgleich nicht', () => {
  const e = berechnePhase(fall({
    eltern: [{ id: 'P', einkommen: fr(4000), bedarf: [be(4000)] }, { id: 'O', einkommen: fr(4000), bedarf: [be(4000)] }],
    kinder: [{ id: 'K', einkommen: fr(500), bedarf: [be(100, 'P'), be(100, 'O')], obhut: 'alternierend', betreuung: { P: 50, O: 50 }, bezug: { P: fr(500) } }],
  }));
  assert.equal(e.kinder[0].von, 'P');
  assert.equal(e.kinder[0].barunterhalt, fr(100));
});

test('Alleinige Obhut: Der Bezug ändert den Beitrag nicht', () => {
  const f = betreuend();
  f.kinder[0].einkommen = fr(200);
  const vorher = berechnePhase(structuredClone(f)).beitraege;
  f.kinder[0].bezug = { P: fr(200) };
  assert.deepEqual(berechnePhase(f).beitraege, vorher);
});

test('Mangelfall: Existenzminimum des Pflichtigen bleibt, Barunterhalt geht vor', () => {
  const f = betreuend();
  f.eltern[0].einkommen = fr(4500);
  let e = berechnePhase(f);
  assert.equal(e.stufe, 'mangel');
  assert.equal(e.kinder[0].barunterhalt, fr(900));
  assert.equal(e.kinder[0].betreuungsunterhalt, fr(600));
  assert.equal(e.fehlbetrag.betreuung, fr(900));
  assert.ok(hat(e, 'mankofall'));
  f.eltern[0].einkommen = fr(3500);
  e = berechnePhase(f);
  assert.equal(e.kinder[0].barunterhalt, fr(500));
  assert.equal(e.kinder[0].fehlbetrag, fr(400));
  assert.equal(e.eltern.P.verbleibt, 0);
});

test('Ehegatte kommt im Mangelfall nach Bar- und Betreuungsunterhalt', () => {
  const f = betreuend({ zivilstand: 'verheiratet', ehegattenunterhalt: true });
  f.eltern[0].einkommen = fr(5000);
  f.eltern[1].mankoBetreuungsbedingt = fr(1000);
  const e = berechnePhase(f);
  assert.equal(e.kinder[0].betreuungsunterhalt, fr(1000));
  assert.equal(e.ehegatte.betrag, fr(100));
  assert.equal(e.fehlbetrag.ehegatte, fr(400));
});

test('Aufstockung etappenweise: zuerst Steuern, dann Pauschale, Rest anteilig', () => {
  const e = berechnePhase(fall({
    zivilstand: 'verheiratet', ehegattenunterhalt: true,
    eltern: [
      { id: 'P', einkommen: fr(6400), bedarf: [be(3000), fam(300, 'steuern'), fam(150, 'pauschale')] },
      { id: 'O', einkommen: 0, bedarf: [be(2500), fam(100, 'steuern'), fam(150, 'pauschale')] },
    ],
    kinder: [{ id: 'K', einkommen: 0, bedarf: [be(350)], obhut: 'O' }],
  }));
  assert.equal(e.stufe, 'teilweise');
  assert.equal(e.ueberschuss, 0);
  // 6400 − 5850 − 400 Steuern = 150 von 300 Pauschale: je die Hälfte
  assert.ok(Math.abs(e.eltern.P.gedeckterBedarf - fr(3375)) <= 1);
  assert.ok(Math.abs(e.ehegatte.betrag - fr(2675)) <= 1);
  assert.ok(hat(e, 'enge_verhaeltnisse'));
});

test('Volljährigenunterhalt vor dem Überschuss, ohne Anteil daran', () => {
  const e = berechnePhase(fall({
    zivilstand: 'geschieden',
    eltern: [{ id: 'P', einkommen: fr(7000), bedarf: [be(4000)] }, { id: 'O', einkommen: fr(5000), bedarf: [be(4000)] }],
    kinder: [{ id: 'V', einkommen: fr(400), bedarf: [be(1600)], volljaehrig: true }],
  }));
  assert.deepEqual(e.volljaehrige[0].traegt, { P: fr(900), O: fr(300) });
  assert.equal(e.ueberschuss, fr(2800));
});

test('Sparquote mindert den Überschuss', () => {
  const f = betreuend({ zivilstand: 'verheiratet', ehegattenunterhalt: true });
  f.eltern[0].sparquote = fr(100);
  assert.equal(berechnePhase(f).ueberschuss, fr(500));
});

test('Direkt bezahlte Kinderkosten des Pflichtigen werden angerechnet', () => {
  const f = betreuend();
  f.kinder[0].bedarf = [be(800), be(100, 'P')];
  assert.equal(berechnePhase(f).kinder[0].barunterhalt, fr(1000));
});

test('Ermessen braucht eine Begründung, Eingaben werden geprüft', () => {
  assert.throws(() => berechnePhase(betreuend({ anpassungen: [{ art: 'barunterhalt', kind: 'K', betrag: 1, grund: ' ' }] })), /Begründung/);
  assert.throws(() => berechnePhase(betreuend({ ehegattenunterhalt: true })), /Unverheiratete/);
  const f = betreuend();
  f.kinder[0] = { ...f.kinder[0], obhut: 'alternierend', betreuung: { P: 40, O: 50 } };
  assert.throws(() => berechnePhase(f), /100 %/);
});

test('Zufallsfälle: Mittel gehen auf, niemand zahlt aus dem Existenzminimum', () => {
  let s = 7;
  const z = (max) => { s = (s * 48271) % 2147483647; return s % max; };
  for (let i = 0; i < 5000; i += 1) {
    const verheiratet = z(2) === 0;
    const alt = z(2) === 0;
    const el = (id) => ({ id, einkommen: z(1200000), bedarf: [be(2000 + z(2500)), fam(z(800), 'steuern'), fam(150, 'pauschale'), fam(z(500), 'uebrige'), ...(z(2) ? [fam(z(700), 'vorsorge')] : [])], mankoBetreuungsbedingt: z(2) === 0 });
    const bp = 10 + z(80);
    const kinder = Array.from({ length: 1 + z(3) }, (_, n) => ({
      id: `K${n}`, einkommen: fr(z(350)), bedarf: [be(300 + z(900), 'O'), fam(z(150), 'steuern', 'O'), ...(alt ? [be(z(500), 'P')] : [])],
      ...(alt ? { obhut: 'alternierend', betreuung: { P: bp, O: 100 - bp } } : { obhut: 'O' }),
    }));
    const ein = { zivilstand: verheiratet ? 'verheiratet' : 'unverheiratet', ehegattenunterhalt: verheiratet, eltern: [el('P'), el('O')], kinder };
    if (!alt) ein.eltern[0].mankoBetreuungsbedingt = false;
    for (const k of kinder) { const zuP = z(2) ? k.einkommen : 0; k.bezug = { P: zuP, O: k.einkommen - zuP }; }
    const e = berechnePhase(ein);
    const info = JSON.stringify(ein);
    for (const p of ein.eltern) {
      const x = e.eltern[p.id];
      assert.ok(x.verbleibt >= -20, `${x.verbleibt} ${info}`);
      const zahlt = e.kinder.reduce((t, k) => t + k.traegt[p.id], 0);
      if (zahlt > 0) assert.ok(p.einkommen - zahlt >= bedarfBis(p, 0) - 20, info);
      if (e.stufe === 'familienrechtlich') assert.equal(x.gedeckterBedarf, bedarfBis(p, VOLL));
    }
    for (const k of e.kinder) {
      assert.ok(k.barunterhalt >= 0 && k.betreuungsunterhalt >= 0, info);
      assert.ok(Math.abs(k.traegt.P + k.traegt.O - k.anspruch) <= 20, `${JSON.stringify(k)} ${info}`);
      // Mit bekanntem Bezüger geht der Ausgleich für beide Eltern auf: getragen + bezogen = direkt bezahlt ± Beitrag
      if (alt && Math.abs(k.traegt.P + k.traegt.O - k.anspruch) <= 2) for (const id of ['P', 'O']) {
        const saldo = k.traegt[id] + k.bezogen[id] - k.direkt[id] - (k.von === id ? k.barunterhalt : -k.barunterhalt);
        assert.ok(Math.abs(saldo) <= 20, `${saldo} ${JSON.stringify(k)} ${info}`);
      }
    }
  }
});

test('Grundbetrag Kind wechselt im Folgemonat des 10. Geburtstags', () => {
  assert.equal(grundbetragKind('2016-03-15', '2026-03-31'), fr(400));
  assert.equal(grundbetragKind('2016-03-15', '2026-04-01'), fr(600));
});

test('Steueranteil des Kindes (BGE 147 III 457)', () => {
  assert.equal(steueranteilKind({ einkuenfteKind: fr(1200), einkuenfteTotal: fr(6000), steuer: fr(300) }), fr(60));
});

test('Phasenvorschlag: Alter, Schulstufen des jüngsten Kindes, eigene Ereignisse', () => {
  const p = schlagePhasenVor({
    von: '2026-01-01',
    kinder: [{ name: 'A', geboren: '2016-12-20' }, { name: 'B', geboren: '2020-05-01', einschulung: '2026-08-17' }],
    ereignisse: [{ ab: '2027-01-01', grund: 'Umzug' }],
  });
  assert.deepEqual(p.slice(0, 3).map((x) => x.ab), ['2026-01-01', '2026-09-01', '2027-01-01']);
  assert.equal(p[2].gruende.length, 2);
  assert.ok(p.some((x) => x.ab === '2036-06-01' && /100 %/.test(x.gruende.join())));
});
