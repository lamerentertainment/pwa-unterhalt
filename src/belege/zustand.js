// Zustand des Belegimports. Das PDF liegt im Speicher des Browsers (speicher.js), der Fall kennt nur
// Name, Prüfsumme und die Fundstellen der übernommenen Beträge. Vorschläge werden nicht gespeichert.
import { reactive, shallowReactive, shallowRef } from 'vue';
import { artVon, bildeBelege, formel, schlageVor } from './regeln.js';
import { bisher, personenVon, uebernimm } from './uebernahme.js';
import { hole, legeAb, pruefsumme } from './speicher.js';
import { neueId } from '../ui/formular.js';

// Geöffnete PDFs nach Prüfsumme, damit ein Klick im Text die Belegseite zeigen kann
export const dokumente = shallowReactive(new Map());
export function schliesseDokumente() {
  for (const d of dokumente.values()) d.loadingTask.destroy();
  dokumente.clear();
}
const alsPdf = (daten) => new Blob([daten], { type: 'application/pdf' });
// pdf.js übernimmt den Puffer, deshalb immer mit eigener Kopie öffnen
async function oeffne(id, blob) {
  const { oeffnePdf } = await import('./einlesen.js');
  const d = await oeffnePdf(await blob.arrayBuffer());
  if (dokumente.has(id)) d.loadingTask.destroy();
  else dokumente.set(id, d);
}
// Aus dem Speicher des Browsers; false, wenn das PDF dort fehlt
export async function ladeDokument(id) {
  if (dokumente.has(id)) return true;
  const blob = await hole(id).catch(() => null);
  if (!blob) return false;
  await oeffne(id, blob);
  return true;
}
// Von Hand gewählte Datei, nur zum Ansehen ohne Texterkennung. Behalten wird sie nur, wenn es die gesuchte ist.
export async function oeffneDokument(daten, gesucht) {
  if ((await pruefsumme(daten)) !== gesucht) return false;
  const blob = alsPdf(daten);
  await oeffne(gesucht, blob);
  await legeAb(gesucht, blob).catch(() => {});
  return true;
}

export const pdf = shallowRef(null);
export const seiten = shallowRef([]);
export const z = reactive({ datei: '', pdfId: '', laeuft: false, status: '', anteil: 0, fehler: '', einreicher: 'e1', belege: [], aktiv: null, seite: 1 });
let abbruch = null;

export function leere() {
  abbruch?.abort();
  pdf.value = null;
  seiten.value = [];
  Object.assign(z, { datei: '', pdfId: '', laeuft: false, status: '', anteil: 0, fehler: '', belege: [], aktiv: null, seite: 1 });
}

const einrichten = (form, v) => {
  const phase = form.phasen[0].id;
  return { id: neueId('v'), status: 'offen', bearbeitet: false, phase, weise: 'ersetzen', ...v };
};
// Vorschläge neu berechnen, ausser bei Belegen, die schon bearbeitet sind
export function aktualisiere(form, nur = null) {
  for (const b of z.belege) {
    if (nur && b !== nur) continue;
    if (!nur && b.vorschlaege.some((v) => v.bearbeitet || v.status !== 'offen')) continue;
    const behalten = nur ? b.vorschlaege.filter((v) => v.status === 'uebernommen') : [];
    b.vorschlaege = [...behalten, ...schlageVor(b, seiten.value, personenVon(form), z.einreicher).map((v) => einrichten(form, v))];
    if (b.vorschlaege.length && z.aktiv && !alle().some((v) => v.id === z.aktiv)) z.aktiv = null;
  }
}
export const alle = () => z.belege.flatMap((b) => b.vorschlaege);
export const belegVon = (v) => z.belege.find((b) => b.vorschlaege.some((x) => x.id === v.id));

