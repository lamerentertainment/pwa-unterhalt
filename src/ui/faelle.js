// Fälle lokal im Browser (localStorage) und als JSON-Datei. Nichts verlässt das Gerät,
// ausser die Person exportiert eine Datei.
import { leeresFormular, neueAnpassung, neuePhase, neuePosition, neuerPosten, neuesKind, neueId } from './formular.js';

export const FORMAT = 'pwa-unterhalt';
export const VERSION = 1;
const SCHLUESSEL = 'unterhalt-faelle';
const ENTWURF = 'unterhalt-entwurf';

const istObjekt = (x) => x && typeof x === 'object' && !Array.isArray(x);
const KARTEN = new Set(['betraege', 'sparquote', 'betreuungsbedingt', 'hoechstens', 'mankoGrund', 'obhut', 'anteilE1', 'einkuenfte', 'abzuege']);

const istFundstelle = (x) => istObjekt(x) && typeof x.pdf === 'string' && typeof x.datei === 'string' && Number.isInteger(x.seite) && x.seite > 0 && ['x', 'y', 'w', 'h'].every((k) => Number.isFinite(x[k]));
const mitZitat = (x) => ({
  ...x, nr: typeof x.nr === 'string' ? x.nr : '', zitat: typeof x.zitat === 'string' ? x.zitat : '',
  blatt: Number.isInteger(x.blatt) ? x.blatt : 0, beleg: Number.isInteger(x.beleg) ? x.beleg : 0, zitatSeite: Number.isInteger(x.zitatSeite) ? x.zitatSeite : 0,
});

// An eine Vorlage angleichen: fehlende Felder ergänzen, falsche Typen verwerfen. Listen separat.
function angleichen(vorlage, wert) {
  if (!istObjekt(wert)) return vorlage;
  const out = {};
  for (const [k, v] of Object.entries(vorlage)) {
    const w = wert[k];
    if (Array.isArray(v)) out[k] = Array.isArray(w) ? w : v;
    else if (istObjekt(v)) {
      out[k] = KARTEN.has(k) && istObjekt(w) ? Object.fromEntries(Object.entries(w).filter(([, x]) => typeof x === 'string')) : angleichen(v, w);
    } else out[k] = typeof w === typeof v ? w : v;
  }
  return out;
}

export function ergaenze(roh) {
  const leer = leeresFormular();
  const f = angleichen(leer, roh);
  const listen = (p) => {
    const posten = (vorlage) => (x) => { const y = angleichen(vorlage(), x); y.fundstellen = y.fundstellen.filter(istFundstelle).map(mitZitat); return y; };
    p.einkommen = p.einkommen.map(posten(neuerPosten));
    p.bedarf = p.bedarf.map(posten(neuePosition));
    return p;
  };
  f.eltern = leer.eltern.map((e, i) => listen({ ...angleichen(e, f.eltern[i]), id: e.id }));
  const kinder = [];
  for (const k of f.kinder) {
    const x = listen(angleichen(neuesKind(kinder), k));
    if (!/^k\d+$/.test(x.id) || kinder.some((y) => y.id === x.id)) x.id = neuesKind(kinder).id;
    kinder.push(x);
  }
  f.kinder = kinder;
  f.phasen = f.phasen.map((p) => angleichen(neuePhase(), p));
  f.dossiers = f.dossiers.filter((d) => istObjekt(d) && typeof d.id === 'string' && typeof d.datei === 'string').map((d) => angleichen({ id: '', datei: '', akte: '', kuerzel: '', von: '' }, d));
  if (!f.phasen.length) f.phasen = [neuePhase()];
  f.anpassungen = f.anpassungen.map((a) => angleichen(neueAnpassung(), a));
  return f;
}

// Vergleich ohne Kennungen, um ein leeres Formular zu erkennen
const ohneId = (f) => JSON.stringify(f, (k, v) => (k === 'id' ? undefined : v));
export const istLeer = (f) => ohneId(f) === ohneId(leeresFormular());

const lesen = (schluessel, speicher) => {
  try {
    const x = JSON.parse(speicher.getItem(schluessel));
    return istObjekt(x) ? x : null;
  } catch {
    return null;
  }
};

export const ladeFaelle = (speicher = localStorage) => Object.values(lesen(SCHLUESSEL, speicher) ?? {})
  .filter((x) => typeof x?.id === 'string')
  .sort((a, b) => String(b.gespeichert).localeCompare(String(a.gespeichert)));

export function speichereFall({ id, formular }, speicher = localStorage) {
  const alle = lesen(SCHLUESSEL, speicher) ?? {};
  const fall = { id: id ?? neueId('x'), name: formular.name.trim() || 'Ohne Namen', gespeichert: new Date().toISOString(), formular };
  speicher.setItem(SCHLUESSEL, JSON.stringify({ ...alle, [fall.id]: fall }));
  return fall;
}

export function loescheFall(id, speicher = localStorage) {
  const alle = lesen(SCHLUESSEL, speicher) ?? {};
  delete alle[id];
  speicher.setItem(SCHLUESSEL, JSON.stringify(alle));
}

// Entwurf: laufend gesichert, damit beim Neuladen nichts verloren geht
export const sichereEntwurf = (entwurf, speicher = localStorage) => speicher.setItem(ENTWURF, JSON.stringify(entwurf));
export function ladeEntwurf(speicher = localStorage) {
  const e = lesen(ENTWURF, speicher);
  return e ? { id: typeof e.id === 'string' ? e.id : null, formular: ergaenze(e.formular) } : null;
}

// pdfs: [{ id, datei, daten: Base64 }]
export const exportInhalt = (formular, pdfs = []) => JSON.stringify({ format: FORMAT, version: VERSION, exportiert: new Date().toISOString(), formular, ...(pdfs.length && { pdfs }) }, null, 2);

// Ergebnis: { formular, pdfs }; ob ein PDF zu seiner Prüfsumme passt, prüft ui/pdfs.js
export function leseImport(text) {
  let d;
  try {
    d = JSON.parse(text);
  } catch {
    throw new Error('Die Datei ist kein gültiges JSON.');
  }
  if (d?.format !== FORMAT || !istObjekt(d.formular)) throw new Error('Die Datei stammt nicht aus dieser App.');
  if (d.version > VERSION) throw new Error('Die Datei stammt aus einer neueren Fassung der App.');
  const pdfs = Array.isArray(d.pdfs) ? d.pdfs.filter((p) => istObjekt(p) && typeof p.id === 'string' && typeof p.daten === 'string') : [];
  return { formular: ergaenze(d.formular), pdfs };
}

export const dateiname = (name) => `Unterhalt ${String(name || 'Fall').replace(/[\\/:*?"<>|]+/g, '-').trim().slice(0, 80)}.json`;
