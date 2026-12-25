// Erzeugt src/steuern/gemeinden.js aus den amtlichen Seiten «Gemeindeübersicht» der Dienststelle Steuern Luzern.
// Jährlich im Januar: JAHRE ergänzen, `node scripts/steuergemeinden.mjs`, Differenz ansehen.
import { writeFileSync } from 'node:fs';

const JAHRE = [2025, 2026];
const URL = 'https://steuern.lu.ch/publikationen/nav_einheiten_tarife/stnap_steuereinheiten_';
const text = (html) => html.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/&nbsp;/g, ' ').trim();
const jahre = {};
for (const jahr of JAHRE) {
  const r = await fetch(URL + jahr);
  if (!r.ok) throw new Error(`${jahr}: ${r.status}`);
  const zeilen = [...(await r.text()).matchAll(/<tr[\s\S]*?<\/tr>/g)].map((m) => [...m[0].matchAll(/<t[dh][\s\S]*?<\/t[dh]>/g)].map((c) => text(c[0])));
  if (zeilen[0].slice(0, 6).join('|') !== 'Gemeinde|Einheiten|Römisch kath.|Evang. reform.|Christ kath.|Andere / keine') throw new Error(`${jahr}: Aufbau der Tabelle geändert`);
  jahre[jahr] = {};
  for (const [name, stand, ...w] of zeilen.slice(1)) {
    const werte = w.slice(0, 4).map(Number);
    if (werte.some((x) => !(x > 2 && x < 6))) { console.warn(`${jahr} übersprungen: ${[name, stand, ...w].join(' | ')}`); continue; }
    if (stand !== 'definitiv') console.warn(`${jahr} ${name}: ${stand}`);
    jahre[jahr][name] = werte;
  }
  console.log(jahr, Object.keys(jahre[jahr]).length, 'Gemeinden');
}
const js = Object.entries(jahre).map(([j, g]) => `  ${j}: {\n${Object.entries(g).map(([n, w]) => `    ${JSON.stringify(n).replace(/"/g, "'")}: [${w.join(', ')}],`).join('\n')}\n  },`).join('\n');
writeFileSync(new globalThis.URL('../src/steuern/gemeinden.js', import.meta.url), `// Erzeugt mit scripts/steuergemeinden.mjs. Einheiten Kanton, Gemeinde und Kirche zusammen, Quelle: ${URL}JAHR
// Reihenfolge: römisch-katholisch, evangelisch-reformiert, christkatholisch, andere oder keine
export const EINHEITEN = {\n${js}\n};\n`);
