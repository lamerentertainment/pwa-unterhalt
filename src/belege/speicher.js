// Eingelesene PDFs in der Datenbank des Browsers (IndexedDB), Schlüssel: Prüfsumme. Sie verlassen
// das Gerät nur mit einem Export. Was kein Fall mehr braucht, löscht `raeume`.
const STORE = 'pdf';
const TAG = 24 * 3600 * 1000;
let db = null;

const warte = (r) => new Promise((ok, nein) => { r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); });
async function mit(modus, f) {
  db ??= (() => {
    const r = indexedDB.open('unterhalt', 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    return warte(r);
  })();
  try {
    const t = (await db).transaction(STORE, modus);
    const fertig = new Promise((ok, nein) => { t.oncomplete = ok; t.onabort = () => nein(t.error); t.onerror = () => nein(t.error); });
    const [wert] = await Promise.all([f(t.objectStore(STORE)), fertig]);
    return wert;
  } catch (e) {
    db = null;
    throw e;
  }
}

export async function pruefsumme(daten) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', daten))].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}
export async function legeAb(id, blob) {
  navigator.storage?.persist?.().catch(() => {});
  eigene.add(id);
  await mit('readwrite', (s) => warte(s.put({ id, blob, zeit: Date.now() })));
}
export const hole = async (id) => (await mit('readonly', (s) => warte(s.get(id))))?.blob ?? null;

// Kennungen, die dieses Fenster schon einmal gebraucht hat. Unbekannte könnten zu einem ungespeicherten
// Fall in einem anderen Fenster gehören; sie werden erst nach einem Tag gelöscht.
const eigene = new Set();
export async function raeume(gebraucht) {
  for (const id of gebraucht) eigene.add(id);
  await mit('readwrite', (s) => new Promise((ok, nein) => {
    const r = s.openCursor();
    r.onerror = () => nein(r.error);
    r.onsuccess = () => {
      const c = r.result;
      if (!c) { ok(); return; }
      if (!gebraucht.has(c.key) && (eigene.has(c.key) || Date.now() - c.value.zeit > TAG)) c.delete();
      c.continue();
    };
  }));
}

export const zuBase64 = (blob) => new Promise((ok, nein) => {
  const r = new FileReader();
  r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1));
  r.onerror = () => nein(r.error);
  r.readAsDataURL(blob);
});
export function vonBase64(s) {
  const roh = atob(s);
  const b = new Uint8Array(roh.length);
  for (let i = 0; i < roh.length; i += 1) b[i] = roh.charCodeAt(i);
  return b;
}
