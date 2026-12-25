// PDF lesen: digitale Seiten liefern ihren Text, gescannte gehen durch die Texterkennung.
import * as pdfjs from 'pdfjs-dist';
import { classifyPage, renderPage } from './ocr/pdfOcr.js';
import { erkenne } from './ocr/dienst.js';
import { zuZeilen } from './zeilen.js';

const BASIS = `/vendor/pdfjs-${pdfjs.version}/`;
pdfjs.GlobalWorkerOptions.workerSrc = `${BASIS}pdf.worker.min.mjs`;

function stueck(item, viewport) {
  const t = pdfjs.Util.transform(viewport.transform, item.transform);
  const h = Math.hypot(t[2], t[3]) || item.height;
  return { text: item.str, x: t[4], y: t[5] - h * 0.8, w: item.width, h };
}

export async function lesePdf(daten, { melde, signal } = {}) {
  const pdf = await pdfjs.getDocument({
    data: daten, wasmUrl: new URL(`${BASIS}wasm/`, location.href).href, isEvalSupported: false, verbosity: pdfjs.VerbosityLevel.ERRORS,
  }).promise;
  try {
    const seiten = [];
    for (let nr = 1; nr <= pdf.numPages; nr += 1) {
      signal?.throwIfAborted();
      melde?.(`Seite ${nr} von ${pdf.numPages}`, (nr - 1) / pdf.numPages);
      const page = await pdf.getPage(nr);
      const v = page.getViewport({ scale: 1 });
      const inhalt = await page.getTextContent();
      const { scanned } = await classifyPage(page, inhalt, pdfjs.OPS);
      let stuecke = inhalt.items.filter((i) => typeof i.str === 'string').map((i) => stueck(i, v));
      let fehler = '';
      if (scanned) {
        try {
          const bild = await renderPage(page, 150);
          stuecke = (await erkenne(bild)).map((z) => ({ text: z.text, score: z.score, neigung: z.skew, x: z.x / bild.scale, y: z.y / bild.scale, w: z.w / bild.scale, h: z.h / bild.scale }));
        } catch (e) {
          fehler = e.message;
        }
      }
      page.cleanup();
      seiten.push({ nr, breite: v.width, hoehe: v.height, quelle: scanned ? 'scan' : 'text', fehler, zeilen: zuZeilen(stuecke) });
    }
    return { pdf, seiten };
  } catch (e) {
    await pdf.loadingTask.destroy();
    throw e;
  }
}
