// Steuerschätzung für alle Phasen eines Falls. Steuern und Unterhalt hängen voneinander ab; gerechnet
// wird deshalb wiederholt, bis sich die Steuern nicht mehr ändern. Regeln und Annahmen: docs/steuern.md.
import { berechneFall } from '../fall.js';
import { steueranteilKind } from '../rechnen/bedarf.js';
import { STEUERJAHRE } from './daten.js';
import { EINHEITEN } from './gemeinden.js';
import { berechneSteuern } from './tarif.js';

export const KONFESSIONEN = [
  { id: 'rk', text: 'römisch-katholisch' }, { id: 'ref', text: 'evangelisch-reformiert' },
  { id: 'ck', text: 'christkatholisch' }, { id: 'andere', text: 'andere oder keine' },
];
const naechstes = (jahr, vorhanden) => vorhanden.reduce((a, b) => (Math.abs(b - jahr) < Math.abs(a - jahr) ? b : a));
export const steuerjahr = (jahr) => naechstes(jahr, Object.keys(STEUERJAHRE).map(Number));

// { einheiten, jahr } oder null, wenn die Gemeinde unbekannt ist
export function einheitenVon({ gemeinde, konfession }, jahr) {
  const j = naechstes(jahr, Object.keys(EINHEITEN).map(Number));
  const w = EINHEITEN[j][gemeinde];
  return w ? { einheiten: w[KONFESSIONEN.findIndex((k) => k.id === (konfession || 'andere'))], jahr: j } : null;
}

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const LOHN = /lohn|bonus|gratifikation|salar|gehalt|erwerb|verdienst|provision/;
const KEIN_LOHN = /selbstandig|ersatz|taggeld|rente/;
const istLohn = (x) => LOHN.test(norm(x.text)) && !(KEIN_LOHN.test(norm(x.text)) && !/unselbstandig/.test(norm(x.text)));
// Erwerbseinkommen versteuert das Kind selbst (BGE 147 III 457 E. 4.2.3.5)
const kindErwerb = (x) => /lohn|erwerb|verdienst|lehrling|praktik/.test(norm(x.text));
const jahr12 = (posten) => (posten.reduce((a, x) => a + x.betrag, 0) * 12) / 100;
const istSteuer = (x) => x.etappe === 'steuern';
const RUNDUNG = 100; // ganze Franken im Monat
const rund = (rappen) => Math.round(rappen / RUNDUNG) * RUNDUNG;

