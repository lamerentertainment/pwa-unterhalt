// OGer AG ZSU.2025.372 vom 7.12.2026, E. 5.2–6: Ehepaar, zwei Töchter bei der Mutter, Mutter arbeitsunfähig.
// Einzelposten nach E. 5.2.1 (Fussnoten 1–11) mit den Korrekturen von E. 5.7 und den Steuern von E. 5.8.
// Die Aufteilung in betreibungs- und familienrechtliche Posten stammt von uns; der Entscheid nimmt sie nicht vor.
import { fr } from '../../src/rechnen/geld.js';
import { berechneFall } from '../../src/fall.js';

const be = (text, x, mehr) => ({ text, betrag: fr(x), stufe: 'be', ...mehr });
const pauschale = (x) => ({ text: 'Kommunikations- und Versicherungspauschale', betrag: fr(x), stufe: 'fam', etappe: 'pauschale', status: 'pauschale' });
const steuern = (x, text = 'Steuern') => ({ text, betrag: fr(x), stufe: 'fam', etappe: 'steuern' });

const phase = ({ ab, gruende, wohnenVater, steuer, grundD, zulageC, anpassungen = [] }) => ({
  ab, gruende, anpassungen,
  eltern: {
    Vater: {
      einkommen: [{ text: 'Lohn', betrag: fr(11300) }, { text: 'Bonus', betrag: fr(500) }, { text: 'Mietzinseinnahmen', betrag: fr(530) }],
      bedarf: [be('Grundbetrag', 1200), be('Wohnkosten', wohnenVater, { status: 'bestritten', wuerdigung: 'Angemessene Wohnkosten gemäss E. 5.7.1.1.' }), be('Krankenkasse', 413), be('Arbeitsweg', 182), be('Auswärtige Verpflegung', 132), pauschale(150), steuern(steuer[0])],
    },
    Mutter: {
      einkommen: [],
      mankoBetreuungsbedingt: false,
      mankoGrund: 'Sie ist arbeitsunfähig.',
      bedarf: [be('Grundbetrag', 1200), be('Wohnkosten', 890, { herleitung: 'Fr. 1\'390.-- abzüglich Wohnkostenanteil der Kinder von Fr. 500.--' }), be('Krankenkasse', 385), be('Gesundheitskosten', 229), pauschale(150), steuern(steuer[1])],
    },
  },
  kinder: {
    C: { obhut: 'Mutter', einkommen: [{ text: 'Familienzulagen', betrag: fr(zulageC) }], bedarf: [be('Grundbetrag', 600), be('Wohnkostenanteil', 250), be('Krankenkasse', 145), pauschale(50), steuern(steuer[2], 'Steueranteil')] },
    D: { obhut: 'Mutter', einkommen: [{ text: 'Familienzulagen', betrag: fr(215) }], bedarf: [be('Grundbetrag', grundD), be('Wohnkostenanteil', 250), be('Krankenkasse', 145), pauschale(50), steuern(steuer[3], 'Steueranteil')] },
  },
});

const halb = (kind) => ({ art: 'ueberschussanteil', kind, betrag: fr(175.1), grund: 'Hälftige Kürzung gemäss E. 5.9.3.3' });

export const fall = {
  verfahren: 'eheschutz',
  zivilstand: 'verheiratet',
  ehegattenunterhalt: true,
  eltern: [{ id: 'Vater', bezeichnung: 'klaeger', geschlecht: 'm' }, { id: 'Mutter', bezeichnung: 'beklagter', geschlecht: 'w' }],
  kinder: [{ id: 'C', name: 'C.', geschlecht: 'w' }, { id: 'D', name: 'D.', geschlecht: 'w' }],
  phasen: [
    phase({ ab: '2025-03-01', gruende: ['höheres Einkommen des Klägers'], wohnenVater: 2780, steuer: [866.65, 144.7, 49, 39.65], grundD: 400, zulageC: 257, anpassungen: [halb('C'), halb('D')] }),
    phase({ ab: '2026-01-01', gruende: ['angepasste Überschussverteilung'], wohnenVater: 2780, steuer: [766.65, 164.35, 65.15, 53.85], grundD: 400, zulageC: 257 }),
    phase({
      ab: '2026-06-01', gruende: ['höherer Grundbetrag von D.', 'angemessene Wohnkosten'], wohnenVater: 2000, steuer: [766.65, 141.7, 70.85, 70.85], grundD: 600, zulageC: 268,
      anpassungen: [{ art: 'ehegattenunterhalt_hoechstens', betrag: fr(3209), grund: 'Dispositionsmaxime, E. 6: Fr. 5\'874.-- abzüglich Kinderunterhalt von Fr. 2\'665.--' }],
    }),
  ],
  geleistet: { von: 'Vater', betrag: fr(74881.5), zeitraum: 'von September 2024 bis 12. Dezember 2025' },
};

const erwartet = [
  { name: 'Phase 2a', ueberschuss: 2101, anteile: { Vater: 700.35, Mutter: 700.35 }, rechnerisch: 350.15, beitraege: { C: 1010, D: 845, Mutter: 3700 } },
  { name: 'Phase 2b', ueberschuss: 2151, anteile: { Vater: 717, Mutter: 717 }, rechnerisch: 358.5, beitraege: { C: 1210, D: 1040, Mutter: 3735 } },
  { name: 'Phase 3', ueberschuss: 2741.95, anteile: { Vater: 914, Mutter: 914 }, rechnerisch: 457, beitraege: { C: 1305, D: 1360, Mutter: 3210 } },
];
export default berechneFall(fall).map((p, i) => ({ ...erwartet[i], eingabe: p.eingabe }));
