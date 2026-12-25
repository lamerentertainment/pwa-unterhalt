// Texterkennung ausserhalb des Hauptthreads.
// → { id, typ: 'start', det, rec, zeichen, wasm, threads? } | { id, typ: 'lesen', bild }   ← { id, ok, zeilen? | fehler }
import * as ort from 'onnxruntime-web/wasm';
import { PaddleOcr } from './paddleOcr.js';

let motor = null;
self.onmessage = async ({ data: m }) => {
  try {
    if (m.typ === 'start') {
      ort.env.wasm.wasmPaths = `${m.wasm}ort-${ort.env.versions.web}/`;
      ort.env.wasm.numThreads = m.threads ?? (self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1);
      motor = await PaddleOcr.create(ort, { det: m.det, rec: m.rec, dict: m.zeichen }, { executionProviders: ['wasm'] });
      self.postMessage({ id: m.id, ok: true });
    } else self.postMessage({ id: m.id, ok: true, zeilen: await motor.recognize(m.bild) });
  } catch (e) {
    self.postMessage({ id: m.id, ok: false, fehler: e?.message || String(e) });
  }
};
