// Klick im Text oder Ergebnis → zugehörige Eingabe samt Beleg.
//
// Schlüssel einer Quelle, vergeben in texte/unterhaltstext.js, im Formular als data-ziel:
//   posten/<id>                     ein Einkommens- oder Bedarfsposten
//   <person>/einkommen|bedarf|manko|wuerdigungEinkommen|wuerdigungBedarf
//   fall/parteien|phasen|<kind>     ermessen/anpassungen|dispositiv|<Würdigung>     steuern/schaetzung
import { reactive } from 'vue';
import { namenVon } from './formular.js';

export const sprung = reactive({ titel: '', ziele: [], aktiv: '', phase: null, nr: 0 });
export const vergiss = () => Object.assign(sprung, { titel: '', ziele: [], aktiv: '', phase: null });

const BEREICH = { einkommen: 'Einkommen', bedarf: 'Bedarf', manko: 'Manko', wuerdigungEinkommen: 'Würdigung Einkommen', wuerdigungBedarf: 'Würdigung Bedarf' };
const FALL = { parteien: 'Parteien', phasen: 'Phasen' };
const ERMESSEN = { anpassungen: 'Abweichungen', dispositiv: 'Dispositiv', obhut: 'Würdigung Obhut', ueberschuss: 'Überschussverteilung', beteiligung: 'Beteiligung', ehegatte: 'Würdigung Ehegattenunterhalt' };

// Schlüssel → [{ key, teil, text }]; was es im Formular nicht (mehr) gibt, fällt weg
export function zieleVon(f, keys) {
  const namen = namenVon(f);
  const personen = [...f.eltern, ...f.kinder];
  const ziele = keys.flatMap((key) => {
    const [a, b] = key.split('/');
    if (a === 'fall') return FALL[b] ? [{ key, teil: 'fall', text: FALL[b] }] : namen[b] ? [{ key, teil: 'fall', text: `${namen[b]}: Angaben und Obhut` }] : [];
    if (a === 'ermessen') return ERMESSEN[b] ? [{ key, teil: 'ermessen', text: ERMESSEN[b] }] : [];
    if (a !== 'posten') return namen[a] && BEREICH[b] ? [{ key, teil: a, text: `${namen[a]}: ${BEREICH[b]}` }] : [];
    for (const p of personen) {
      const x = [...p.einkommen, ...p.bedarf].find((y) => y.id === b);
      if (!x) continue;
      const geschaetzt = x.stufe === 'steuern' && f.eltern.some((e) => e.steuer.gemeinde);
      return [{ key, teil: p.id, text: `${namen[p.id]}: ${x.text}` }, ...(geschaetzt ? [{ key: 'steuern/schaetzung', teil: 'steuern', text: 'Steuerschätzung' }] : [])];
    }
    return [];
  });
  return ziele.filter((z, i) => ziele.findIndex((y) => y.key === z.key) === i);
}

// Angeklicktes Element der Vorschau → { keys, phase, titel }
export function lesKlick(el) {
  const q = el?.closest?.('[data-quelle]');
  if (!q) return null;
  const phase = el.closest('[data-phase]')?.dataset.phase ?? q.dataset.phase;
  const kurz = (q.tagName === 'TR' ? q.cells[0].textContent : q.tagName === 'TABLE' ? el.closest('tr')?.cells[0].textContent ?? '' : q.textContent).replace(/\s+/g, ' ').trim();
  return { keys: q.dataset.quelle.split(' '), phase: phase == null ? null : Number(phase), titel: kurz.length > 70 ? `${kurz.slice(0, 68).trimEnd()} …` : kurz };
}

const alleZiele = (wurzel, key) => [...wurzel.querySelectorAll('[data-ziel]')].find((x) => x.dataset.ziel === key);

// Eingabe in den Blick holen, kurz hervorheben und das Feld der Phase aktivieren
export function zeige(wurzel, key, phase) {
  const el = wurzel && alleZiele(wurzel, key);
  if (!el) return false;
  el.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  el.classList.remove('blitz');
  void el.offsetWidth;
  el.classList.add('blitz');
  const feld = key.startsWith('posten/') ? el.querySelector(`[data-phase="${phase ?? 0}"] input`) : el.matches('label') ? el.querySelector('textarea') : null;
  feld?.focus({ preventScroll: true });
  return true;
}
