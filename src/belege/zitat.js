// Wie ein Beleg im Text zitiert wird: «kläg.Bel. 5», bei mehrseitigen Belegen «kläg.Bel. 5 S. 2» (Seite im Beleg),
// mit Aktennummer des PDF «kläg.Bel. 5, act. 12 S. 34» (Seite im PDF).
// Eine Fundstelle merkt sich ihr Zitat, damit eine spätere Änderung es im Feld «Beleg» ersetzen kann.
// Was dort von Hand geändert wurde, bleibt stehen.
export function zitat({ akte = '', nr = '', seite, blatt = 0 }) {
  const [a, n] = [akte.trim(), nr.trim()];
  if (a) return [n, `${a} S. ${seite}`].filter(Boolean).join(', ');
  if (n) return blatt ? `${n} S. ${blatt}` : n;
  return `Belegdossier S. ${seite}`;
}
const dossier = (f, id) => f.dossiers.find((d) => d.id === id);
export const akteVon = (f, id) => dossier(f, id)?.akte ?? '';
export const kuerzelVon = (f, id) => dossier(f, id)?.kuerzel ?? '';
export const belegVon = (s) => s.beleg || s.seite;

const posten = (f) => [...f.eltern, ...f.kinder].flatMap((p) => [...p.einkommen, ...p.bedarf]);
// aendere(fundstelle) passt nr und blatt an; danach werden die Zitate des PDF erneuert
export function zitiereNeu(f, id, aendere = () => {}) {
  for (const x of posten(f)) {
    const ersatz = new Map();
    for (const s of x.fundstellen) {
      if (s.pdf !== id) continue;
      const alt = s.zitat || zitat({ seite: s.seite });
      aendere(s);
      s.zitat = zitat({ akte: akteVon(f, id), nr: s.nr, seite: s.zitatSeite || s.seite, blatt: s.blatt });
      ersatz.set(alt, s.zitat);
    }
    if (ersatz.size) x.beleg = [...new Set(x.beleg.split('; ').map((b) => ersatz.get(b) ?? b))].join('; ');
  }
}
// Fälle von früher kennen das PDF nur aus den Fundstellen
function merke(f, { id, datei }, neu) {
  if (!dossier(f, id)) f.dossiers.push({ id, datei, akte: '', kuerzel: '', von: '' });
  Object.assign(dossier(f, id), neu);
}
export function setzeAkte(f, d, akte) {
  merke(f, d, { akte: akte.trim() });
  zitiereNeu(f, d.id);
}
export const mitKuerzel = (nr, alt, neu) => (alt && nr.startsWith(`${alt} `) ? `${neu}${nr.slice(alt.length)}` : nr);
export function setzeKuerzel(f, d, kuerzel) {
  const alt = kuerzelVon(f, d.id);
  const neu = kuerzel.trim();
  if (!neu) return;
  merke(f, d, { kuerzel: neu });
  zitiereNeu(f, d.id, (s) => { s.nr = mitKuerzel(s.nr ?? '', alt, neu); });
}
// `beleg`: erste Seite des Belegs; seine Nummer gilt für alle Posten, die auf ihm beruhen
export const setzeBelegnummer = (f, id, beleg, nr) => zitiereNeu(f, id, (s) => { if (belegVon(s) === beleg) s.nr = nr; });
export const bekannteNummern = (f, id) => new Map(posten(f).flatMap((x) => x.fundstellen).filter((s) => s.pdf === id && s.nr).map((s) => [belegVon(s), s.nr]));
