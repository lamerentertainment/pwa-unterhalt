// Vorschlag für Phasengrenzen. Daten als JJJJ-MM-TT, Phasen beginnen am Monatsersten.

const monatserster = (jahr, monat) => {
  const j = jahr + Math.floor((monat - 1) / 12);
  const m = ((monat - 1) % 12) + 1;
  return `${j}-${String(m).padStart(2, '0')}-01`;
};

// Alterswechsel wirkt ab dem Folgemonat des Geburtsmonats (Luzerner Wegleitung V2.5).
export function folgemonatNachGeburtstag(geboren, alter) {
  const [j, m] = geboren.split('-').map(Number);
  return monatserster(j + alter, m + 1);
}

const ersterAb = (datum) => {
  const [j, m, t] = datum.split('-').map(Number);
  return t === 1 ? datum : monatserster(j, m + 1);
};

// kinder: [{ name, geboren, einschulung?, sekundarstufe? }]; ereignisse: [{ ab, grund }]
// Einschulung und Übertritt werden eingegeben, nicht geschätzt.
export function schlagePhasenVor({ von, kinder = [], ereignisse = [] }) {
  const grenzen = new Map([[von, ['Beginn der Unterhaltspflicht']]]);
  const setze = (ab, grund) => {
    if (ab <= von) return;
    grenzen.set(ab, [...(grenzen.get(ab) ?? []), grund]);
  };
  for (const k of kinder) {
    setze(folgemonatNachGeburtstag(k.geboren, 10), `${k.name}: 10. Altersjahr vollendet, höherer Grundbetrag`);
    setze(folgemonatNachGeburtstag(k.geboren, 18), `${k.name}: volljährig`);
  }
  // Schulstufenmodell nach dem jüngsten Kind (BGE 144 III 481 E. 4.7.6)
  const juengstes = [...kinder].sort((a, b) => b.geboren.localeCompare(a.geboren))[0];
  if (juengstes) {
    const { name } = juengstes;
    if (juengstes.einschulung) setze(ersterAb(juengstes.einschulung), `${name}: Einschulung, Pensum 50 % zumutbar`);
    if (juengstes.sekundarstufe) setze(ersterAb(juengstes.sekundarstufe), `${name}: Sekundarstufe I, Pensum 80 % zumutbar`);
    setze(folgemonatNachGeburtstag(juengstes.geboren, 16), `${name}: 16. Altersjahr vollendet, Pensum 100 % zumutbar`);
  }
  for (const e of ereignisse) setze(ersterAb(e.ab), e.grund);
  return [...grenzen].sort(([a], [b]) => a.localeCompare(b)).map(([ab, gruende]) => ({ ab, gruende }));
}
