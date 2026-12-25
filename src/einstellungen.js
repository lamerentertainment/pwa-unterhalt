// Ansätze und Stichtage. Änderungen nur hier, nie im Rechencode. Beträge in Rappen.

const LU_2009 = 'Weisung der Schuldbetreibungs- und Konkurskommission Luzern vom 13.8.2009, LGVE 2009 I Nr. 42';

export const GRUNDBETRAG = [
  {
    ab: '2009-10-01',
    quelle: LU_2009,
    alleinstehend: 120000,
    alleinerziehend: 135000,
    paar: 170000,
    kindBis10: 40000,
    kindUeber10: 60000,
  },
];

// Aufstockung vom betreibungs- zum familienrechtlichen Existenzminimum: Reihenfolge der Etappen.
// BGE 147 III 265 E. 7.3 nennt zuerst die Steuern, dann die Pauschale; «uebrige» ist unsere Fortsetzung.
export const ETAPPEN = ['steuern', 'pauschale', 'uebrige'];

export const RUNDUNG = {
  zwischenbetrag: 5, // 5 Rappen
  beitrag: 500, // 5 Franken
  matrixAufGanzeProzent: true, // so KGer SG FS.2024.26-EZE2
};

// Der gültige Eintrag einer Liste mit «ab»-Daten für ein Datum (JJJJ-MM-TT).
export function gueltig(liste, datum) {
  let treffer = null;
  for (const eintrag of liste) if (eintrag.ab <= datum) treffer = eintrag;
  if (!treffer) throw new Error(`Kein Eintrag gültig am ${datum}`);
  return treffer;
}
