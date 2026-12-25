// PDFs eines Falls: aufräumen, exportieren, importieren
import { hole, legeAb, pruefsumme, raeume, vonBase64, zuBase64 } from '../belege/speicher.js';
import { dossiersVon } from './formular.js';
import { ladeEntwurf, ladeFaelle } from './faelle.js';

// Löscht PDFs, die weder der offene noch ein gespeicherter Fall braucht
export async function raeumePdfs(form) {
  const faelle = [form, ladeEntwurf()?.formular, ...ladeFaelle().map((f) => f.formular)];
  try {
    await raeume(new Set(faelle.flatMap((f) => dossiersVon(f)).map((d) => d.id)));
  } catch { /* ohne Datenbank gibt es nichts aufzuräumen */ }
}

export async function pdfsFuerExport(form) {
  const pdfs = [];
  const fehlend = [];
  for (const d of dossiersVon(form)) {
    const blob = await hole(d.id).catch(() => null);
    if (blob) pdfs.push({ ...d, daten: await zuBase64(blob) });
    else fehlend.push(d.datei);
  }
  return { pdfs, fehlend };
}

// Nur was der Fall braucht und unverändert ist. Ergebnis: Namen der PDFs, die fehlen
export async function importierePdfs(formular, pdfs) {
  const fehlend = [];
  for (const d of dossiersVon(formular)) {
    const p = pdfs.find((x) => x.id === d.id);
    try {
      if (!p) { if (!(await hole(d.id))) fehlend.push(d.datei); continue; }
      const daten = vonBase64(p.daten);
      if ((await pruefsumme(daten)) !== d.id) throw new Error('verändert');
      await legeAb(d.id, new Blob([daten], { type: 'application/pdf' }));
    } catch {
      fehlend.push(d.datei);
    }
  }
  return fehlend;
}
