import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

// Die App spricht mit keinem Server ausser ihrer eigenen Herkunft; der Browser setzt das durch.
const CSP = "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; form-action 'none'";

function offline() {
  let ziel;
  return {
    name: 'offline',
    apply: 'build',
    configResolved(c) { ziel = resolve(c.root, c.build.outDir); },
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
    closeBundle() {
      const dateien = readdirSync(ziel, { recursive: true, withFileTypes: true })
        .filter((d) => d.isFile() && d.name !== 'sw.js')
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
    },
  };
}

export default defineConfig({ plugins: [vue(), offline()], build: { target: 'esnext' } });