// Wer versteuert was, wer erhält welchen Abzug? angaben[id] = { einheiten, einkuenfte, abzuege, familientarif }
// `empfang` hält fest, welcher Elternteil bei alternierender Obhut als Empfänger der Kinderalimente gilt; mit `fest` bleibt es dabei.
function eingaben(fall, p, jahr, angaben, empfang, fest) {
  const { phase, ergebnis } = p;
  const [A, B] = fall.eltern.map((e) => e.id);
  const anderer = (id) => (id === A ? B : A);
  const roh = Object.fromEntries([A, B].map((id) => {
    const e = phase.eltern[id];
    const lohn = jahr12(e.einkommen.filter(istLohn));
    const posten = (re) => jahr12(e.bedarf.filter((x) => re.test(norm(x.text))));
    return [id, {
      id, lohn, eigene: jahr12(e.einkommen) + (angaben[id]?.einkuenfte ?? 0), fahrkosten: posten(/arbeitsweg|fahrkosten/), verpflegung: posten(/verpflegung/),
      unterhalt: 0, erhalten: 0, kindEinkuenfte: {}, kinder: [], haushalt: 0,
    }];
  }));
  const zahle = (von, an, rappen, kind) => {
    const x = (rappen * 12) / 100;
    roh[von].unterhalt += x;
    roh[an].erhalten += x;
    if (kind) roh[an].kindEinkuenfte[kind] = (roh[an].kindEinkuenfte[kind] ?? 0) + x;
  };
  if (ergebnis.ehegatte) zahle(ergebnis.ehegatte.von, ergebnis.ehegatte.an, ergebnis.ehegatte.betrag);

  for (const { id, geboren } of fall.kinder) {
    const k = phase.kinder[id];
    if (!k) continue;
    const einkuenfte = jahr12(k.einkommen.filter((x) => !kindErwerb(x)));
    const abzug = (wer, anteil, mehr = {}) => { if (anteil) roh[wer].kinder.push({ id, abzug: anteil, eigenbetreuung: 0, fremdbetreuung: 0, anteil: 0, ...mehr }); };
    if (k.volljaehrig) {
      // Beiträge an Volljährige sind weder abziehbar noch vom Elternteil zu versteuern
      const t = ergebnis.volljaehrige.find((x) => x.id === id).traegt;
      abzug(t[A] >= t[B] ? A : B, 1);
      continue;
    }
    const u = ergebnis.kinder.find((x) => x.id === id);
    if (u.barunterhalt) zahle(u.von, u.an, u.barunterhalt, id);
    if (u.betreuungsunterhalt) zahle(anderer(u.betreuungsunterhaltAn), u.betreuungsunterhaltAn, u.betreuungsunterhalt);
    const alternierend = k.obhut === 'alternierend';
    let bezahlt = u.barunterhalt + u.betreuungsunterhalt > 0;
    let haupt = k.obhut;
    if (alternierend) {
      if (bezahlt && !fest) empfang[id] = u.barunterhalt ? u.an : u.betreuungsunterhaltAn;
      if (fest && empfang[id]) bezahlt = true;
      if (bezahlt) haupt = empfang[id] ?? (u.barunterhalt ? u.an : u.betreuungsunterhaltAn);
      else if (k.betreuung[A] !== k.betreuung[B]) haupt = k.betreuung[A] > k.betreuung[B] ? A : B;
      else haupt = roh[A].eigene >= roh[B].eigene ? A : B;
    }
    roh[haupt].haushalt += 1;
    delete roh[anderer(haupt)].kindEinkuenfte[id];
    // Familienzulagen versteuert, wer sie bezieht; bei alleiniger Obhut werden sie weitergeleitet
    const beimAnderen = alternierend ? jahr12(k.einkommen.filter((x) => !kindErwerb(x) && x.bezug === anderer(haupt))) : 0;
    roh[anderer(haupt)].erhalten += beimAnderen;
    if (einkuenfte > beimAnderen) {
      roh[haupt].erhalten += einkuenfte - beimAnderen;
      roh[haupt].kindEinkuenfte[id] = (roh[haupt].kindEinkuenfte[id] ?? 0) + einkuenfte - beimAnderen;
    }
    // Massgebend sind die Verhältnisse am Ende des Steuerjahres
    const unter14 = !geboren || `${Number(geboren.slice(0, 4)) + 14}${geboren.slice(4)}` > `${jahr}-12-31`;
    for (const wer of [A, B]) {
      const betreut = alternierend || k.obhut === wer;
      const fremd = jahr12(k.bedarf.filter((x) => /betreuung|\bkita\b|\bhort\b|mittagstisch/.test(norm(x.text)) && (x.bei ?? k.obhut) === wer));
      const anteil = bezahlt ? (wer === haupt ? 1 : 0) : 0.5;
      const mehr = betreut && unter14 ? { eigenbetreuung: alternierend ? 0.5 : 1, fremdbetreuung: fremd, anteil: alternierend ? 0.5 : 1 } : {};
      if (anteil || betreut) roh[wer].kinder.push({ id, abzug: anteil, eigenbetreuung: 0, fremdbetreuung: 0, anteil: 0, ...mehr });
    }
  }
  return roh;
}

function schaetzePhase(fall, p, angaben, empfang, fest) {
  const jahr = Number(p.ab.slice(0, 4));
  const tarifjahr = steuerjahr(jahr);
  const roh = eingaben(fall, p, jahr, angaben, empfang, fest);
  const eltern = {};
  const anteile = {};
  for (const { id } of fall.eltern) {
    const a = angaben[id];
    if (!a?.einheiten) continue;
    const r = roh[id];
    const einkuenfte = r.eigene + r.erhalten;
    const familie = a.familientarif === 'ja' || (a.familientarif !== 'nein' && r.haushalt > 0);
    const volljaehrige = a.familientarif === 'ja' ? r.kinder.filter((k) => fall.kinder.some((x) => x.id === k.id && p.phase.kinder[x.id]?.volljaehrig)).length : 0;
    const s = berechneSteuern({
      jahr: tarifjahr, einheiten: a.einheiten, familie, kinderImHaushalt: r.haushalt + volljaehrige, lohn: r.lohn, einkuenfte, fahrkosten: r.fahrkosten,
      verpflegung: r.verpflegung, unterhalt: r.unterhalt, weitereAbzuege: a.abzuege ?? 0, kinder: r.kinder,
    });
    const monat = (s.total * 100) / 12;
    let rest = rund(monat);
    for (const [kind, betrag] of Object.entries(r.kindEinkuenfte)) {
      const teil = rund(steueranteilKind({ einkuenfteKind: Math.round(betrag * 100), einkuenfteTotal: Math.round(einkuenfte * 100), steuer: Math.round(monat) }));
      anteile[kind] = { bei: id, betrag: Math.min(teil, rest), einkuenfte: betrag };
      rest -= anteile[kind].betrag;
    }
    eltern[id] = { ...s, einkuenfte, eigene: r.eigene, erhalten: r.erhalten, unterhalt: r.unterhalt, lohn: r.lohn, einheiten: a.einheiten, monat: rund(monat), anteil: rest };
  }
  return { jahr, tarifjahr, eltern, kinder: anteile };
}

