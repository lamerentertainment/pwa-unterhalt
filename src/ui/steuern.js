// Steuerschätzung zwischen Formular und Rechenkern
import { summe } from '../rechnen/geld.js';
import { einheitenVon, schaetzeSteuern, setzeEin } from '../steuern/schaetzung.js';
import { partei } from '../texte/sprache.js';
import { betrag, neuePosition, wertAm } from './formular.js';

const KENNUNG = 'Schätzung mit den Steuertarifen';

// «3,52» → 3.52
export function einheitenLesen(s) {
  const n = Number(String(s).trim().replace(',', '.'));
  if (!(n >= 1 && n <= 6)) throw new Error('Einheiten zwischen 1 und 6 eingeben, zum Beispiel 3,52.');
  return n;
}

// Ergebnis: null (kein Elternteil gewählt) | { fehler } | { schaetzung, einheiten: je Phase { [id]: { einheiten, jahr } } }
export function schaetze(f, fall) {
  if (!f.eltern.some((e) => e.steuer.gemeinde)) return null;
  try {
    const einheiten = f.phasen.map((p) => Object.fromEntries(f.eltern.filter((e) => e.steuer.gemeinde).map((e) => {
      const jahr = Number(p.ab.slice(0, 4));
      const x = e.steuer.gemeinde === 'hand' ? { einheiten: einheitenLesen(e.steuer.einheiten), jahr } : einheitenVon(e.steuer, jahr);
      if (!x) throw new Error(`Gemeinde «${e.steuer.gemeinde}» nicht gefunden.`);
      return [e.id, x];
    })));
    const angaben = einheiten.map((je, i) => Object.fromEntries(f.eltern.filter((e) => je[e.id]).map((e) => [e.id, {
      einheiten: je[e.id].einheiten, familientarif: e.steuer.familientarif,
      einkuenfte: (betrag(wertAm(e.steuer.einkuenfte, f.phasen, i)) ?? 0) / 100, abzuege: (betrag(wertAm(e.steuer.abzuege, f.phasen, i)) ?? 0) / 100,
    }])));
    return { schaetzung: schaetzeSteuern(fall, angaben), einheiten };
  } catch (e) {
    return { fehler: e.message };
  }
}

const personIn = (phase, id) => phase.eltern[id] ?? phase.kinder[id];
const steuern = (phase, id) => personIn(phase, id)?.bedarf.filter((x) => x.etappe === 'steuern') ?? [];
const total = (phase, id) => summe(steuern(phase, id), (x) => x.betrag);
const alle = (f) => [...f.eltern, ...f.kinder];

// Weichen die Steuern im Bedarf von der Schätzung ab?
export function weichtAb(f, fall, { schaetzung }) {
  const neu = setzeEin(fall, schaetzung);
  return fall.phasen.some((phase, i) => alle(f).some((p) => total(phase, p.id) !== total(neu.phasen[i], p.id)));
}
export const istUebernommen = (f) => f.eltern.some((e) => e.steuer.gemeinde && e.bedarf.some((x) => x.stufe === 'steuern' && x.herleitung.startsWith(KENNUNG)));

const liste = (l) => [...new Set(l)].join(' und ');
const zahl = (x) => String(x).replace('.', ',');

// Schätzung in den Bedarf schreiben. Ersetzt alle Posten der Stufe «Steuern» der betroffenen Personen.
export function uebernimmSteuern(f, fall, { schaetzung, einheiten }) {
  const neu = setzeEin(fall, schaetzung);
  for (const p of alle(f)) {
    const elternteil = f.eltern.includes(p);
    if (elternteil && !p.steuer.gemeinde) continue;
    // Bei alternierender Obhut fällt der Steueranteil beim Empfänger des Beitrags an: ein Posten je Elternteil
    const orte = [...new Set(neu.phasen.flatMap((ph) => steuern(ph, p.id).map((x) => x.bei ?? '')))];
    const vorher = p.bedarf.filter((x) => x.stufe === 'steuern');
    if (!orte.length && !vorher.length) continue;
    if (!orte.length) orte.push('');
    const frei = [...vorher];
    const posten = new Map(orte.map((bei) => {
      const k = frei.findIndex((x) => x.bei === bei);
      let x = frei.splice(k < 0 ? 0 : k, 1)[0];
      if (!x) {
        x = neuePosition(elternteil ? 'Steuern' : 'Steueranteil', 'steuern');
        p.bedarf.push(x);
        x = p.bedarf.at(-1);
      }
      x.bei = bei;
      return [bei, x];
    }));
    p.bedarf = p.bedarf.filter((x) => !frei.includes(x));
    for (const [bei, x] of posten) {
      f.phasen.forEach((ph, i) => {
        x.betraege[ph.id] = String(summe(steuern(neu.phasen[i], p.id).filter((y) => (y.bei ?? '') === bei), (y) => y.betrag) / 100);
      });
      x.beleg = '';
      x.fundstellen = [];
      x.status = '';
      if (elternteil) {
        const e = einheiten.map((je) => zahl(je[p.id].einheiten));
        x.herleitung = `${KENNUNG} ${liste(schaetzung.map((s) => s.tarifjahr))}, ${p.steuer.gemeinde === 'hand' ? '' : `Gemeinde ${p.steuer.gemeinde}, `}${liste(e)} Einheiten`;
      } else {
        const wer = [...new Set(schaetzung.map((s) => s.kinder[p.id]?.bei).filter(Boolean))].map((id) => partei(f.eltern.find((y) => y.id === id)).gen);
        x.herleitung = wer.length ? `Anteil an den geschätzten Steuern ${wer.join(' und ')}` : '';
      }
    }
  }
}
