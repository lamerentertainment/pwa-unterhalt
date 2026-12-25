// Beträge sind ganze Rappen. Eingabe in Franken mit fr(), Rundung nur mit rund().

export const fr = (franken) => Math.round(franken * 100);

// Kaufmännisch auf ein Vielfaches von `schritt` Rappen (Hälfte aufwärts).
export const rund = (rappen, schritt = 1) => Math.round(rappen / schritt) * schritt;

export const summe = (liste, f = (x) => x) => liste.reduce((s, x) => s + f(x), 0);

export function text(rappen) {
  const b = Math.abs(rappen);
  const franken = String(Math.floor(b / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, "'");
  return `${rappen < 0 ? '-' : ''}${franken}.${String(b % 100).padStart(2, '0')}`;
}
