import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

// Die App spricht mit keinem Server ausser ihrer eigenen Herkunft; der Browser setzt das durch.
const CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; form-action 'none'";

// Welcher Quellcode in der App steckt: Anzeige in der Fusszeile und in /version.json.
// Ohne Zeitangabe, damit derselbe Commit dieselbe App ergibt.
const pkg = JSON.parse(readFileSync(join(import.meta.dirname, 'package.json'), 'utf8'));
function git(...args) {
  try { return execFileSync('git', args, { cwd: import.meta.dirname, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; }
}
const BUILD = { version: pkg.version, commit: git('rev-parse', 'HEAD'), geaendert: git('status', '--porcelain') !== '', repository: pkg.repository.url };

function offline() {
  let ziel;
  return {
    name: 'offline',
    apply: 'build',
    configResolved(c) { ziel = resolve(c.root, c.build.outDir); },
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
    closeBundle() {
      // Vite legt die ONNX-Laufzeit ein zweites Mal ab; der Worker lädt immer die aus /vendor
      for (const n of readdirSync(join(ziel, 'assets'))) if (/^ort-wasm.*\.wasm$/.test(n)) rmSync(join(ziel, 'assets', n));
      const dateien = readdirSync(ziel, { recursive: true, withFileTypes: true })
        .filter((d) => d.isFile() && d.name !== 'sw.js' && d.name !== 'version.json')
        .map((d) => relative(ziel, join(d.parentPath, d.name)).split(sep).join('/')).sort();
      const swPfad = join(ziel, 'sw.js');
      let sw = readFileSync(swPfad, 'utf8');
      const hash = createHash('sha256').update(sw);
      for (const d of dateien) hash.update(d).update(readFileSync(join(ziel, d)));
      for (const [marke, wert] of [["/* inject:id */ 'dev'", hash.digest('hex').slice(0, 12)], ['/* inject:dateien */ []', dateien.map((d) => `/${d}`)]]) {
        if (!sw.includes(marke)) throw new Error(`sw.js: ${marke} fehlt`);
        sw = sw.replace(marke, () => JSON.stringify(wert));
      }
      writeFileSync(swPfad, sw);
      // Nicht im Offline-Speicher: zum Nachprüfen direkt auf dem Server abrufbar
      writeFileSync(join(ziel, 'version.json'), `${JSON.stringify(BUILD, null, 2)}\n`);
    },
  };
}

// Für die Texterkennung mit mehreren Threads; der Server der fertigen App muss dieselben Header senden
const headers = { 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Opener-Policy': 'same-origin' };

export default defineConfig({
  define: { __BUILD__: JSON.stringify(BUILD) },
  plugins: [vue(), offline()], build: { target: 'esnext', chunkSizeWarningLimit: 1000 }, worker: { format: 'es' },
  optimizeDeps: { exclude: ['onnxruntime-web'] }, server: { headers }, preview: { headers },
});
