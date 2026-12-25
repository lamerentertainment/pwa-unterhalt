// Block = String (Absatz), { text, quelle?, phase?, stellen? } oder { tabelle: { titel?, spalten, zeilen: [{ text, werte, art? }] } }.
// werte: Rappen, String oder null; art: 'titel' | 'summe'.
// quelle: Schlüssel der Eingaben, auf denen Absatz, Tabelle oder Zeile beruht (src/ui/sprung.js); stellen: Teile des
// Absatzes mit eigener Quelle. Sie erscheinen nur in der Vorschau (quellen = true), nie in der Kopie für Word.
import { text } from '../rechnen/geld.js';

const zelle = (w) => (w == null ? '–' : typeof w === 'number' ? text(w) : w);

export function blockText(b) {
  if (typeof b === 'string') return b;
  if (b.text != null) return b.text;
  const { titel, spalten, zeilen } = b.tabelle;
  return [
    ...(titel ? [titel] : []),
    ['in Fr.', ...spalten].join('\t'),
    ...zeilen.map((z) => [z.text, ...(z.art === 'titel' ? [] : z.werte.map(zelle))].join('\t')),
  ].join('\n');
}

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// HTML zum Einfügen in Word; Tabellen mit eigenen Rahmen, ohne Klassen
export function blockHtml(b, quellen = false) {
  if (typeof b === 'string') return `<p>${esc(b)}</p>`;
  const daten = (x) => (quellen && x.quelle?.length ? ` data-quelle="${esc(x.quelle.join(' '))}"${x.phase == null ? '' : ` data-phase="${x.phase}"`} tabindex="0"` : '');
  if (b.text != null) {
    let html = '';
    let ab = 0;
    for (const s of quellen ? b.stellen ?? [] : []) {
      const i = b.text.indexOf(s.text, ab);
      if (i < 0) continue;
      html += `${esc(b.text.slice(ab, i))}<span${daten(s)}>${esc(s.text)}</span>`;
      ab = i + s.text.length;
    }
    return `<p${daten(b)}>${html}${esc(b.text.slice(ab))}</p>`;
  }
  const { titel, spalten, zeilen } = b.tabelle;
  const rand = 'border:1px solid #999;padding:2pt 4pt;';
  const kopf = `<tr>${['in Fr.', ...spalten].map((s, i) => `<th style="${rand}text-align:${i ? 'right' : 'left'}">${esc(s)}</th>`).join('')}</tr>`;
  const reihen = zeilen.map((z) => {
    if (z.art === 'titel') return `<tr><td colspan="${spalten.length + 1}" style="${rand}"><i>${esc(z.text)}</i></td></tr>`;
    const f = (s) => (z.art === 'summe' ? `<b>${esc(s)}</b>` : esc(s));
    return `<tr${daten(z)}><td style="${rand}">${f(z.text)}</td>${z.werte.map((w, i) => `<td${quellen ? ` data-phase="${i}"` : ''} style="${rand}text-align:right">${f(zelle(w))}</td>`).join('')}</tr>`;
  });
  return `${titel ? `<p><b>${esc(titel)}</b></p>` : ''}<table${daten(b)} style="border-collapse:collapse">${kopf}${reihen.join('')}</table>`;
}

// abschnitte: [{ titel, bloecke, unter?: [{ titel, bloecke }] }]; nr = Nummer der Erwägung
export function erwaegungenText(abschnitte, nr = '1') {
  return abschnitte.flatMap((a, i) => [
    `${nr}.${i + 1}. ${a.titel}`, ...a.bloecke.map(blockText),
    ...(a.unter ?? []).flatMap((u, j) => [`${nr}.${i + 1}.${j + 1}. ${u.titel}`, ...u.bloecke.map(blockText)]),
  ]).join('\n\n');
}

export function erwaegungenHtml(abschnitte, nr = '1', quellen = false) {
  const html = (b) => blockHtml(b, quellen);
  return abschnitte.flatMap((a, i) => [
    `<p><b>${nr}.${i + 1}. ${esc(a.titel)}</b></p>`, ...a.bloecke.map(html),
    ...(a.unter ?? []).flatMap((u, j) => [`<p><b>${nr}.${i + 1}.${j + 1}. ${esc(u.titel)}</b></p>`, ...u.bloecke.map(html)]),
  ]).join('\n');
}

export const dispositivText = (ziffern, erste = 1) => ziffern.map((z, i) => `${erste + i}.\n${z.map(blockText).join('\n\n')}`).join('\n\n');
export const dispositivHtml = (ziffern, erste = 1, quellen = false) => ziffern.map((z, i) => `<p>${erste + i}.</p>\n${z.map((b) => blockHtml(b, quellen)).join('\n')}`).join('\n');
