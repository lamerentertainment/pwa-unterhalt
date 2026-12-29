import { test } from 'node:test';
import assert from 'node:assert/strict';
import { erstelleUnterhaltstext } from '../src/texte/unterhaltstext.js';
import { dispositivHtml, dispositivText, erwaegungenHtml, erwaegungenText } from '../src/texte/ausgabe.js';
import { F, partei } from '../src/texte/sprache.js';
import { fr, rund } from '../src/rechnen/geld.js';
import { fall as ag } from './faelle/ag-zsu-2025-372.mjs';
import { fall as ag208 } from './faelle/ag-zsu-2025-208.mjs';
import * as k from './faelle/konstellationen.mjs';

const alles = (f) => {
  const t = erstelleUnterhaltstext(f);
  return { ...t, e: erwaegungenText(t.erwaegungen, '5'), d: dispositivText(t.dispositiv) };
};
const enthaelt = (s, teile) => teile.forEach((x) => assert.ok(s.includes(x), `fehlt: ${x}`));
const ohne = (s, teile) => teile.forEach((x) => assert.ok(!s.includes(x), `unerwartet: ${x}`));

test('OGer AG ZSU.2025.372: Dispositiv mit den Beträgen des Entscheids', () => {
  const { d, e } = alles(ag);
  enthaelt(d, [
    'Der Kläger hat der Beklagten an den Unterhalt von C. und D.',
    "C.:\n\nFr. 1'010.-- vom 1. März 2025 bis 31. Dezember 2025\n\nFr. 1'210.-- vom 1. Januar 2026 bis 31. Mai 2026\n\nFr. 1'305.-- ab 1. Juni 2026",
    "D.:\n\nFr. 845.--", "Fr. 1'360.-- ab 1. Juni 2026",
    'an deren persönlichen Unterhalt', "Fr. 3'700.--", "Fr. 3'735.--", "Fr. 3'210.-- ab 1. Juni 2026", "Fr. 74'881.50",
  ]);
  enthaelt(e, ["Total\t5'723.65\t5'623.65\t4'843.65", "Überschuss\t2'101.00\t2'151.00\t2'741.95", 'Betreuungsunterhalt ist nicht geschuldet']);
  ohne(e, ['BGE 149 III 441', 'BGE 152 III 81', 'Mankofall']);
});

test('KGer SG FS.2024.26-EZE2: Matrix, Wechsel der Obhut, Ermessen', () => {
  const { d, e } = alles(k.sg);
  enthaelt(d, ["Fr. 310.--", "Fr. 565.--", "Fr. 1'085.--", "Fr. 1'300.-- ab 1. September 2026", 'nicht an die Teuerung angepasst']);
  enthaelt(e, ['der Vater 68 % und die Mutter 32 %', 'in den Phasen 1 und 2 unter der alternierenden Obhut', 'nach Ermessen auf']);
});

test('Familienzulagen bei alternierender Obhut: Bezüger behält sie, ohne Angabe erscheint ein Hinweis', () => {
  const { d, e, warnungen } = alles(ag208);
  enthaelt(d, ["Fr. 1'370.--", 'Familienzulagen, die dem Beklagten ausgerichtet werden, verbleiben ihm; sie sind in den Beiträgen berücksichtigt.']);
  ohne(d, ['Hinzu kommen']);
  enthaelt(e, ['zuzüglich vom Beklagten bezogene Einkünfte des Kindes\t319.00', 'verbleiben ihm in allen Phasen aufgrund der alternierenden Obhut']);
  assert.ok(!warnungen.some((h) => h.art === 'bezug_offen'));
  // Nur für ein Kind und eine Phase nicht angegeben
  const f = structuredClone(ag208);
  delete f.phasen[0].kinder.C.einkommen[0].bezug;
  const t = alles(f);
  assert.equal(t.warnungen.filter((h) => h.art === 'bezug_offen').length, 1);
  enthaelt(t.d, ['Hinzu kommen für C. vom 1. Dezember 2023 bis 31. Dezember 2024 allfällige Familienzulagen', 'verbleiben für C. vom 1. Januar 2025']);
});

