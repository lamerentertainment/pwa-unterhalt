// Beispiel zum Ausprobieren: Zahlen aus OGer AG ZSU.2025.372 vom 7.12.2026, Namen und Geburtsdaten erfunden.
import { leeresFormular, neuePhase, neuePosition, neuerPosten, neuesKind } from './formular.js';

export function beispiel() {
  const f = leeresFormular();
  f.name = 'Beispiel (OGer AG ZSU.2025.372)';
  f.phasen = [
    neuePhase('2025-03-01', 'höheres Einkommen des Klägers'),
    neuePhase('2026-01-01', 'angepasste Überschussverteilung'),
    neuePhase('2026-06-01', 'höherer Grundbetrag des jüngeren Kindes, angemessene Wohnkosten'),
  ];
  const ids = f.phasen.map((p) => p.id);
  const werte = (...w) => Object.fromEntries(w.map((x, i) => [ids[i], x]).filter(([, x]) => x != null));
  const setze = (person, text, ...w) => {
    const x = person.bedarf.find((p) => p.text === text);
    x.betraege = werte(...w);
    return x;
  };
  const [v, m] = f.eltern;
  Object.assign(v, { bezeichnung: 'klaeger' });
  Object.assign(m, { bezeichnung: 'beklagter' });
  v.einkommen = [['Lohn', '11300'], ['Bonus', '6000/12'], ['Mietzinseinnahmen', '530']].map(([t, b]) => ({ ...neuerPosten(t), betraege: werte(b) }));
  Object.assign(setze(v, 'Wohnkosten', '2780', null, '2000'), { status: 'bestritten', wuerdigung: 'Ab Juni 2026 ist nur noch der angemessene Betrag anzurechnen.' });
  setze(v, 'Krankenkasse (KVG)', '413');
  setze(v, 'Arbeitsweg', '182');
  setze(v, 'Auswärtige Verpflegung', '132');
  setze(v, 'Steuern', '866.65', '766.65');
  setze(v, 'Kommunikations- und Versicherungspauschale', '150');
  setze(m, 'Grundbetrag', '1200');
  setze(m, 'Wohnkosten', '1390');
  setze(m, 'Krankenkasse (KVG)', '385');
  setze(m, 'Gesundheitskosten', '229');
  setze(m, 'Steuern', '144.70', '164.35', '141.70');
  setze(m, 'Kommunikations- und Versicherungspauschale', '150');
  m.betreuungsbedingt = werte('nein');
  m.mankoGrund = werte('Sie ist arbeitsunfähig.');

  const kind = (name, geboren, zulage, steuern) => {
    const k = neuesKind(f.kinder);
    Object.assign(k, { name, geboren, obhut: werte('e2') });
    k.einkommen[0].betraege = werte(...zulage);
    setze(k, 'Wohnkostenanteil', '250');
    setze(k, 'Krankenkasse (KVG)', '145');
    setze(k, 'Steueranteil', ...steuern);
    k.bedarf.push({ ...neuePosition('Kommunikations- und Versicherungspauschale', 'pauschale'), betraege: werte('50') });
    f.kinder.push(k);
  };
  f.kinder = [];
  kind('C.', '2013-04-10', ['257', null, '268'], ['49', '65.15', '70.85']);
  kind('D.', '2016-05-20', ['215'], ['39.65', '53.85', '70.85']);

  const kuerzung = (k) => ({ id: `a${k}`, phase: ids[0], art: 'ueberschussanteil', kind: k, betrag: '175.10', grund: 'Der Kläger betreut die Kinder in dieser Phase in erhöhtem Umfang' });
  f.anpassungen = [
    kuerzung('k1'), kuerzung('k2'),
    { id: 'a3', phase: ids[2], art: 'ehegattenunterhalt_hoechstens', kind: '', betrag: '3209', grund: 'Mehr ist für diese Phase nicht beantragt (Dispositionsmaxime)' },
  ];
  return f;
}

// Leerer Fall zum Musterdossier (public/beispiel/musterdossier.pdf); alle Angaben erfunden
export function musterfall() {
  const f = leeresFormular();
  f.name = 'Musterfall mit Belegdossier';
  f.phasen = [neuePhase('2026-01-01', '')];
  f.eltern[0].belegname = 'Martin Muster';
  f.eltern[1].belegname = 'Sandra Muster';
  f.kinder = [];
  for (const [name, geschlecht, geboren] of [['Lena', 'w', '2016-03-14'], ['Nino', 'm', '2022-09-02']]) {
    const k = neuesKind(f.kinder);
    Object.assign(k, { name, geschlecht, geboren, belegname: `${name} Muster`, obhut: { [f.phasen[0].id]: 'e2' } });
    f.kinder.push(k);
  }
  return f;
}
