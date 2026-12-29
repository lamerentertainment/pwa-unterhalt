// Ein Fall mit allen Phasen: Grundlage für Rechnung, Text und später die Oberfläche (JSON-tauglich).
//
// fall = {
//   verfahren: 'eheschutz' | 'vorsorglich' | 'scheidung' | 'kindesunterhalt',
//   zivilstand, ehegattenunterhalt,                       // siehe rechnen/unterhalt.js
//   eltern: [{ id, bezeichnung, geschlecht }],            // Bezeichnungen: texte/sprache.js
//   kinder: [{ id, name, geschlecht, geboren? }],
//   phasen: [{ ab, gruende: [], eltern: { [id]: … }, kinder: { [id]: … }, anpassungen: [] }],
//   bis?,                                                 // Ende der letzten Phase
//   vermoegen: { [id]: Rappen }, teuerung: { stand, punkte } | false | undefined,
//   geleistet: { von, an, betrag, zeitraum }?,
//   wuerdigung: { obhut, einkommen: { [id] }, bedarf: { [id] }, ueberschuss, beteiligung, ehegatte }  // Freitext
// }
// Phase, je Elternteil: { einkommen: [Posten], bedarf: [Position], sparquote?, mankoBetreuungsbedingt?, mankoGrund? }
// Phase, je Kind:       { einkommen: [Posten], bedarf: [Position], obhut, betreuung?, volljaehrig? }
// Posten:   { id?, text, betrag, beleg?, hypothetisch?, wuerdigung?, bezug? }
//           bezug (nur Kind): Elternteil, dem die Leistung ausgerichtet wird, etwa die Familienzulagen
// Position: { id?, text, betrag, stufe, etappe?, bei?, herleitung?, beleg?, status?, wuerdigung? }
//           status: 'belegt' | 'anerkannt' | 'bestritten' | 'pauschale' | 'nicht_belegt'
import { berechnePhase } from './rechnen/unterhalt.js';
import { summe } from './rechnen/geld.js';

export function phasenEingabe(fall, phase) {
  const person = (id, p) => ({ ...p, id, einkommen: summe(p.einkommen, (x) => x.betrag) });
  return {
    zivilstand: fall.zivilstand,
    ehegattenunterhalt: fall.ehegattenunterhalt,
    eltern: fall.eltern.map(({ id }) => person(id, phase.eltern[id])),
    kinder: fall.kinder.filter(({ id }) => phase.kinder[id]).map(({ id }) => ({
      ...person(id, phase.kinder[id]),
      bezug: Object.fromEntries(fall.eltern.map((e) => [e.id, summe(phase.kinder[id].einkommen.filter((x) => x.bezug === e.id), (x) => x.betrag)])),
    })),
    anpassungen: phase.anpassungen ?? [],
  };
}

const vortag = (datum) => {
  const d = new Date(`${datum}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

export function berechneFall(fall) {
  if (!fall.phasen.length) throw new Error('Mindestens eine Phase erwartet');
  return fall.phasen.map((phase, i) => {
    const naechste = fall.phasen[i + 1];
    if (naechste && naechste.ab <= phase.ab) throw new Error('Phasen müssen zeitlich geordnet sein');
    const eingabe = phasenEingabe(fall, phase);
    return { nr: i + 1, ab: phase.ab, bis: naechste ? vortag(naechste.ab) : fall.bis ?? null, phase, eingabe, ergebnis: berechnePhase(eingabe) };
  });
}