test('Mangelfall: Fehlbetrag auf der Stufe des betreibungsrechtlichen Existenzminimums', () => {
  const { d, e } = alles(k.mangel);
  enthaelt(d, ["(Barunterhalt Fr. 900.--, Betreuungsunterhalt Fr. 600.--)", 'Zur Deckung des gebührenden Unterhalts fehlen monatlich:\n\nK.: Fr. 900.--']);
  enthaelt(e, ['Fehlbetrag\t-900.00', 'Die Mittel reichen nicht aus', 'Mankofall', '[Würdigung hypothetisches Einkommen der Mutter']);
  ohne(d, ['ist der gebührende Unterhalt der Kinder gedeckt']);
});

test('Unverheiratet mit alleiniger Obhut: Rechnung nur mit dem Pflichtigen', () => {
  const { e, d } = alles(k.unverheiratet);
  enthaelt(e, ['BGE 149 III 441 E. 2.7', "Überschuss\t2'350.00"]);
  ohne(e, ['Ehelicher Unterhalt', 'BGE 147 III 301']);
  enthaelt(d, ["Fr. 2'135.--"]);
});

test('Scheidung mit volljährigem Kind', () => {
  const { e, d, offen } = alles(k.scheidung);
  enthaelt(e, ['Art. 125 Abs. 1 ZGB', 'Art. 277 Abs. 2 ZGB', 'Nachehelicher Unterhalt']);
  enthaelt(d, ['Der Vater hat L. an den Unterhalt', "Fr. 1'110.--"]);
  assert.ok(offen.some((o) => o.startsWith('Würdigung nachehelicher Unterhalt')));
});

test('Bestrittene Posten ohne Würdigung bleiben als Platzhalter sichtbar', () => {
  const f = structuredClone(ag);
  for (const p of f.phasen) delete p.eltern.Vater.bedarf[1].wuerdigung;
  const { offen, e } = alles(f);
  assert.ok(offen.includes('Würdigung Wohnkosten des Klägers: bestritten'));
  enthaelt(e, ['[Würdigung Wohnkosten des Klägers: bestritten]']);
});

test('Ermessenskürzung, die der andere Elternteil nicht auffangen kann, gilt nicht als gedeckt', () => {
  const f = structuredClone(k.unverheiratet);
  f.phasen[0].anpassungen = [{ art: 'barunterhalt', kind: 'K.', betrag: fr(400), grund: 'Beispiel' }];
  const { d, warnungen } = alles(f);
  assert.ok(warnungen.some((h) => h.art === 'anpassung_ungedeckt'));
  enthaelt(d, ['[Fehlbetrag zur Deckung']);
  ohne(d, ['ist der gebührende Unterhalt der Kinder gedeckt']);
});

test('HTML maskiert Eingaben', () => {
  const f = structuredClone(k.mangel);
  f.kinder[0].name = '<img src=x>';
  const t = erstelleUnterhaltstext(f);
  const h = erwaegungenHtml(t.erwaegungen) + dispositivHtml(t.dispositiv);
  assert.ok(!h.includes('<img') && h.includes('&lt;img'));
});

test('Formen der Parteien', () => {
  assert.equal(partei({ bezeichnung: 'beklagter', geschlecht: 'm' }).dat, 'dem Beklagten');
  assert.equal(partei({ bezeichnung: 'gesuchsteller', geschlecht: 'w' }).gen, 'der Gesuchstellerin');
  assert.equal(partei({ bezeichnung: 'elternteil', geschlecht: 'm' }).von, 'vom Vater');
});

