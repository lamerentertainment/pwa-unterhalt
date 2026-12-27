// Startet die Texterkennung beim ersten Bedarf. Die Modelldateien liegen bei der App (scripts/vendor.mjs).
import { parseCharacterDict } from './paddleOcr.js';

const ZEITGRENZE = 20000;
let bereit = null;
let worker = null;
let nr = 0;
const offen = new Map();

function beende(grund) {
  worker?.terminate();
  worker = null;
  for (const o of offen.values()) o.reject(grund);
  offen.clear();
}
function neuerWorker() {
  worker = new Worker(new URL('./ocr.worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    const o = offen.get(data.id);
    offen.delete(data.id);
    if (data.ok) o?.resolve(data);
    else o?.reject(new Error(data.fehler));
  };
  worker.onerror = (e) => { bereit = null; beende(new Error(e.message || 'Texterkennung abgestürzt')); };
}
const rufe = (m, abgeben = []) => new Promise((resolve, reject) => {
  nr += 1;
  offen.set(nr, { resolve, reject });
  worker.postMessage({ ...m, id: nr }, abgeben);
});
async function lade(name) {
  // no-store: Beim ersten Besuch lädt sw.js dieselbe Datei; über den HTTP-Cache bräche Chrome einen der Abrufe ab
  const r = await fetch(`/vendor/ocr/${name}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`${name} fehlt im Speicher der App`);
  return r.arrayBuffer();
}
async function starte() {
  const [det, rec, yml] = await Promise.all(['det.onnx', 'rec.onnx', 'rec.yml'].map(lade));
  const start = { typ: 'start', det, rec, zeichen: parseCharacterDict(new TextDecoder().decode(yml)), wasm: new URL('/vendor/', location.href).href };
  neuerWorker();
  // Kommen die WASM-Threads nicht hoch, wartet die Laufzeit ewig: dann mit einem Thread neu beginnen
  let uhr;
  const zuLang = new Promise((r) => { uhr = setTimeout(() => r('zu lang'), ZEITGRENZE); });
  const lauf = rufe(start);
  lauf.catch(() => {});
  const ergebnis = await Promise.race([lauf, zuLang]);
  clearTimeout(uhr);
  if (ergebnis === 'zu lang') {
    beende(new Error('Neustart'));
    neuerWorker();
    await rufe({ ...start, threads: 1 });
  }
}
export async function erkenne(bild) {
  bereit ??= starte().catch((e) => { bereit = null; beende(e); throw e; });
  await bereit;
  return (await rufe({ typ: 'lesen', bild }, [bild.data.buffer])).zeilen;
}
