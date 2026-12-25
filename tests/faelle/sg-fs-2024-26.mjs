// KGer SG FS.2024.26-EZE2 vom 4.5.2026, E. III.8: ein Kind, zuerst alternierende Obhut 40/60, dann bei der Mutter.
// Übernommen sind die Zwischentotale des Entscheids. Dessen Einzelposten gehen nicht überall auf den Franken auf.
import { fr } from '../../src/rechnen/geld.js';

const zwei = (be, fam, bei) => [
  { betrag: fr(be), stufe: 'be', ...(bei && { bei }) },
  { betrag: fr(fam), stufe: 'fam', ...(bei && { bei }) },
];
const eltern = (v, m) => [
  { id: 'Vater', einkommen: fr(v[0]), bedarf: zwei(v[1], v[2]) },
  { id: 'Mutter', einkommen: fr(m[0]), bedarf: zwei(m[1], m[2]) },
];
const fall = (el, kind, anpassungen = []) => ({ zivilstand: 'verheiratet', ehegattenunterhalt: false, eltern: el, kinder: [{ id: 'C', ...kind }], anpassungen });
const alternierend = { obhut: 'alternierend', betreuung: { Vater: 40, Mutter: 60 } };

export default [
  {
    name: 'Phase 2 (alternierend)', ueberschuss: 1776, quoteVater: 0.68, beitrag: 310,
    eingabe: fall(eltern([6098, 3015, 1560], [5547, 3043, 1230]), { ...alternierend, einkommen: fr(289), bedarf: [...zwei(485, 0, 'Vater'), ...zwei(757, 70, 'Mutter')] }),
    // Der Entscheid weist 1776 aus; aus seinen Zwischentotalen ergeben sich 1774
    ueberschussAusTotalen: 1774,
  },
  {
    name: 'Phase 3 (alternierend)', ueberschuss: 129, quoteVater: 0.89, beitrag: 565,
    eingabe: fall(eltern([5622, 3129, 1430], [4140, 2950, 958]), { ...alternierend, einkommen: fr(245), bedarf: [...zwei(485, 0, 'Vater'), ...zwei(903, 23, 'Mutter')] }),
  },
  {
    name: 'Phase 4 (alleinige Obhut)', ueberschuss: 1021, quoteVater: 1, beitrag: 1085,
    eingabe: fall(eltern([5622, 3304, 810], [4000, 2926, 680]), { obhut: 'Mutter', einkommen: fr(245), bedarf: zwei(1066, 60) }),
  },
  {
    name: 'Phase 5 (Beteiligung der Mutter nach Ermessen)', ueberschuss: 2944, ueberschussAusTotalen: 2943, quoteVater: 1, beitrag: 1300, gerechnet: 1540,
    eingabe: fall(eltern([6438, 3304, 910], [5547, 2926, 952]), { obhut: 'Mutter', einkommen: fr(245), bedarf: zwei(1067, 128) }, [
      { art: 'barunterhalt', kind: 'C', betrag: fr(1300), grund: 'Beteiligung der leistungsfähigen Mutter, E. III.8f' },
    ]),
  },
];
