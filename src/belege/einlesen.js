// PDF lesen: digitale Seiten liefern ihren Text, gescannte gehen durch die Texterkennung.
import * as pdfjs from 'pdfjs-dist';
import { classifyPage, renderPage } from './ocr/pdfOcr.js';
import { erkenne } from './ocr/dienst.js';
import { zuZeilen } from './zeilen.js';
import { stempelVon } from './nummern.js';

const BASIS = `/vendor/pdfjs-${pdfjs.version}/`;
pdfjs.GlobalWorkerOptions.workerSrc = `${BASIS}pdf.worker.min.mjs`;

function stueck(item, viewport) {
  const t = pdfjs.Util.transform(viewport.transform, item.transform);
  const h = Math.hypot(t[2], t[3]) || item.height;
  return { text: item.str, x: t[4], y: t[5] - h * 0.8, w: item.width, h };
}

// Ausgefüllte Formularfelder stehen nicht im Seitentext, sondern nur in den Feldern
async function formularfelder(page, viewport) {
  const felder = (await page.getAnnotations()).filter((a) => a.subtype === 'Widget' && a.fieldType !== 'Btn' && !a.hidden);
  return felder.flatMap((a) => {
    const zeilen = [a.fieldValue].flat().filter((v) => typeof v === 'string' && v.trim()).join('\n').split(/\r\n?|\n/);
    const punkt = (px, py) => { const t = viewport.transform; return [t[0] * px + t[2] * py + t[4], t[1] * px + t[3] * py + t[5]]; };
    const [x1, y1] = punkt(a.rect[0], a.rect[1]);
    const [x2, y2] = punkt(a.rect[2], a.rect[3]);
    const [x, y, w, h] = [Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)];
    const hoehe = Math.min(12, h / zeilen.length);
    const oben = zeilen.length > 1 ? y : y + (h - hoehe) / 2;
    // Breite des Textes statt des Feldes, sonst verschmilzt er mit der nächsten Spalte
    return zeilen.map((text, i) => {
      const breite = Math.min(w, text.length * hoehe * 0.55);
      return { text, x: x + ((w - breite) * (a.textAlignment ?? 0)) / 2, y: oben + i * hoehe, w: breite, h: hoehe };
    }).filter((s) => s.text.trim());
  });
}
// Beilagenstempel kleben oft als Bild oder Anmerkung auf einer sonst digitalen Seite: nur den Seitenkopf erkennen
const KOPF = 0.18;
async function leseKopf(page) {
  const bild = await renderPage(page, 150);
  const height = Math.round(bild.height * KOPF);
  const kopf = { ...bild, height, data: bild.data.slice(0, bild.width * height * 4) };
  return zuZeilen(zuStuecken(await erkenne(kopf), bild.scale));
}
const zuStuecken = (zeilen, m) => zeilen.map((z) => ({ text: z.text, score: z.score, neigung: z.skew, x: z.x / m, y: z.y / m, w: z.w / m, h: z.h / m }));
// Bild mit wenig Text darüber: ein Scan, in den etwas hineingeschrieben wurde. Die Texterkennung liest beides.
const WENIG_TEXT = 400;

export const oeffnePdf = (daten) => pdfjs.getDocument({
  data: daten, wasmUrl: new URL(`${BASIS}wasm/`, location.href).href, isEvalSupported: false, verbosity: pdfjs.VerbosityLevel.ERRORS,
}).promise;

export async function lesePdf(daten, { melde, signal } = {}) {
  const pdf = await oeffnePdf(daten);
  try {
    const seiten = [];
    for (let nr = 1; nr <= pdf.numPages; nr += 1) {
      signal?.throwIfAborted();
      melde?.(`Seite ${nr} von ${pdf.numPages}`, (nr - 1) / pdf.numPages);
      const page = await pdf.getPage(nr);
      const v = page.getViewport({ scale: 1 });
      const inhalt = await page.getTextContent();
      const { scanned: scan, reason } = await classifyPage(page, inhalt, pdfjs.OPS);
      const scanned = scan || (reason !== 'no-image' && inhalt.items.reduce((n, i) => n + (i.str?.trim().length ?? 0), 0) < WENIG_TEXT);
      let stuecke = inhalt.items.filter((i) => typeof i.str === 'string').map((i) => stueck(i, v)).concat(await formularfelder(page, v));
      let fehler = '';
      if (scanned) {
        try {
          const bild = await renderPage(page, 150);
          stuecke = zuStuecken(await erkenne(bild), bild.scale);
        } catch (e) {
          fehler = e.message;
        }
      }
      const seite = { nr, breite: v.width, hoehe: v.height, quelle: scanned ? 'scan' : 'text', fehler, zeilen: zuZeilen(stuecke) };
      if (!scanned && !stempelVon(seite) && (reason !== 'no-image' || (await page.getAnnotations()).some((a) => ['Stamp', 'FreeText'].includes(a.subtype)))) {
        seite.kopf = await leseKopf(page).catch(() => []);
      }
      page.cleanup();
      seiten.push(seite);
    }
    return { pdf, seiten };
  } catch (e) {
    await pdf.loadingTask.destroy();
    throw e;
  }
}
