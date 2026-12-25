// Fälle für die Textprüfung. «sg» nach KGer SG FS.2024.26-EZE2 (Zwischentotale), die übrigen konstruiert.
import { fr } from '../../src/rechnen/geld.js';

const be = (x, bei) => ({ text: 'Betreibungsrechtliche Positionen', betrag: fr(x), stufe: 'be', ...(bei && { bei }) });
const fam = (x, bei, etappe = 'uebrige') => ({ text: 'Familienrechtliche Positionen', betrag: fr(x), stufe: 'fam', etappe, ...(bei && { bei }) });
const ein = (x, text = 'Lohn') => (x ? [{ text, betrag: fr(x) }] : []);
const paar = [{ id: 'V', bezeichnung: 'elternteil', geschlecht: 'm' }, { id: 'M', bezeichnung: 'elternteil', geschlecht: 'w' }];
const c = { id: 'C', name: 'C.', geschlecht: 'm' };

const sgPhase = (ab, v, m, kind, anpassungen) => ({
  ab, gruende: ['geänderte Verhältnisse'], anpassungen,
  eltern: { V: { einkommen: ein(v[0]), bedarf: [be(v[1]), fam(v[2])] }, M: { einkommen: ein(m[0]), bedarf: [be(m[1]), fam(m[2])] } },
  kinder: { C: kind },
});
const alt = { obhut: 'alternierend', betreuung: { V: 40, M: 60 } };
export const sg = {
  verfahren: 'eheschutz', zivilstand: 'verheiratet', ehegattenunterhalt: false, eltern: paar, kinder: [c], teuerung: false,
  vermoegen: { V: 0, M: 0, C: 0 },
  phasen: [
    sgPhase('2024-09-01', [6098, 3015, 1560], [5547, 3043, 1230], { ...alt, einkommen: ein(289, 'Kinderzulage'), bedarf: [be(485, 'V'), be(757, 'M'), fam(70, 'M')] }),
    sgPhase('2025-06-01', [5622, 3129, 1430], [4140, 2950, 958], { ...alt, einkommen: ein(245, 'Kinderzulage'), bedarf: [be(485, 'V'), be(903, 'M'), fam(23, 'M')] }),
    sgPhase('2026-06-01', [5622, 3304, 810], [4000, 2926, 680], { obhut: 'M', einkommen: ein(245, 'Kinderzulage'), bedarf: [be(1066), fam(60)] }),
    sgPhase('2026-09-01', [6438, 3304, 910], [5547, 2926, 952], { obhut: 'M', einkommen: ein(245, 'Kinderzulage'), bedarf: [be(1067), fam(128)] }, [
      { art: 'barunterhalt', kind: 'C', betrag: fr(1300), grund: 'Die Mutter ist leistungsfähig und beteiligt sich am Barunterhalt' },
    ]),
  ],
};

const einfach = (verfahren, zivilstand, ehe, v, m, kinder, mehr = {}) => ({
  verfahren, zivilstand, ehegattenunterhalt: ehe, eltern: paar, kinder: kinder.map((k) => ({ id: k.id, name: k.id, geschlecht: 'w' })),
  phasen: [{ ab: '2026-01-01', eltern: { V: v, M: m }, kinder: Object.fromEntries(kinder.map(({ id, ...k }) => [id, k])) }], ...mehr,
});

export const mangel = einfach('kindesunterhalt', 'unverheiratet', false,
  { einkommen: ein(4500), bedarf: [be(3000), fam(400)] },
  { einkommen: [{ text: 'Teilzeitpensum', betrag: fr(1000), hypothetisch: true }], bedarf: [be(2500), fam(300)], mankoBetreuungsbedingt: true, mankoGrund: 'Sie betreut K. im Vorschulalter.' },
  [{ id: 'K.', einkommen: [], bedarf: [be(900)], obhut: 'M' }], { bis: '2027-07-31' });

export const unverheiratet = einfach('kindesunterhalt', 'unverheiratet', false,
  { einkommen: ein(8000), bedarf: [be(3500), fam(700)] },
  { einkommen: ein(2000), bedarf: [be(2500), fam(300)], mankoBetreuungsbedingt: fr(500), mankoGrund: 'Sie könnte ihr Pensum teilweise erhöhen.' },
  [{ id: 'K.', einkommen: ein(230, 'Kinderzulage'), bedarf: [be(1000), be(100, 'V'), fam(80)], obhut: 'M' }]);

export const scheidung = einfach('scheidung', 'geschieden', true,
  { einkommen: ein(9000), bedarf: [be(3500), fam(900)], sparquote: fr(300) },
  { einkommen: ein(3500), bedarf: [be(3000), fam(600)], mankoGrund: 'Die Kinder sind selbständig.' },
  [{ id: 'K.', einkommen: ein(230, 'Ausbildungszulage'), bedarf: [be(1100), fam(100)], obhut: 'M' }, { id: 'L.', einkommen: ein(900, 'Lehrlingslohn'), bedarf: [be(1500), fam(100)], volljaehrig: true }]);
