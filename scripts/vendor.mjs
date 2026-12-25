// Legt die Laufzeitdateien und das Modell der Texterkennung unter public/vendor/ ab, damit die App
// alles von der eigenen Herkunft lädt. Das Modell kommt einmalig beim Bauen von Hugging Face
// (feste Revision, geprüfte SHA-256) und liegt danach in .modelle/. Läuft vor dev und build.
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const wurzel = join(import.meta.dirname, '..');
const module = join(wurzel, 'node_modules');
const vendor = join(wurzel, 'public/vendor');
const fassung = async (p) => JSON.parse(await readFile(join(module, p, 'package.json'), 'utf8')).version;
const HF = 'https://huggingface.co/PaddlePaddle';
const REC = `${HF}/latin_PP-OCRv5_mobile_rec_onnx/resolve/89d3a50e2c27e2e7cceeab0e944c25c807d5db4f`;
const MODELL = [
  ['det.onnx', `${HF}/PP-OCRv5_mobile_det_onnx/resolve/e6f4fa85f00e168c862bc462aebca69eef9b3d3d/inference.onnx`, 'a431985659dc921974177a95adcfbb90fd9e51989a5e04d70d0b75f597b6e61d'],
  ['rec.onnx', `${REC}/inference.onnx`, '7888113072263cb471b93f66dd5e2ad70548dc526fa1ace760d0d973dd121498'],
  ['rec.yml', `${REC}/inference.yml`, '0bbe984570f597af3638e50bdf2e8276f3ab26a61966096538b3b0d1849f5c84'],
];

async function kopiere(von, nach, namen) {
  await mkdir(nach, { recursive: true });
  for (const n of namen) await copyFile(join(von, n), join(nach, n));
}
const pruefe = (daten, sha) => createHash('sha256').update(daten).digest('hex') === sha;

await rm(vendor, { recursive: true, force: true });
await kopiere(join(module, 'onnxruntime-web/dist'), join(vendor, `ort-${await fassung('onnxruntime-web')}`), ['ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs']);
const pdfjs = join(vendor, `pdfjs-${await fassung('pdfjs-dist')}`);
await kopiere(join(module, 'pdfjs-dist/build'), pdfjs, ['pdf.worker.min.mjs']);
await kopiere(join(module, 'pdfjs-dist/wasm'), join(pdfjs, 'wasm'), ['jbig2.wasm', 'jbig2_nowasm_fallback.js', 'openjpeg.wasm', 'openjpeg_nowasm_fallback.js', 'qcms_bg.wasm']);

const lager = join(wurzel, '.modelle');
await mkdir(lager, { recursive: true });
for (const [name, url, sha] of MODELL) {
  const pfad = join(lager, name);
  let daten = await readFile(pfad).catch(() => null);
  if (!daten || !pruefe(daten, sha)) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${name}: Server antwortet mit ${r.status}`);
    daten = Buffer.from(await r.arrayBuffer());
    if (!pruefe(daten, sha)) throw new Error(`${name}: Prüfsumme stimmt nicht`);
    await writeFile(pfad, daten);
  }
}
await kopiere(lager, join(vendor, 'ocr'), MODELL.map(([n]) => n));
