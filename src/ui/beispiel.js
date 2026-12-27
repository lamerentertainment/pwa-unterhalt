// Musterfall «Familie Muster» zum Musterdossier. Alles erfunden, im Aufbau angelehnt an OGer AG ZSU.2025.372:
// Eheschutz, zwei Kinder bei der Mutter, zu teure Wohnung, Krankheit, Überschusskürzung, Dispositionsmaxime.
import { leeresFormular, neuePhase, neuePosition, neuerPosten, neuesKind, zuFall } from './formular.js';
import { MUSTERDOSSIER } from './musterbelege.js';
import { schaetze, uebernimmSteuern } from './steuern.js';

// Leerer Fall: Parteien, Kinder und Phasen, aber noch keine Beträge
export function musterfall() {
  const f = leeresFormular();
  f.name = 'Musterfall zum Einlesen';
  f.phasen = [
    neuePhase('2026-01-01', 'Aufnahme des Getrenntlebens'),
    neuePhase('2026-04-01', 'höherer Grundbetrag von Lena, übliche Betreuungsanteile'),
    neuePhase('2026-07-01', 'Krankheit der Beklagten, angemessene Wohnkosten des Klägers'),
    neuePhase('2027-01-01', 'Rückkehr der Beklagten ins bisherige Pensum'),
  ];
  Object.assign(f.eltern[0], { bezeichnung: 'klaeger', belegname: 'Martin Muster' });
  Object.assign(f.eltern[1], { bezeichnung: 'beklagter', belegname: 'Sandra Muster' });
  f.kinder = [];
  for (const [name, geschlecht, geboren] of [['Lena', 'w', '2016-03-14'], ['Nino', 'm', '2022-09-02']]) {
    const k = neuesKind(f.kinder);
    Object.assign(k, { name, geschlecht, geboren, belegname: `${name} Muster`, obhut: { [f.phasen[0].id]: 'e2' } });
    f.kinder.push(k);
  }
  return f;
}

