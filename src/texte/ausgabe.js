// Block = String (Absatz) oder { tabelle: { titel?, spalten, zeilen: [{ text, werte, art? }] } }.
// werte: Rappen, String oder null; art: 'titel' | 'summe'.
import { text } from '../rechnen/geld.js';

const zelle = (w) => (w == null ? '–' : typeof w === 'number' ? text(w) : w);

export function blockText(b) {
  if (typeof b === 'string') return b;
  const { titel, spalten, zeilen } = b.tabelle;
  return [
    ...(titel ? [titel] : []),
    ['in Fr.', ...spalten].join('\t'),
    ...zeilen.map((z) => [z.text, ...(z.art === 'titel' ? [] : z.werte.map(zelle))].join('\t')),
  ].join('\n');
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// HTML zum Einfügen in Word; Tabellen mit eigenen Rahmen, ohne Klassen
export function blockHtml(b) {
  if (typeof b === 'string') return `<p>${esc(b)}</p>`;
  const { titel, spalten, zeilen } = b.tabelle;
  const rand = 'border:1px solid #999;padding:2pt 4pt;';
  const kopf = `<tr>${['in Fr.', ...spalten].map((s, i) => `<th style="${rand}text-align:${i ? 'right' : 'left'}">${esc(s)}</th>`).join('')}</tr>`;
  const reihen = zeilen.map((z) => {
    if (z.art === 'titel') return `<tr><td colspan="${spalten.length + 1}" style="${rand}"><i>${esc(z.text)}</i></td></tr>`;
    const f = (s) => (z.art === 'summe' ? `<b>${esc(s)}</b>` : esc(s));
    return `<tr><td style="${rand}">${f(z.text)}</td>${z.werte.map((w) => `<td style="${rand}text-align:right">${f(zelle(w))}</td>`).join('')}</tr>`;
  });
  return `${titel ? `<p><b>${esc(titel)}</b></p>` : ''}<table style="border-collapse:collapse">${kopf}${reihen.join('')}</table>`;
}

// abschnitte: [{ titel, bloecke, unter?: [{ titel, bloecke }] }]; nr = Nummer der Erwägung
export function erwaegungenText(abschnitte, nr = '1') {
  return abschnitte.flatMap((a, i) => [
    `${nr}.${i + 1}. ${a.titel}`, ...a.bloecke.map(blockText),
    ...(a.unter ?? []).flatMap((u, j) => [`${nr}.${i + 1}.${j + 1}. ${u.titel}`, ...u.bloecke.map(blockText)]),
  ]).join('\n\n');
}

export function erwaegungenHtml(abschnitte, nr = '1') {
  return abschnitte.flatMap((a, i) => [
    `<p><b>${nr}.${i + 1}. ${esc(a.titel)}</b></p>`, ...a.bloecke.map(blockHtml),
    ...(a.unter ?? []).flatMap((u, j) => [`<p><b>${nr}.${i + 1}.${j + 1}. ${esc(u.titel)}</b></p>`, ...u.bloecke.map(blockHtml)]),
  ]).join('\n');
}

export const dispositivText = (ziffern, erste = 1) => ziffern.map((z, i) => `${erste + i}.\n${z.map(blockText).join('\n\n')}`).join('\n\n');
export const dispositivHtml = (ziffern, erste = 1) => ziffern.map((z, i) => `<p>${erste + i}.</p>\n${z.map(blockHtml).join('\n')}`).join('\n');
