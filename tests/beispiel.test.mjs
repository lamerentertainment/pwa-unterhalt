import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getDocument, Util } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { beispiel, musterfall } from '../src/ui/beispiel.js';
import { MUSTERDOSSIER } from '../src/ui/musterbelege.js';
import { SEITEN } from '../scripts/musterseiten.mjs';
import { ergaenze } from '../src/ui/faelle.js';
import { schaetze, weichtAb } from '../src/ui/steuern.js';
import { betrag, wertAm, zuFall } from '../src/ui/formular.js';
import { pruefsumme } from '../src/belege/speicher.js';
import { zuZeilen } from '../src/belege/zeilen.js';
import { bildeBelege, schlageVor } from '../src/belege/regeln.js';
import { personenVon, schonUebernommen } from '../src/belege/uebernahme.js';
import { berechneFall } from '../src/fall.js';
import { erstelleUnterhaltstext } from '../src/texte/unterhaltstext.js';

const datei = readFileSync(new URL('../public/beispiel/musterdossier.pdf', import.meta.url));
const posten = (f) => [...f.eltern, ...f.kinder].flatMap((p) => [...p.einkommen, ...p.bedarf].map((x) => ({ p, x })));

// Digitale Seiten wie in belege/einlesen.js; die Scans brauchen die Texterkennung im Browser
const pdf = await getDocument({ data: new Uint8Array(datei), verbosity: 0 }).promise;
const seiten = [];
for (let nr = 1; nr <= pdf.numPages; nr += 1) {
  const page = await pdf.getPage(nr);
  const v = page.getViewport({ scale: 1 });
  const stuecke = (await page.getTextContent()).items.map((i) => {
    const t = Util.transform(v.transform, i.transform);
    const h = Math.hypot(t[2], t[3]) || i.height;
    return { text: i.str, x: t[4], y: t[5] - h * 0.8, w: i.width, h };
  });
  seiten.push({ nr, breite: v.width, hoehe: v.height, zeilen: zuZeilen(stuecke) });
}

test('Musterdossier, Seiteninhalt und Fundstellen stammen aus demselben Lauf', async () => {
  assert.equal(await pruefsumme(datei), MUSTERDOSSIER.id);
  assert.equal(pdf.numPages, SEITEN.length);
  const imInhalt = SEITEN.flatMap((s, i) => [...s.inhalt.matchAll(/\{(\w+)\|([^}]+)\}/g)].map((m) => [m[1], i + 1, s.nr, betrag(m[2])]));
  assert.deepEqual(Object.entries(MUSTERDOSSIER.stellen).map(([k, s]) => [k, s.seite, s.nr, betrag(s.betrag)]), imInhalt);
  SEITEN.forEach((s, i) => assert.equal(seiten[i].zeilen.length === 0, s.scan, `Seite ${i + 1}`));
});

test('Beispiel ist vollständig, die Steuern entsprechen der Schätzung', () => {
  const f = beispiel();
  const { fall, fehler } = zuFall(f);
  assert.deepEqual(fehler, []);
  assert.ok(!weichtAb(f, fall, schaetze(f, fall)));
  assert.deepEqual(erstelleUnterhaltstext(fall).offen.filter((x) => /Würdigung|Begründung|Grund/.test(x)), []);
  assert.deepEqual(ergaenze(JSON.parse(JSON.stringify(f))), f);
  // Alle Unterhaltsarten kommen vor, und beide Abweichungen wirken
  const p = berechneFall(fall).map((x) => x.ergebnis);
  assert.ok(p.every((x) => x.stufe === 'familienrechtlich' && x.ehegatte.betrag > 0 && x.kinder.every((k) => k.barunterhalt > 0 && k.betreuungsunterhalt > 0)));
  assert.ok(p[0].kinder.every((k) => k.ueberschussanteil < k.rechnerischerUeberschussanteil));
  assert.ok(p[2].ehegatte.betrag < p[2].ehegatte.gerechnet);
  // Betreuungsbedingt ist während der Krankheit nur das Manko, das mit dem Lohn auch bestünde
  const [ohne, mit] = [3, 2].map((i) => p[i].eltern.e2);
  assert.ok(mit.bedarf - mit.einkommen > ohne.bedarf - ohne.einkommen);
});

