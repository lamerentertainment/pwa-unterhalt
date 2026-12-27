// Erzeugt public/beispiel/musterdossier.pdf aus musterseiten.mjs (einige Seiten als schiefe Scans) und dazu
// src/ui/musterbelege.js mit Prüfsumme, Beträgen und Fundstellen für den Beispielfall.
// Nur bei Änderungen nötig. Aufruf: node scripts/musterdossier.mjs <Pfad zu playwright-core>/index.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { pruefsumme } from '../src/belege/speicher.js';
import { SEITEN } from './musterseiten.mjs';

const { chromium } = await import(pathToFileURL(process.argv[2]).href);
const CSS = `*{box-sizing:border-box}body{margin:0;font:11pt/1.5 Arial}section{width:210mm;height:296mm;padding:22mm;position:relative;page-break-after:always;overflow:hidden}section:last-child{page-break-after:auto}
.nr{position:absolute;right:20mm;top:12mm;border:1px solid;padding:1mm 3mm}.kopf{font-size:15pt;font-weight:bold;margin:8mm 0}table{width:100%;border-collapse:collapse;margin:5mm 0}td{border-bottom:1px solid #aaa;padding:1.5mm 0}.r{text-align:right}.fuss{position:absolute;bottom:12mm;color:#666;font-size:8pt}`;
const html = (s) => `<section><div class="nr">${s.nr}</div><p class="kopf">${s.kopf}</p>${s.inhalt.replace(/\{(\w+)\|([^}]+)\}/g, '<span data-key="$1">$2</span>')}<p class="fuss">Muster, frei erfunden</p></section>`;

const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const p = await b.newPage({ viewport: { width: 794, height: 1119 }, deviceScaleFactor: 1.6 });
const teile = [];
const stellen = {};
for (const [i, s] of SEITEN.entries()) {
  const drehung = i % 2 ? -0.7 : 0.9;
  await p.setContent(`<style>${CSS} html{background:#fff}${s.scan ? ` section{transform:rotate(${drehung}deg);filter:contrast(.75) blur(.35px)}` : ''}</style>${html(s)}`);
  // Lage als Anteil der A4-Seite, wie in belege/zustand.js
  const lagen = await p.$$eval('[data-key]', (l) => l.map((e) => {
    const r = e.getBoundingClientRect();
    const [B, H] = [(210 / 25.4) * 96, (297 / 25.4) * 96];
    return { key: e.dataset.key, text: e.textContent, lage: [r.x / B, r.y / H, r.width / B, r.height / H].map((x) => Math.round(x * 1e4) / 1e4) };
  }));
  for (const { key, text, lage: [x, y, w, h] } of lagen) {
    if (stellen[key]) throw new Error(`${key} kommt doppelt vor`);
    stellen[key] = { nr: s.nr, seite: i + 1, betrag: text.replace(/'/g, '').replace(/\.00$/, ''), x, y, w, h };
  }
  teile.push(s.scan ? `<section style="padding:0"><img style="width:100%" src="data:image/jpeg;base64,${(await p.screenshot({ type: 'jpeg', quality: 60 })).toString('base64')}"></section>` : html(s));
}
const pdf = join(import.meta.dirname, '../public/beispiel/musterdossier.pdf');
await p.setContent(`<style>@page{size:A4;margin:0}${CSS}</style>${teile.join('')}`);
await p.pdf({ path: pdf, preferCSSPageSize: true });
await b.close();

const id = await pruefsumme(readFileSync(pdf));
writeFileSync(join(import.meta.dirname, '../src/ui/musterbelege.js'), `// Erzeugt von scripts/musterdossier.mjs, nicht von Hand ändern
export const MUSTERDOSSIER = {
  id: '${id}',
  datei: 'Musterdossier',
  stellen: {
${Object.entries(stellen).map(([k, s]) => `    ${k}: ${JSON.stringify(s).replace(/"(\w+)":/g, '$1: ').replace(/,(?=\w+: )/g, ', ').replace(/"/g, "'")},`).join('\n')}
  },
};
`);
