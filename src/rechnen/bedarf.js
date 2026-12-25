// Bedarf einer Person aus ihren Positionen; Grundbetrag und Steueranteil.
import { ETAPPEN, GRUNDBETRAG, RUNDUNG, gueltig } from '../einstellungen.js';
import { rund, summe } from './geld.js';
import { folgemonatNachGeburtstag } from './phasen.js';

// Position: { betrag, stufe: 'be' | 'fam', etappe?, bei? }
//   stufe  be = betreibungsrechtliches, fam = familienrechtliches Existenzminimum
//   etappe nur bei «fam»: Reihenfolge der Aufstockung, Standard «uebrige»
//   bei    nur bei Kindern: Elternteil, bei dem die Kosten anfallen
const rang = (p) => (p.stufe === 'be' ? 0 : ETAPPEN.indexOf(p.etappe ?? 'uebrige') + 1);

export const VOLL = ETAPPEN.length;

// Bedarf bis und mit Etappe `k`, die nächste Etappe zum Anteil `teil` (0–1).
export function bedarfBis(person, k, teil = 0, filter = () => true) {
  return summe(person.bedarf.filter(filter), (p) => {
    const r = rang(p);
    if (r <= k) return p.betrag;
    return r === k + 1 ? Math.floor(p.betrag * teil) : 0;
  });
}

export function pruefePositionen(person, eltern) {
  for (const p of person.bedarf) {
    if (!['be', 'fam'].includes(p.stufe)) throw new Error(`${person.id}: Stufe fehlt bei «${p.text ?? p.betrag}»`);
    if (rang(p) < 0 || (p.stufe === 'fam' && rang(p) === 0)) throw new Error(`${person.id}: unbekannte Etappe ${p.etappe}`);
    if (!Number.isInteger(p.betrag) || p.betrag < 0) throw new Error(`${person.id}: Betrag in ganzen Rappen erwartet`);
    if (p.bei && !eltern.includes(p.bei)) throw new Error(`${person.id}: unbekannter Elternteil ${p.bei}`);
  }
}

// art: alleinstehend | alleinerziehend | paar
export const grundbetragErwachsen = (art, datum) => gueltig(GRUNDBETRAG, datum)[art];

export function grundbetragKind(geboren, datum) {
  const g = gueltig(GRUNDBETRAG, datum);
  return datum >= folgemonatNachGeburtstag(geboren, 10) ? g.kindUeber10 : g.kindBis10;
}

// Steueranteil des Kindes (BGE 147 III 457 E. 4.2.3.5): Einkünfte des Kindes, die der
// Empfängerelternteil versteuert (Barunterhalt, Zulagen, Renten, Vermögensertrag; ohne Erwerb des
// Kindes und ohne Betreuungsunterhalt), im Verhältnis zu dessen gesamten steuerbaren Einkünften.
export function steueranteilKind({ einkuenfteKind, einkuenfteTotal, steuer }) {
  if (einkuenfteTotal <= 0) return 0;
  if (einkuenfteKind > einkuenfteTotal) throw new Error('Einkünfte des Kindes übersteigen das Total');
  return rund((steuer * einkuenfteKind) / einkuenfteTotal, RUNDUNG.zwischenbetrag);
}