test('Zufallsfälle: Text vollständig, Tabelle stimmt mit der Rechnung überein', () => {
  let s = 11;
  const z = (max) => { s = (s * 48271) % 2147483647; return s % max; };
  const pos = (text, x, stufe, mehr) => ({ text, betrag: fr(x), stufe, ...mehr });
  const stufen = new Set();
  for (let i = 0; i < 3000; i += 1) {
    const ehe = z(2) === 0;
    const alt = z(2) === 0;
    const n = 1 + z(3);
    const el = (id) => ({
      einkommen: z(4) ? [{ text: 'Lohn', betrag: fr(z(12000)) }] : [],
      bedarf: [pos('Grundbetrag', 1200, 'be'), pos('Wohnkosten', 700 + z(1500), 'be'), pos('Steuern', z(900), 'fam', { etappe: 'steuern' }), pos('Pauschale', 150, 'fam', { etappe: 'pauschale' }), ...(z(2) ? [pos('Vorsorge', z(700), 'fam', { etappe: 'vorsorge' })] : [])],
      mankoBetreuungsbedingt: alt || id === 'M' ? [true, false, fr(500)][z(3)] : false,
      sparquote: z(3) ? 0 : fr(z(400)),
    });
    const kind = (j) => ({
      einkommen: [{ text: 'Zulage', betrag: fr(z(300)), ...(z(3) && { bezug: z(2) ? 'V' : 'M' }) }],
      bedarf: [pos('Grundbetrag', 400, 'be', { bei: 'M' }), pos('Krankenkasse', z(200), 'be', { bei: z(2) ? 'V' : 'M' }), pos('Steueranteil', z(90), 'fam', { etappe: 'steuern', bei: 'M' })],
      ...(j === 2 ? { volljaehrig: true } : alt ? { obhut: 'alternierend', betreuung: { V: 40, M: 60 } } : { obhut: 'M' }),
    });
    const f = {
      verfahren: ehe ? ['eheschutz', 'scheidung', 'vorsorglich'][z(3)] : 'kindesunterhalt', zivilstand: ehe ? 'verheiratet' : 'unverheiratet', ehegattenunterhalt: ehe,
      eltern: [{ id: 'V', bezeichnung: 'elternteil', geschlecht: 'm' }, { id: 'M', bezeichnung: 'elternteil', geschlecht: 'w' }],
      kinder: Array.from({ length: n }, (_, j) => ({ id: `K${j}`, name: `K${j}`, geschlecht: 'w' })),
      phasen: ['2026-01-01', '2027-01-01'].slice(0, 1 + z(2)).map((ab) => ({ ab, eltern: { V: el('V'), M: el('M') }, kinder: Object.fromEntries(Array.from({ length: n }, (_, j) => [`K${j}`, kind(j)])) })),
    };
    const t = alles(f);
    const info = JSON.stringify(f);
    assert.doesNotMatch(t.e + t.d, /undefined|NaN|null|\[object|  | \.|\.\./, info);
    const tab = t.erwaegungen.find((a) => a.titel === 'Überschuss').bloecke.find((b) => b.tabelle).tabelle.zeilen.at(-1);
    t.phasen.forEach((p, j) => {
      const r = p.ergebnis;
      stufen.add(r.stufe);
      if (r.stufe === 'familienrechtlich') assert.equal(Math.max(0, tab.werte[j]), r.ueberschuss, info);
      if (r.stufe === 'mangel') assert.ok(tab.werte[j] < 0, info);
      for (const b of r.beitraege) if ((b.bar ?? b.ehegatte) > 0) assert.ok(t.d.includes(F(b.bar ?? b.ehegatte)), `${JSON.stringify(b)} ${info}`);
      for (const x of r.kinder) if (x.fehlbetrag + x.fehlbetragBetreuung >= 500) assert.ok(t.d.includes(F(rund(x.fehlbetrag + x.fehlbetragBetreuung, 500))), info);
    });
  }
  assert.equal(stufen.size, 3);
});
