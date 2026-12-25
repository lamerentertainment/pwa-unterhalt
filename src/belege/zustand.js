// Zustand des Belegimports. Das PDF bleibt nur im Arbeitsspeicher; gespeichert wird allein,
// was ins Formular übernommen wurde.
import { reactive, shallowRef } from 'vue';
import { artVon, bildeBelege, formel, schlageVor } from './regeln.js';
import { bisher, personenVon, uebernimm } from './uebernahme.js';
import { neueId } from '../ui/formular.js';

export const pdf = shallowRef(null);
export const seiten = shallowRef([]);
export const z = reactive({ datei: '', laeuft: false, status: '', anteil: 0, fehler: '', einreicher: 'e1', belege: [], aktiv: null, seite: 1 });
let abbruch = null;

export function leere() {
  abbruch?.abort();
  pdf.value?.loadingTask.destroy();
  pdf.value = null;
  seiten.value = [];
  Object.assign(z, { datei: '', laeuft: false, status: '', anteil: 0, fehler: '', belege: [], aktiv: null, seite: 1 });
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
    const { lesePdf } = await import('./einlesen.js');
    const r = await lesePdf(daten, { signal: eigener.signal, melde: (status, anteil) => { if (!eigener.signal.aborted) Object.assign(z, { status, anteil }); } });
    if (eigener.signal.aborted) { r.pdf.loadingTask.destroy(); return; }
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
export function bestaetige(form, b, v) {
  uebernimm(form, { ...v, beleg: belegText(b, v), text: v.weise === 'zusaetzlich' ? `${v.ziel.text} (${b.nr.trim() || artVon(b.art)?.text || 'weiterer Beleg'})` : '' });
  v.status = 'uebernommen';
  const naechster = alle().find((x) => x.status === 'offen');
  if (naechster) waehle(naechster);
}
export const vorhanden = (form, v) => (v.person ? bisher(form, v.person, v.ziel, v.phase) : '');
