// OGer AG ZSU.2025.372 vom 7.12.2026, E. 5.9–6: Ehepaar, zwei Töchter bei der Mutter, Mutter arbeitsunfähig.
// Bedarf je Person als eine Summe (familienrechtliches Existenzminimum inkl. Steuern).
import { fr } from '../../src/rechnen/geld.js';

const eine = (x, bei) => [{ text: 'Existenzminimum gemäss Entscheid', betrag: fr(x), stufe: 'be', ...(bei && { bei }) }];
const phase = (vater, mutter, [c, cZulage], [d, dZulage], anpassungen) => ({
  zivilstand: 'verheiratet',
  ehegattenunterhalt: true,
  eltern: [
    { id: 'Vater', einkommen: fr(12330), bedarf: eine(vater) },
    { id: 'Mutter', einkommen: 0, bedarf: eine(mutter), mankoBetreuungsbedingt: false },
  ],
  kinder: [
    // Der Entscheid nennt den Bedarf nach Abzug der Zulagen
    { id: 'C', einkommen: fr(cZulage), bedarf: eine(c + cZulage), obhut: 'Mutter' },
    { id: 'D', einkommen: fr(dZulage), bedarf: eine(d + dZulage), obhut: 'Mutter' },
  ],
  anpassungen,
});

const halb = (kind) => ({ art: 'ueberschussanteil', kind, betrag: fr(175.1), grund: 'Hälftige Kürzung gemäss E. 5.9.3.3' });

export default [
  {
    name: 'Phase 2a', eingabe: phase(5723.65, 2998.7, [837, 257], [669.65, 215], [halb('C'), halb('D')]),
    ueberschuss: 2101, anteile: { Vater: 700.35, Mutter: 700.35 }, rechnerisch: 350.15, beitraege: { C: 1010, D: 845, Mutter: 3700 },
  },
  {
    name: 'Phase 2b', eingabe: phase(5623.65, 3018.35, [853.15, 257], [683.85, 215], []),
    ueberschuss: 2151, anteile: { Vater: 717, Mutter: 717 }, rechnerisch: 358.5, beitraege: { C: 1210, D: 1040, Mutter: 3735 },
  },
  {
    name: 'Phase 3', eingabe: phase(4843.65, 2995.7, [847.85, 268], [900.85, 215], [
      { art: 'ehegattenunterhalt_hoechstens', betrag: fr(3209), grund: 'Dispositionsmaxime, E. 6: 5874 abzüglich Kinderunterhalt 2665' },
    ]),
    ueberschuss: 2741.95, anteile: { Vater: 914, Mutter: 914 }, rechnerisch: 457, beitraege: { C: 1305, D: 1360, Mutter: 3210 },
  },
];