// Derselbe Fall, fertig ausgefüllt, mit Fundstellen im Musterdossier
export function beispiel() {
  const f = musterfall();
  f.name = 'Beispiel Familie Muster';
  const { id: pdf, datei, stellen } = MUSTERDOSSIER;
  f.dossiers = [{ id: pdf, datei, akte: '', kuerzel: 'kläg.Bel.', von: 'e1' }];
  const [v, m] = f.eltern;
  const [lena, nino] = f.kinder;
  const ids = f.phasen.map((p) => p.id);
  // Ein Wert je Phase; ausgelassene übernehmen den vorherigen
  const werte = (...w) => Object.fromEntries(w.map((x, i) => [ids[i], x]).filter(([, x]) => x != null));

  const setze = (x, betraege, mehr = {}) => Object.assign(x, { betraege: werte(...[betraege].flat()) }, mehr);
  const belege = (x, ...keys) => {
    const l = keys.map((k) => stellen[k]);
    x.beleg = [...new Set(l.map((s) => s.nr))].join('; ');
    const phase = Object.keys(x.betraege)[0];
    x.fundstellen = l.map(({ nr, seite, x: links, y, w, h }) => ({ pdf, datei, seite, phase, x: links, y, w, h, beleg: seite, nr, zitatSeite: seite, blatt: 0, zitat: nr }));
    if ('status' in x) x.status ||= 'belegt';
    return x;
  };
  const einkommen = (p, text, betraege) => {
    let x = p.einkommen.find((y) => y.text === text);
    if (!x) p.einkommen.push(x = neuerPosten(text));
    return setze(x, betraege);
  };
  const bedarf = (p, text, betraege, mehr) => {
    let x = p.bedarf.find((y) => y.text === text);
    if (!x) p.bedarf.push(x = neuePosition(text));
    return setze(x, betraege, mehr);
  };
  const LOHN = 'Nettolohn inkl. Anteil 13. Monatslohn';
  const { lohnM, mieteM, kvgM, vvgM, wegM, ertrag, mieteS, kvgS, vvgS1, vvgS2, kvgL, vvgL, kvgN, kita, hort, zulageL, zulageN, gesundheit, wegS } = Object.fromEntries(Object.entries(stellen).map(([k, s]) => [k, s.betrag]));

  // Kläger
  belege(einkommen(v, LOHN, `${lohnM}/12`), 'lohnM', 'bonus');
  belege(einkommen(v, 'Nettoertrag der Liegenschaft', `${ertrag}/12`), 'ertrag');
  v.wuerdigungEinkommen = "Der Nettolohn 2025 enthält einen Bonus von brutto Fr. 9'000.--. Der Bonus schwankte in den letzten drei Jahren zwischen Fr. 6'000.-- und Fr. 12'000.-- und betrug im Durchschnitt ebenfalls Fr. 9'000.--. Der Nettolohn 2025 ist deshalb repräsentativ, auch wenn auf den Bonus kein Anspruch besteht. Hinzu kommt der Ertrag der geerbten Wohnung nach Abzug von Zinsen und Unterhalt.";
  belege(bedarf(v, 'Wohnkosten', [mieteM, null, '2000'], { status: 'bestritten', wuerdigung: "Für eine Einzelperson ist eine 4½-Zimmer-Wohnung für Fr. 2'680.-- zu teuer, auch wenn die Kinder regelmässig zu Besuch sind. Bis zum ersten Kündigungstermin Ende Juni 2026 ist der tatsächliche Mietzins anzurechnen, danach ein angemessener von Fr. 2'000.--. Der Parkplatz ist nicht zu berücksichtigen, weil der Kläger mit dem Zug zur Arbeit fährt." }), 'mieteM');
  belege(bedarf(v, 'Krankenkasse (KVG)', kvgM), 'kvgM');
  belege(bedarf(v, 'Zusatzversicherung (VVG)', vvgM), 'vvgM');
  belege(bedarf(v, 'Arbeitsweg', `${wegM}/12`), 'wegM');
  bedarf(v, 'Auswärtige Verpflegung', '200', { status: 'anerkannt', herleitung: '20 Arbeitstage zu Fr. 10.--' });
  bedarf(v, 'Kommunikations- und Versicherungspauschale', '150', { status: 'pauschale' });

  // Beklagte: Lohn ohne die mitausbezahlten Familienzulagen, vom Juli bis Dezember 2026 Krankentaggeld
  belege(einkommen(m, LOHN, ['35400/12', null, '0', '35400/12']), 'lohnS');
  belege(einkommen(m, 'Ersatzeinkommen', [null, null, '31937.50/12', '0']), 'taggeld');
  m.wuerdigungEinkommen = "Vom Nettolohn gemäss Lohnausweis von Fr. 40'560.-- sind die darin enthaltenen Familienzulagen von Fr. 5'160.-- abzuziehen, weil sie den Kindern anzurechnen sind. Von Juli bis Dezember 2026 tritt das Krankentaggeld an die Stelle des Lohnes. Da die Auszahlung je nach Monatslänge schwankt, ist auf den Jahresdurchschnitt abzustellen (365 Taggelder zu Fr. 87.50, geteilt durch zwölf). Gemäss Arztzeugnis (bekl.Bel. 10) ist die Beklagte ab Januar 2027 voraussichtlich wieder im bisherigen Pensum arbeitsfähig.";
  belege(bedarf(m, 'Wohnkosten', mieteS), 'mieteS');
  belege(bedarf(m, 'Krankenkasse (KVG)', kvgS), 'kvgS');
  belege(bedarf(m, 'Zusatzversicherung (VVG)', (Number(vvgS1) + Number(vvgS2)).toFixed(2)), 'vvgS1', 'vvgS2');
  belege(bedarf(m, 'Arbeitsweg', [`${wegS}/12`, null, '0', `${wegS}/12`], { wuerdigung: 'Während der Arbeitsunfähigkeit fallen keine Kosten für den Arbeitsweg an.' }), 'wegS');
  belege(bedarf(m, 'Gesundheitskosten', `${gesundheit}/12`, { wuerdigung: 'Die Kosten fallen wegen einer Dauerbehandlung jedes Jahr an und sind ungedeckt.' }), 'gesundheit');
  bedarf(m, 'Kommunikations- und Versicherungspauschale', '150', { status: 'pauschale' });

  // Kinder
  const pauschale = (k) => k.bedarf.push({ ...neuePosition('Kommunikations- und Versicherungspauschale', 'pauschale'), betraege: werte('50'), status: 'pauschale' });
  for (const k of f.kinder) bedarf(k, 'Wohnkostenanteil', '310', { herleitung: 'je ein Sechstel der Wohnkosten der Beklagten' });
  belege(einkommen(lena, 'Familienzulagen', zulageL), 'zulageL');
  belege(bedarf(lena, 'Krankenkasse (KVG)', kvgL), 'kvgL');
  belege(bedarf(lena, 'Fremdbetreuung', hort), 'hort');
  belege(bedarf(lena, 'Zusatzversicherung (VVG)', vvgL), 'vvgL');
  pauschale(lena);
  belege(einkommen(nino, 'Familienzulagen', zulageN), 'zulageN');
  belege(bedarf(nino, 'Krankenkasse (KVG)', kvgN), 'kvgN');
  belege(bedarf(nino, 'Fremdbetreuung', String(kita - 96), { status: 'bestritten', wuerdigung: `Vom Rechnungsbetrag von Fr. ${kita}.-- ist die Verpflegung von Fr. 96.-- abzuziehen, die bereits im Grundbetrag enthalten ist. Der Platz ist auch während der Krankheit der Beklagten beizubehalten, weil sie danach wieder arbeitet.` }), 'kita');
  pauschale(nino);

  m.betreuungsbedingt = werte('ja', null, 'hoechstens', 'ja');
  m.hoechstens = werte(null, null, '630');
  m.mankoGrund = werte('Sie arbeitet 40 % und betreut daneben die Kinder, von denen das jüngere noch nicht eingeschult ist.', null, 'Ihr Einkommen ist wegen der Krankheit tiefer als vorher. Betreuungsbedingt ist das Manko nur so weit, wie es schon mit dem Lohn für das Pensum von 40 % bestanden hätte, gerundet.', 'Sie arbeitet wieder 40 % und betreut daneben die Kinder.');

  const kuerzung = (k, betrag) => ({ id: `a${k}`, phase: ids[0], art: 'ueberschussanteil', kind: k, betrag, grund: 'Das entspricht rund der Hälfte, weil der Kläger die Kinder in den ersten drei Monaten an zusätzlichen Tagen betreute und dabei einen Teil ihrer Freizeitkosten selbst trug' });
  f.anpassungen = [
    kuerzung('k1', '205'), kuerzung('k2', '205'),
    { id: 'a3', phase: ids[2], art: 'ehegattenunterhalt_hoechstens', kind: '', betrag: '1000', grund: 'Mehr ist für diese Phase nicht beantragt (Dispositionsmaxime)' },
  ];
  Object.assign(f.wuerdigung, {
    obhut: 'Die Obhut der Mutter ist unbestritten.',
    ueberschuss: "Der Überschuss ist nach grossen und kleinen Köpfen zu verteilen. Die Einzahlungen des Klägers in die Säule 3a von Fr. 4'800.-- pro Jahr (kläg.Bel. 8) sind nicht als Sparquote abzuziehen, weil die Mehrkosten der getrennten Haushalte die frühere Sparquote aufbrauchen.",
  });
  f.geleistet = { aktiv: true, von: 'e1', betrag: '38500', zeitraum: 'von Januar bis November 2026' };

  // Steuern: die Schlussrechnung 2025 (kläg.Bel. 7) betrifft noch beide Ehegatten, deshalb Schätzung
  Object.assign(v.steuer, { gemeinde: 'Luzern' });
  Object.assign(m.steuer, { gemeinde: 'Luzern' });
  const { fall } = zuFall(f);
  uebernimmSteuern(f, fall, schaetze(f, fall));
  return f;
}
