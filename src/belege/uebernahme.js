// Bestätigte Vorschläge ins Formular schreiben
import { neuePosition, neuerPosten, wertAm } from '../ui/formular.js';

export const personenVon = (f) => [
  ...f.eltern.map((e) => ({ id: e.id, name: e.belegname, rolle: 'eltern' })),
  ...f.kinder.map((k) => ({ id: k.id, name: k.belegname || k.name, rolle: 'kind' })),
];
const person = (f, id) => [...f.eltern, ...f.kinder].find((p) => p.id === id);

export function zielPosten(f, id, ziel) {
  const liste = person(f, id)?.[ziel.feld] ?? [];
  return liste.find((x) => (ziel.art ? x.art === ziel.art : x.text.trim() === ziel.text)) ?? null;
}
// Bisheriger Wert des Postens in der Phase, '' wenn leer
export function bisher(f, id, ziel, phase) {
  const x = zielPosten(f, id, ziel);
  const i = f.phasen.findIndex((p) => p.id === phase);
  return x && i >= 0 ? wertAm(x.betraege, f.phasen, i) : '';
}

// Posten, in den ein Vorschlag schon übernommen wurde: seine Fundstelle liegt auf derselben Stelle des PDF.
// fund: { seite, x, y, w, h } als Anteil der Seite
export function schonUebernommen(f, { person: id, ziel }, pdf, fund) {
  const trifft = (s) => s.pdf === pdf && s.seite === fund.seite && s.w > 0
    && s.x < fund.x + fund.w && fund.x < s.x + s.w && s.y < fund.y + fund.h && fund.y < s.y + s.h;
  for (const p of [...f.eltern, ...f.kinder]) {
    if (id && p.id !== id) continue;
    for (const x of p[ziel.feld]) {
      const s = x.fundstellen.find(trifft);
      if (s) return { person: p.id, posten: x.id, text: x.text, phase: s.phase, betrag: x.betraege[s.phase] ?? '' };
    }
  }
  return null;
}

// weise: 'ersetzen' | 'zusaetzlich'
export function uebernimm(f, { person: id, ziel, betrag, phase, beleg, weise = 'ersetzen', text = '', fundstellen = [] }) {
  const p = person(f, id);
  if (!p) throw new Error('Person auswählen.');
  let x = weise === 'ersetzen' ? zielPosten(f, id, ziel) : null;
  if (!x) {
    p[ziel.feld].push(ziel.feld === 'einkommen' ? neuerPosten(ziel.text) : neuePosition(ziel.text, ziel.stufe ?? 'be', weise === 'ersetzen' ? ziel.art ?? '' : ''));
    x = p[ziel.feld].at(-1);
    if (text) x.text = text;
  }
  x.betraege[phase] = betrag;
  if (beleg && !x.beleg.split('; ').includes(beleg)) x.beleg = [x.beleg, beleg].filter(Boolean).join('; ');
  // Neuste zuerst; dieselbe Stelle nur einmal
  const gleich = (a, b) => ['pdf', 'seite', 'phase', 'x', 'y'].every((k) => a[k] === b[k]);
  x.fundstellen = [...fundstellen, ...(x.fundstellen ?? []).filter((a) => !fundstellen.some((b) => gleich(a, b)))];
  if ('status' in x && !x.status) x.status = 'belegt';
  return x.id;
}
