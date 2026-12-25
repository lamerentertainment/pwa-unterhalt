// Schreibt den Text des Aargauer Testfalls nach ausgabe/beispiel.html: npm run beispiel
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fall } from '../tests/faelle/ag-zsu-2025-372.mjs';
import { erstelleUnterhaltstext } from '../src/texte/unterhaltstext.js';
import { dispositivHtml, erwaegungenHtml } from '../src/texte/ausgabe.js';

const t = erstelleUnterhaltstext(fall);
const ziel = fileURLToPath(new URL('../ausgabe/beispiel.html', import.meta.url));
mkdirSync(new URL('../ausgabe/', import.meta.url), { recursive: true });
writeFileSync(ziel, `<!doctype html><html lang="de-CH"><meta charset="utf-8"><title>Beispiel Unterhalt</title>
<body style="font-family:Arial,sans-serif;font-size:11pt;max-width:18cm;margin:2cm auto;line-height:1.4">
<p><i>Testfall nach OGer AG ZSU.2025.372. Eigene Formulierungen, Zahlen des Entscheids. Eckige Klammern: noch zu ergänzen.</i></p>
<h2>Erwägungen</h2>${erwaegungenHtml(t.erwaegungen, '5')}<h2>Dispositiv</h2>${dispositivHtml(t.dispositiv)}</body></html>`);
console.log(ziel);
