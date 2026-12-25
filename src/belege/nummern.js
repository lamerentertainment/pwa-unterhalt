// Belegnummern nach Luzerner Zitierweise («kläg.Bel. 5», «bekl.Bel. 2») und ihre Erkennung am Stempel oben auf der Seite.
import { kasten } from './zeilen.js';

// Für Gesuchsteller ist keine publizierte Luzerner Abkürzung belegt; der Vorschlag lässt sich ändern
export const KUERZEL = { klaeger: 'kläg.Bel.', beklagter: 'bekl.Bel.', gesuchsteller: 'gesuchst.Bel.', gesuchsgegner: 'gesuchsg.Bel.', elternteil: 'Bel.' };
export const AMTLICH = 'amtl.Bel.';
export const kuerzelFuer = (f, id) => KUERZEL[f.eltern.find((e) => e.id === id)?.bezeichnung] ?? KUERZEL.elternteil;
// Nur eine Zahl eingetippt: Kürzel ergänzen
export const nummerText = (eingabe, kuerzel) => (/^\d{1,3}[a-z]?$/.test(eingabe.trim()) ? `${kuerzel || KUERZEL.elternteil} ${eingabe.trim()}` : eingabe.trim());

// Zellen einer Zeile (durch breite Lücken getrennt) mit ihrer Lage
export function zellen(zeile) {
  return [...zeile.text.matchAll(/\S+(?: \S+)*/g)].map((m) => ({ von: m.index, bis: m.index + m[0].length, text: m[0], ...kasten(zeile, m.index, m.index + m[0].length) }));
}

const BEL = 'be[il1]+[a-z.]*';
const MIT_PARTEI = new RegExp(`(?<![\\w.@])(?:(KB|BB)|(k[l1I][äa]e?g|bek[l1I]|gesuchst|gesuchsg|amt[l1I])[a-zäöü]*[.\\s-]*${BEL})[\\s.:-]*(?:nr\\.? ?)?(\\d{1,3}[a-z]?)(?![\\w@]|[.,']\\w)`, 'i');
const OHNE_PARTEI = /(?<![\w.@])(?:GB|[Aa]ct|[Bb]eilage|BEILAGE|[Bb]eleg|BELEG|[Bb]eil|[Bb]el)[ .:-]*(?:[Nn]r\.? ?)?(\d{1,3}[a-z]?)(?![\w@]|[.,']\w)/;
function partei(kurz, lang) {
  if (kurz) return /^k/i.test(kurz) ? KUERZEL.klaeger : KUERZEL.beklagter;
  const s = lang.toLowerCase();
  return s.startsWith('be') ? KUERZEL.beklagter : s.startsWith('k') ? KUERZEL.klaeger : s.startsWith('a') ? AMTLICH : s === 'gesuchsg' ? KUERZEL.gesuchsgegner : KUERZEL.gesuchsteller;
}
const oben = (s, z) => (s.hoehe ? z.y < s.hoehe * 0.16 : false);

// Beschrifteter Stempel → { kuerzel ('' = ohne Partei), zahl } oder null. `kopf`: gesondert erkannter Seitenkopf
export function stempelVon(s) {
  const zeilen = [...(s.kopf ?? []), ...s.zeilen.filter((z, i) => i < 4 || i >= s.zeilen.length - 2 || oben(s, z))].map((z) => z.text);
  for (const t of zeilen) {
    const m = MIT_PARTEI.exec(t);
    if (m) return { kuerzel: partei(m[1], m[2]), zahl: m[3].toLowerCase() };
  }
  for (const t of zeilen) {
    const m = OHNE_PARTEI.exec(t);
    if (m) return { kuerzel: '', zahl: m[1] };
  }
  return null;
}
// Blosse Zahl in einer oberen Ecke
function eckzahl(s) {
  if (!s.hoehe) return null;
  for (const z of [...(s.kopf ?? []), ...s.zeilen]) {
    if (z.y > s.hoehe * 0.12) continue;
    for (const c of zellen(z)) {
      const m = /^(?:nr\.? ?)?(\d{1,3})\.?$/i.exec(c.text);
      if (m && Number(m[1]) && (c.x + c.w < s.breite * 0.25 || c.x > s.breite * 0.75)) return Number(m[1]);
    }
  }
  return null;
}
// Blosse Zahlen könnten auch Seitenzahlen sein: Es gilt nur die längste aufsteigende Reihe, ab zwei Belegen
function reihe(seiten) {
  const l = seiten.map((s) => ({ nr: s.nr, zahl: eckzahl(s) })).filter((x) => x.zahl);
  const beste = [];
  l.forEach((x, i) => {
    const vor = beste.filter((r, j) => j < i && r.at(-1).zahl < x.zahl).sort((a, b) => b.length - a.length)[0] ?? [];
    beste.push([...vor, x]);
  });
  const r = beste.sort((a, b) => b.length - a.length)[0] ?? [];
  return r.length > 1 ? r : [];
}

// Seite → { kuerzel, zahl, unsicher }
export function stempelJeSeite(seiten) {
  const beschriftet = new Map(seiten.map((s) => [s.nr, stempelVon(s)]).filter(([, x]) => x));
  if (beschriftet.size) return beschriftet;
  return new Map(reihe(seiten).map((x) => [x.nr, { kuerzel: '', zahl: String(x.zahl), unsicher: true }]));
}
// Kürzel, das auf den Stempeln überwiegt
export function parteiAusStempeln(seiten) {
  const n = {};
  for (const { kuerzel } of stempelJeSeite(seiten).values()) if (kuerzel) n[kuerzel] = (n[kuerzel] ?? 0) + 1;
  return Object.keys(n).sort((a, b) => n[b] - n[a])[0] ?? '';
}

// Seite innerhalb des Belegs; 0, wenn er nur eine hat. Aufeinanderfolgende Einträge mit derselben Nummer gehören zusammen.
export function blattVon(belege, b, seite) {
  let i = belege.indexOf(b);
  let j = i;
  if (b.nr) {
    while (i > 0 && belege[i - 1].nr === b.nr) i -= 1;
    while (j + 1 < belege.length && belege[j + 1].nr === b.nr) j += 1;
  }
  const alle = belege.slice(i, j + 1).flatMap((x) => x.seiten);
  return alle.length > 1 ? alle.indexOf(seite) + 1 : 0;
}