export async function lies(datei, daten, form) {
  leere();
  const eigener = new AbortController();
  abbruch = eigener;
  Object.assign(z, { datei, laeuft: true });
  try {
    const id = await pruefsumme(daten);
    const blob = alsPdf(daten);
    const { lesePdf } = await import('./einlesen.js');
    const r = await lesePdf(daten, { signal: eigener.signal, melde: (status, anteil) => { if (!eigener.signal.aborted) Object.assign(z, { status, anteil }); } });
    if (eigener.signal.aborted) { r.pdf.loadingTask.destroy(); return; }
    dokumente.get(id)?.loadingTask.destroy();
    dokumente.set(id, r.pdf);
    z.pdfId = id;
    if (!form.dossiers.some((d) => d.id === id)) form.dossiers.push({ id, datei });
    await legeAb(id, blob).catch(() => { z.fehler = 'Das PDF konnte nicht im Browser gespeichert werden. Es steht nur bis zum Schliessen der Seite zur Verfügung und fehlt im Export.'; });
    if (eigener.signal.aborted) return;
    pdf.value = r.pdf;
    seiten.value = r.seiten;
    z.belege = bildeBelege(r.seiten).map((b) => ({ ...b, vorschlaege: [] }));
    aktualisiere(form);
    const erster = alle()[0];
    if (erster) waehle(erster);
  } catch (e) {
    if (eigener.signal.aborted) return;
    z.fehler = e?.name === 'PasswordException' ? 'Das PDF ist mit einem Passwort geschützt.' : e?.name === 'InvalidPDFException' ? 'Die Datei ist kein lesbares PDF.' : `Einlesen nicht möglich: ${e.message}`;
  } finally {
    if (!eigener.signal.aborted) z.laeuft = false;
  }
}

export function verbinde(form, b) {
  const i = z.belege.indexOf(b);
  const vor = z.belege[i - 1];
  vor.seiten.push(...b.seiten);
  z.belege.splice(i, 1);
  aktualisiere(form, vor);
}

export function waehle(v) {
  z.aktiv = v.id;
  if (v.funde[0]) z.seite = v.funde[0].seite;
}

// Klick auf einen Betrag im PDF: in den gewählten offenen Vorschlag übernehmen
export function setzeBetrag(rappen, fund) {
  const v = alle().find((x) => x.id === z.aktiv);
  if (!v || v.status !== 'offen') return false;
  Object.assign(v, { betrag: formel(rappen, v.monate ?? 1), funde: [fund], bearbeitet: true, pruefen: false, hinweise: [] });
  return true;
}
export function neuerVorschlag(form, beleg, ziel) {
  const v = einrichten(form, { ziel, person: '', betrag: '', monate: 1, funde: [], pruefen: false, hinweise: [], bearbeitet: true });
  beleg.vorschlaege.push(v);
  z.aktiv = v.id;
}

export const belegText = (b, v) => b.nr.trim() || `Belegdossier S. ${v.funde[0]?.seite ?? b.seiten[0]}`;
// Lage als Anteil der Seite, damit sie ohne erneutes Einlesen passt; ohne markierten Betrag die erste Seite des Belegs
export function fundstellenVon(b, v, { pdf: id, datei }, alleSeiten) {
  return (v.funde.length ? v.funde : [{ seite: b.seiten[0] }]).map((f) => {
    const s = alleSeiten.find((x) => x.nr === f.seite);
    const lage = f.w > 0 && s ? { x: f.x / s.breite, y: f.y / s.hoehe, w: f.w / s.breite, h: f.h / s.hoehe } : { x: 0, y: 0, w: 0, h: 0 };
    return { pdf: id, datei, seite: f.seite, phase: v.phase, ...lage };
  });
}
export function bestaetige(form, b, v) {
  uebernimm(form, { ...v, fundstellen: fundstellenVon(b, v, { pdf: z.pdfId, datei: z.datei }, seiten.value), beleg: belegText(b, v), text: v.weise === 'zusaetzlich' ? `${v.ziel.text} (${b.nr.trim() || artVon(b.art)?.text || 'weiterer Beleg'})` : '' });
  v.status = 'uebernommen';
  const naechster = alle().find((x) => x.status === 'offen');
  if (naechster) waehle(naechster);
}
export const vorhanden = (form, v) => (v.person ? bisher(form, v.person, v.ziel, v.phase) : '');
