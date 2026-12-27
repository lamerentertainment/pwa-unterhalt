// Zustand des Belegimports. Das PDF liegt im Speicher des Browsers (speicher.js), der Fall kennt nur
// Name, Prüfsumme und die Fundstellen der übernommenen Beträge. Vorschläge werden nicht gespeichert.
import { reactive, shallowReactive, shallowRef } from 'vue';
import { artVon, bildeBelege, formel, schlageVor } from './regeln.js';
import { bisher, personenVon, schonUebernommen, uebernimm } from './uebernahme.js';
import { hole, legeAb, pruefsumme } from './speicher.js';
import { blattVon, KUERZEL, kuerzelFuer, nummerText, parteiAusStempeln } from './nummern.js';
import { akteVon, bekannteNummern, kuerzelVon, mitKuerzel, setzeBelegnummer, setzeKuerzel, zitat, zitiereNeu } from './zitat.js';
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

// Lage als Anteil der Seite
const anteil = (f, s) => ({ x: f.x / s.breite, y: f.y / s.hoehe, w: f.w / s.breite, h: f.h / s.hoehe });
const einrichten = (form, v) => {
  const phase = form.phasen[0].id;
  const neu = { id: neueId('v'), status: 'offen', bearbeitet: false, phase, weise: 'ersetzen', ...v };
  // Beim erneuten Öffnen eines PDF: Was der Fall schon enthält, nicht noch einmal vorschlagen
  const s = v.funde[0]?.w > 0 && seiten.value.find((x) => x.nr === v.funde[0].seite);
  const da = s && schonUebernommen(form, v, z.pdfId, { seite: s.nr, ...anteil(v.funde[0], s) });
  return da ? { ...neu, status: 'uebernommen', person: da.person, posten: da.posten, phase: da.phase, betrag: da.betrag || v.betrag, ziel: { ...v.ziel, text: da.text } } : neu;
};
// Vorschläge neu berechnen, ausser bei Belegen, die schon bearbeitet sind
export function aktualisiere(form, nur = null) {
  for (const b of z.belege) {
    if (nur && b !== nur) continue;
    if (!nur && b.vorschlaege.some((v) => v.bearbeitet || v.status !== 'offen')) continue;
    const behalten = nur ? b.vorschlaege.filter((v) => v.status === 'uebernommen') : [];
    const neu = schlageVor(b, seiten.value, personenVon(form), z.einreicher).map((v) => einrichten(form, v));
    b.vorschlaege = [...behalten, ...neu.filter((v) => !behalten.some((x) => x.posten && x.posten === v.posten))];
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
    const bekannt = form.dossiers.find((d) => d.id === id);
    const gestempelt = parteiAusStempeln(r.seiten);
    if (bekannt?.von) z.einreicher = bekannt.von;
    else z.einreicher = form.eltern.find((e) => gestempelt && KUERZEL[e.bezeichnung] === gestempelt)?.id ?? z.einreicher;
    if (!bekannt) form.dossiers.push({ id, datei, akte: '', kuerzel: '', von: '' });
    const dossier = form.dossiers.find((d) => d.id === id);
    dossier.von ||= z.einreicher;
    dossier.kuerzel ||= gestempelt || kuerzelFuer(form, z.einreicher);
    await legeAb(id, blob).catch(() => { z.fehler = 'Das PDF konnte nicht im Browser gespeichert werden. Es steht nur bis zum Schliessen der Seite zur Verfügung und fehlt im Export.'; });
    if (eigener.signal.aborted) return;
    pdf.value = r.pdf;
    seiten.value = r.seiten;
    // Nummern, die schon im Fall stehen, gehen der Erkennung vor
    const nummern = bekannteNummern(form, id);
    z.belege = bildeBelege(r.seiten, dossier.kuerzel).map((b) => ({ ...b, ...(nummern.has(b.seiten[0]) && { nr: nummern.get(b.seiten[0]), pruefeNr: false }), vorschlaege: [] }));
    aktualisiere(form);
    const erster = alle().find((v) => v.status === 'offen') ?? alle()[0];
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
  gleicheAb(form);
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

// Lage als Anteil der Seite, damit sie ohne erneutes Einlesen passt; ohne markierten Betrag die erste Seite des Belegs
export function fundstellenVon(b, v, { pdf: id, datei, akte, belege = [b] }, alleSeiten) {
  const zitatSeite = v.funde[0]?.seite ?? b.seiten[0];
  const nr = b.nr.trim();
  const blatt = blattVon(belege, b, zitatSeite);
  return (v.funde.length ? v.funde : [{ seite: b.seiten[0] }]).map((f) => {
    const s = alleSeiten.find((x) => x.nr === f.seite);
    const lage = f.w > 0 && s ? anteil(f, s) : { x: 0, y: 0, w: 0, h: 0 };
    return { pdf: id, datei, seite: f.seite, phase: v.phase, ...lage, beleg: b.seiten[0], nr, zitatSeite, blatt, zitat: zitat({ akte, nr, seite: zitatSeite, blatt }) };
  });
}
// Zitate der übernommenen Beträge an die offene Belegliste angleichen
function gleicheAb(form) {
  zitiereNeu(form, z.pdfId, (s) => {
    const b = z.belege.find((x) => x.seiten.includes(s.zitatSeite || s.seite));
    if (b) Object.assign(s, { beleg: b.seiten[0], nr: b.nr, blatt: blattVon(z.belege, b, s.zitatSeite || s.seite) });
  });
}
// Belegnummer ändern, in der Belegliste oder beim Posten. Folgeseiten, die sie übernommen haben, gehen mit.
export function nummeriere(form, { id, beleg, nr }) {
  const neu = nummerText(nr, kuerzelVon(form, id));
  if (id !== z.pdfId) { setzeBelegnummer(form, id, beleg, neu); return neu; }
  const i = z.belege.findIndex((x) => x.seiten.includes(beleg));
  const alt = z.belege[i]?.nr;
  for (let j = i; j >= 0 && j < z.belege.length && (j === i || (z.belege[j].geerbt && z.belege[j].nr === alt)); j += 1) Object.assign(z.belege[j], { nr: neu, pruefeNr: j !== i && z.belege[j].pruefeNr });
  gleicheAb(form);
  return neu;
}
export function aendereKuerzel(form, d, kuerzel) {
  const alt = kuerzelVon(form, d.id);
  setzeKuerzel(form, d, kuerzel);
  if (d.id === z.pdfId) for (const b of z.belege) b.nr = mitKuerzel(b.nr, alt, kuerzelVon(form, d.id));
}
// Einreichende Partei gewechselt: Kürzel mitziehen, ausser es wurde von Hand gesetzt
export function wechsleEinreicher(form, id) {
  const d = form.dossiers.find((x) => x.id === z.pdfId);
  z.einreicher = id;
  if (!d) return;
  if (d.kuerzel === kuerzelFuer(form, d.von)) aendereKuerzel(form, d, kuerzelFuer(form, id));
  d.von = id;
}
export function bestaetige(form, b, v) {
  const fundstellen = fundstellenVon(b, v, { pdf: z.pdfId, datei: z.datei, akte: akteVon(form, z.pdfId), belege: z.belege }, seiten.value);
  v.posten = uebernimm(form, { ...v, fundstellen, beleg: fundstellen[0].zitat, text: v.weise === 'zusaetzlich' ? `${v.ziel.text} (${b.nr.trim() || artVon(b.art)?.text || 'weiterer Beleg'})` : '' });
  v.status = 'uebernommen';
  const naechster = alle().find((x) => x.status === 'offen');
  if (naechster) waehle(naechster);
}
export const vorhanden = (form, v) => (v.person ? bisher(form, v.person, v.ziel, v.phase) : '');