// Steuern im Bedarf ersetzen (Volljährige: kein Steueranteil mehr); ohne Angaben zu einem Elternteil bleibt, was von Hand eingegeben ist
export function setzeEin(fall, schaetzungen) {
  const mit = (person, betrag, text, bei) => ({
    ...person, bedarf: [...person.bedarf.filter((x) => !istSteuer(x)), ...(betrag ? [{ text, betrag, stufe: 'fam', etappe: 'steuern', ...(bei && { bei }) }] : [])],
  });
  return {
    ...fall,
    phasen: fall.phasen.map((phase, i) => {
      const s = schaetzungen[i];
      const eltern = { ...phase.eltern };
      const kinder = { ...phase.kinder };
      for (const [id, x] of Object.entries(s.eltern)) eltern[id] = mit(eltern[id], x.anteil, 'Steuern');
      for (const [id, k] of Object.entries(kinder)) {
        const a = s.kinder[id];
        const geschaetzt = a || (k.obhut !== 'alternierend' && s.eltern[k.obhut]) || ((k.volljaehrig || k.obhut === 'alternierend') && fall.eltern.every((e) => s.eltern[e.id]));
        if (geschaetzt) kinder[id] = mit(k, a?.betrag ?? 0, 'Steueranteil', k.obhut === 'alternierend' ? a?.bei : undefined);
      }
      return { ...phase, eltern, kinder };
    }),
  };
}

// angaben: je Phase { [elternId]: { einheiten, einkuenfte?, abzuege?, familientarif? } }, Einkünfte und Abzüge in Franken pro Jahr
// Ergebnis je Phase: { jahr, tarifjahr, eltern: { [id]: Rechnung mit monat, anteil }, kinder: { [id]: { bei, betrag } }, stabil, festgelegt? }
export function schaetzeSteuern(fall, angaben) {
  let stand = angaben.map((a) => ({ kinder: {}, eltern: Object.fromEntries(fall.eltern.filter((e) => a[e.id]?.einheiten).map((e) => [e.id, { anteil: 0 }])) }));
  const abstand = (a, b) => Math.max(0, ...Object.keys(b.eltern).map((id) => Math.abs(a.eltern[id].anteil - b.eltern[id].anteil)),
    ...[...new Set([...Object.keys(a.kinder), ...Object.keys(b.kinder)])].map((id) => Math.abs((a.kinder[id]?.betrag ?? 0) - (b.kinder[id]?.betrag ?? 0))));
  const fertig = fall.phasen.map(() => false);
  const empfang = fall.phasen.map(() => ({}));
  let fest = false;
  for (let runde = 0; runde < 80 && fertig.includes(false); runde += 1) {
    const phasen = berechneFall(setzeEin(fall, stand));
    // Findet sich kein fester Wert, kippt meist die Zuordnung von Tarif und Kinderabzug mit einem kleinen Beitrag hin und her.
    // Dann wird sie festgehalten. Wenige Franken Unterschied entstehen schon durch das Abrunden auf 100 Franken.
    fest = runde >= 25;
    stand = phasen.map((p, i) => {
      if (fertig[i]) return stand[i];
      const neu = schaetzePhase(fall, p, angaben[i], empfang[i], fest);
      fertig[i] = runde !== 25 && abstand(stand[i], neu) <= (runde < 15 ? 0 : 3 * RUNDUNG);
      return { ...neu, ...(fest && Object.keys(empfang[i]).length && { festgelegt: [...new Set(Object.values(empfang[i]))] }) };
    });
  }
  return stand.map((s, i) => ({ ...s, stabil: fertig[i] }));
}