test('Leerer Musterfall: gleiche Parteien, Kinder und Phasen, keine Beträge', () => {
  const [leer, voll] = [musterfall(), beispiel()];
  const kern = (f) => [f.phasen.map((p) => [p.ab, p.grund]), personenVon(f), f.eltern.map((e) => e.bezeichnung), f.kinder.map((k) => k.geboren)];
  assert.deepEqual(kern(leer), kern(voll));
  assert.ok(posten(leer).every(({ x }) => !Object.keys(x.betraege).length && !x.fundstellen.length) && !leer.dossiers.length);
});

// Wo das Beispiel vom Vorschlag aus dem Beleg abweicht, und weshalb
const ABWEICHEND = {
  'e2 Ersatzeinkommen': 'Jahresdurchschnitt statt September', 'k2 Fremdbetreuung': 'ohne Verpflegung', 'e2 Nettolohn inkl. Anteil 13. Monatslohn': 'ohne Familienzulagen',
};
test('Die App liest aus den digitalen Belegen die Beträge des Beispiels', () => {
  const f = beispiel();
  const belege = bildeBelege(seiten, 'kläg.Bel.');
  const gelesen = new Set();
  const uebrig = [];
  for (const b of belege) for (const v of schlageVor(b, seiten, personenVon(f), 'e1')) {
    const s = seiten[v.funde[0].seite - 1];
    const { x, y, w, h } = v.funde[0];
    const da = schonUebernommen(f, v, MUSTERDOSSIER.id, { seite: s.nr, x: x / s.breite, y: y / s.hoehe, w: w / s.breite, h: h / s.hoehe });
    if (!da) { uebrig.push([b.nr, v.ziel.text]); continue; }
    gelesen.add(da.posten);
    assert.equal(da.person, v.person);
    if (!ABWEICHEND[`${da.person} ${da.text}`]) assert.equal(betrag(da.betrag), betrag(v.betrag), `${b.nr} ${da.text}`);
    assert.equal(posten(f).find((q) => q.x.id === da.posten).x.beleg.split('; ')[0], b.nr);
  }
  assert.deepEqual(uebrig, [['kläg.Bel. 7', 'Steuern']]);
  // Jeder Posten mit Fundstelle auf einer digitalen Seite wird gefunden; ausser dem Liegenschaftsertrag, für den es keine Regel gibt
  const digital = posten(f).filter(({ x }) => x.fundstellen.length && !SEITEN[x.fundstellen[0].seite - 1].scan && !gelesen.has(x.id));
  assert.deepEqual(digital.map(({ x }) => x.text), ['Nettoertrag der Liegenschaft']);
});

test('Beträge aus gescannten Belegen', () => {
  const f = beispiel();
  const von = (id, text) => { const { x } = posten(f).find((q) => q.p.id === id && q.x.text === text); return betrag(wertAm(x.betraege, f.phasen, 0)); };
  const s = (k) => betrag(MUSTERDOSSIER.stellen[k].betrag);
  const { stellen } = MUSTERDOSSIER;
  assert.equal(von('e1', 'Nettolohn inkl. Anteil 13. Monatslohn'), s('lohnM') / 12);
  assert.equal(von('e2', 'Nettolohn inkl. Anteil 13. Monatslohn'), (s('lohnS') - 12 * (s('zulageL') + s('zulageN'))) / 12);
  assert.equal(von('e1', 'Wohnkosten'), s('mieteM'));
  assert.equal(von('e2', 'Wohnkosten'), s('mieteS'));
  assert.equal(von('k2', 'Fremdbetreuung'), s('kita') - 9600);
  assert.ok(Object.values(stellen).every((x) => posten(f).some((q) => q.x.fundstellen.some((y) => y.seite === x.seite && y.y === x.y))));
});
