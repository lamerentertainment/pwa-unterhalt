// Unterhalt einer Phase nach der zweistufig-konkreten Methode mit Überschussverteilung
// (BGE 147 III 265 E. 7). Regeln und Fundstellen: docs/rechenregeln.md. Beträge in Rappen.
//
// Eingabe:
//   zivilstand  'verheiratet' | 'geschieden' | 'unverheiratet'
//   ehegattenunterhalt  true, wenn (nach)ehelicher Unterhalt zu prüfen ist
//   eltern   genau zwei: { id, einkommen, bedarf, sparquote?, mankoBetreuungsbedingt? }
//            mankoBetreuungsbedingt: true | false | Höchstbetrag
//   kinder   { id, einkommen, bedarf, obhut, betreuung?, volljaehrig?, bezug? }
//            obhut: id des Elternteils | 'alternierend'; betreuung: { [elternId]: Prozent }
//            bezug: { [elternId]: Teil des Einkommens, der diesem Elternteil ausgerichtet wird }, wirkt nur bei alternierender Obhut
//   anpassungen  Ermessensentscheide, immer mit `grund`:
//            { art: 'ueberschussanteil', kind, betrag }
//            { art: 'barunterhalt', kind, betrag }          zu zahlender Betrag
//            { art: 'ehegattenunterhalt_hoechstens', betrag }
import { MATRIX_MINDESTANTEIL, RUNDUNG } from '../einstellungen.js';
import { VOLL, bedarfBis, pruefePositionen } from './bedarf.js';
import { rund, summe, text } from './geld.js';

const ALTERNIEREND = 'alternierend';
const ANPASSUNGEN = ['ueberschussanteil', 'barunterhalt', 'ehegattenunterhalt_hoechstens'];
const plus = (x) => Math.max(0, x);
const r5 = (x) => rund(x, RUNDUNG.zwischenbetrag);
const proId = (liste, f) => Object.fromEntries(liste.map((p) => [p.id, f(p)]));

// Betrag im Verhältnis der Gewichte aufteilen; der letzte Anteil nimmt den Rundungsrest.
function verteile(betrag, gewichte) {
  const total = summe(gewichte);
  if (total <= 0) return gewichte.map(() => 0);
  let rest = betrag;
  const letzter = gewichte.findLastIndex((g) => g > 0);
  return gewichte.map((g, i) => {
    const teil = i === letzter ? rest : Math.min(rest, Math.round((betrag * g) / total));
    rest -= teil;
    return teil;
  });
}

function pruefe(e) {
  if (!['verheiratet', 'geschieden', 'unverheiratet'].includes(e.zivilstand)) throw new Error('Zivilstand fehlt');
  if (e.eltern.length !== 2) throw new Error('Genau zwei Elternteile erwartet');
  if (e.zivilstand === 'unverheiratet' && e.ehegattenunterhalt) throw new Error('Unverheiratete haben keinen Ehegattenunterhalt');
  const eltern = e.eltern.map((p) => p.id);
  if (new Set([...eltern, ...e.kinder.map((k) => k.id)]).size !== 2 + e.kinder.length) throw new Error('Kennungen müssen eindeutig sein');
  for (const p of [...e.eltern, ...e.kinder]) {
    if (!Number.isInteger(p.einkommen) || p.einkommen < 0) throw new Error(`${p.id}: Einkommen in ganzen Rappen erwartet`);
    pruefePositionen(p, eltern);
  }
  for (const k of e.kinder) {
    const bezug = Object.entries(k.bezug ?? {});
    if (bezug.some(([id, x]) => !eltern.includes(id) || !Number.isInteger(x) || x < 0) || summe(bezug, ([, x]) => x) > k.einkommen) throw new Error(`${k.id}: Bezug der Einkünfte ungültig`);
    if (k.volljaehrig) continue;
    if (k.obhut !== ALTERNIEREND && !eltern.includes(k.obhut)) throw new Error(`${k.id}: Obhut fehlt`);
    if (k.obhut !== ALTERNIEREND) continue;
    const anteile = eltern.map((id) => k.betreuung?.[id]);
    if (anteile.some((a) => !(a > 0)) || summe(anteile) !== 100) throw new Error(`${k.id}: Betreuungsanteile müssen 100 % ergeben`);
    if (k.bedarf.some((p) => !p.bei)) throw new Error(`${k.id}: bei alternierender Obhut braucht jede Position «bei»`);
  }
  for (const a of e.anpassungen ?? []) {
    if (!ANPASSUNGEN.includes(a.art)) throw new Error(`Unbekannte Anpassung ${a.art}`);
    if (!a.grund?.trim()) throw new Error(`Anpassung «${a.art}» braucht eine Begründung`);
    if (!Number.isInteger(a.betrag) || a.betrag < 0) throw new Error(`Anpassung «${a.art}»: Betrag in ganzen Rappen erwartet`);
    const kind = e.kinder.find((k) => k.id === a.kind);
    if (a.art !== 'ehegattenunterhalt_hoechstens' && (!kind || kind.volljaehrig)) throw new Error(`Anpassung «${a.art}»: minderjähriges Kind fehlt`);
  }
}

// Bedarf einer einzelnen Etappe, soweit er bei Aufstockung bis `stufe` und `teil` gedeckt ist.
const etappe = (person, art, stufe, teil = 0) => (stufe < 0 ? 0 : bedarfBis(person, stufe, teil, (x) => x.stufe === 'fam' && x.etappe === art));

// Der Teil eines Mankos, den der andere Elternteil über Betreuungsunterhalt tragen muss.
// `ohne`: Teil des Mankos, der nicht dazugehört (Vorsorge, Steuern auf dem Ehegattenunterhalt).
function betreuungsteil(elternteil, manko, ohne = 0) {
  const b = elternteil.mankoBetreuungsbedingt;
  const basis = plus(manko - ohne);
  return typeof b === 'number' ? Math.min(b, basis) : b ? basis : 0;
}
// Dasselbe für eine Stufe des Existenzminimums, ohne Steueranteil des Ehegattenunterhalts
export const betreuungsbedarf = (p, stufe, teil = 0) => betreuungsteil(p, plus(bedarfBis(p, stufe, teil) - p.einkommen), etappe(p, 'vorsorge', stufe, teil));

// Wie weit reichen die Mittel? Ergibt den gedeckten Bedarf je Person.
function deckung(e, minderjaehrige) {
  const netto = (k, stufe, teil) => plus(bedarfBis(k, stufe, teil) - k.einkommen);
  const saldo = (stufe, teil = 0) =>
    summe(e.eltern, (p) => {
      const d = p.einkommen - bedarfBis(p, stufe, teil);
      return d >= 0 ? d : e.ehegattenunterhalt ? d : -betreuungsbedarf(p, stufe, teil);
    }) - summe(minderjaehrige, (k) => netto(k, stufe, teil));

  if (saldo(0) >= 0) {
    let stufe = 0;
    while (stufe < VOLL && saldo(stufe + 1) >= 0) stufe += 1;
    let teil = 0;
    if (stufe < VOLL) {
      // Reicht es nicht für die ganze Etappe, wird sie allseits zum gleichen Anteil gedeckt.
      for (let schritt = 0.5; schritt > 1e-7; schritt /= 2) if (saldo(stufe, teil + schritt) >= 0) teil += schritt;
    }
    return {
      stufe,
      teil,
      eltern: proId(e.eltern, (p) => bedarfBis(p, stufe, teil)),
      kinder: proId(minderjaehrige, (k) => netto(k, stufe, teil)),
      fehlbetrag: { bar: proId(minderjaehrige, () => 0), betreuung: 0, betreuungVon: proId(e.eltern, () => 0), ehegatte: 0 },
    };
  }

  // Mangelfall: eigenes Existenzminimum, dann Barunterhalt, Betreuungsunterhalt, Ehegatte.
  let mittel = summe(e.eltern, (p) => plus(p.einkommen - bedarfBis(p, 0)));
  const nimm = (betrag) => {
    const x = Math.min(betrag, mittel);
    mittel -= x;
    return x;
  };
  const noetig = minderjaehrige.map((k) => netto(k, 0));
  const kinder = verteile(nimm(summe(noetig)), noetig);
  const eltern = proId(e.eltern, (p) => bedarfBis(p, 0));
  const fehlbetrag = {
    bar: Object.fromEntries(minderjaehrige.map((k, i) => [k.id, noetig[i] - kinder[i]])),
    betreuung: 0,
    betreuungVon: proId(e.eltern, () => 0),
    ehegatte: 0,
  };
  for (const p of e.eltern) {
    const manko = plus(eltern[p.id] - p.einkommen);
    if (!manko) continue;
    const bu = betreuungsteil(p, manko);
    const ehe = e.ehegattenunterhalt ? manko - bu : 0;
    const buGedeckt = nimm(bu);
    const eheGedeckt = nimm(ehe);
    fehlbetrag.betreuung += bu - buGedeckt;
    fehlbetrag.betreuungVon[p.id] = bu - buGedeckt;
    fehlbetrag.ehegatte += ehe - eheGedeckt;
    eltern[p.id] = p.einkommen + buGedeckt + eheGedeckt;
  }
  return {
    stufe: -1, teil: 0, eltern, fehlbetrag,
    kinder: Object.fromEntries(minderjaehrige.map((k, i) => [k.id, kinder[i]])),
  };
}

export function berechnePhase(e) {
  pruefe(e);
  const hinweise = [];
  const hinweis = (art, t) => hinweise.push({ art, text: t });
  const anpassung = (art, kind) => (e.anpassungen ?? []).find((a) => a.art === art && a.kind === kind);
  const [A, B] = e.eltern;
  const anderer = (id) => (id === A.id ? B : A);
  const minderjaehrige = e.kinder.filter((k) => !k.volljaehrig);
  const volljaehrige = e.kinder.filter((k) => k.volljaehrig);

  const d = deckung(e, minderjaehrige);
  const voll = d.stufe === VOLL;
  const kapazitaet = proId(e.eltern, (p) => plus(p.einkommen - d.eltern[p.id]));
  const manko = proId(e.eltern, (p) => plus(d.eltern[p.id] - p.einkommen));
  const betreuung = proId(e.eltern, (p) => (minderjaehrige.length ? betreuungsteil(p, manko[p.id], etappe(p, 'vorsorge', d.stufe, d.teil)) : 0));
  for (const p of e.eltern) {
    const ungedeckt = manko[p.id] - betreuung[p.id];
    if (!e.ehegattenunterhalt && ungedeckt > 0) {
      hinweis('manko_ohne_anspruch', `${p.id}: Manko von Fr. ${text(ungedeckt)} begründet keinen Anspruch und bleibt in der Überschussrechnung ausser Betracht.`);
    }
  }

  // --- Volljährigenunterhalt: nach dem familienrechtlichen Existenzminimum aller übrigen, vor dem Überschuss
  const verfuegbar = summe(e.eltern, (p) => kapazitaet[p.id] - betreuung[p.id] - (e.ehegattenunterhalt ? manko[p.id] - betreuung[p.id] : 0))
    - summe(Object.values(d.kinder));
  const vollNoetig = volljaehrige.map((k) => plus(bedarfBis(k, VOLL) - k.einkommen));
  const vollTotal = voll ? Math.min(plus(verfuegbar), summe(vollNoetig)) : 0;
  const vollGedeckt = verteile(vollTotal, vollNoetig);

  // --- Überschuss
  const obhuten = new Set(minderjaehrige.map((k) => k.obhut));
  const alleinObhut = obhuten.size === 1 && !obhuten.has(ALTERNIEREND) ? [...obhuten][0] : null;
  if (obhuten.size > 1) hinweis('gemischte_obhut', 'Die Kinder stehen unter verschiedener Obhut. Es wird eine Gesamtrechnung gemacht; die Verteilung ist besonders zu prüfen.');
  const nurPflichtiger = e.zivilstand === 'unverheiratet' && alleinObhut;
  const sparquote = proId(e.eltern, (p) => (voll ? p.sparquote ?? 0 : 0));
  let basis = 0;
  if (voll) {
    if (nurPflichtiger) {
      const p = anderer(alleinObhut).id;
      basis = kapazitaet[p] - summe(Object.values(d.kinder)) - betreuung[alleinObhut] - vollTotal - sparquote[p];
    } else {
      basis = verfuegbar - vollTotal - sparquote[A.id] - sparquote[B.id];
    }
  }
  const ueberschuss = plus(basis);
  if (basis < 0 && summe(Object.values(sparquote)) > 0) hinweis('sparquote', 'Die Sparquote übersteigt den Überschuss.');
  const koepfe = (nurPflichtiger ? 2 : 4) + minderjaehrige.length;
  const anteil = {};
  for (const p of e.eltern) anteil[p.id] = nurPflichtiger === p.id ? 0 : r5((ueberschuss * 2) / koepfe);
  const rechnerisch = {};
  for (const k of minderjaehrige) {
    rechnerisch[k.id] = r5(ueberschuss / koepfe);
    anteil[k.id] = anpassung('ueberschussanteil', k.id)?.betrag ?? rechnerisch[k.id];
  }

  // --- Barunterhalt: wer trägt wie viel, was ist zu überweisen?
  const ziel = (p) => d.eltern[p.id] + anteil[p.id] + sparquote[p.id];

  // --- Steuern auf dem Ehegattenunterhalt gehören nicht in den Betreuungsunterhalt. Ihr Anteil entspricht dem Verhältnis des
  // Ehegattenunterhalts zu eigenem Einkommen, Betreuungs- und Ehegattenunterhalt. Weil sich beide bedingen, wird wiederholt gerechnet.
  const ausgeschieden = proId(e.eltern, (p) => ({ vorsorge: betreuung[p.id] ? etappe(p, 'vorsorge', d.stufe, d.teil) : 0, steuern: 0 }));
  if (e.ehegattenunterhalt) {
    const hoechstens = anpassung('ehegattenunterhalt_hoechstens')?.betrag ?? Infinity;
    for (const p of e.eltern) {
      const steuern = etappe(p, 'steuern', d.stufe, d.teil);
      if (!betreuung[p.id] || !steuern) continue;
      const { vorsorge } = ausgeschieden[p.id];
      let teil = 0;
      let bu = betreuung[p.id];
      for (let i = 0; i < 100; i += 1) {
        bu = betreuungsteil(p, manko[p.id], vorsorge + teil);
        const ehe = Math.min(plus(ziel(p) - p.einkommen - bu), hoechstens);
        teil = (steuern * ehe) / (p.einkommen + bu + ehe);
      }
      betreuung[p.id] = Math.round(bu);
      ausgeschieden[p.id].steuern = Math.round(teil);
    }
  }
  // Liegt schon der eingegebene Höchstbetrag darunter, bestimmt er den Betreuungsunterhalt und nichts wird zusätzlich ausgeschieden.
  for (const p of e.eltern) if (betreuung[p.id] === p.mankoBetreuungsbedingt) ausgeschieden[p.id] = { vorsorge: 0, steuern: 0 };
  const leistung = proId(e.eltern, (p) => (nurPflichtiger ? kapazitaet[p.id] : plus(p.einkommen - ziel(p))));
  if (leistung[A.id] + leistung[B.id] === 0) Object.assign(leistung, kapazitaet);

  const bar = minderjaehrige.map((k) => {
    const anspruch = d.kinder[k.id] + anteil[k.id];
    let quoteA;
    if (k.obhut !== ALTERNIEREND) quoteA = k.obhut === A.id ? 0 : 1;
    else {
      const a = leistung[A.id] * k.betreuung[B.id];
      const b = leistung[B.id] * k.betreuung[A.id];
      quoteA = a + b > 0 ? a / (a + b) : 0.5;
      if (RUNDUNG.matrixAufGanzeProzent) quoteA = Math.round(quoteA * 100) / 100;
    }
    const traegtA = Math.round(anspruch * quoteA);
    return { kind: k, anspruch, matrix: k.obhut === ALTERNIEREND && k.betreuung[A.id] !== k.betreuung[B.id] && leistung[A.id] > 0 && leistung[B.id] > 0, quote: { [A.id]: quoteA, [B.id]: 1 - quoteA }, traegt: { [A.id]: traegtA, [B.id]: anspruch - traegtA } };
  });
  // Wo die Matrix keine brauchbaren Ergebnisse liefert, ist der Barunterhalt nach Ermessen zu bestimmen.
  for (const { kind: k, quote } of bar.filter((b) => b.matrix && !anpassung('barunterhalt', b.kind.id))) {
    const haupt = k.betreuung[A.id] > k.betreuung[B.id] ? A.id : B.id;
    const gruende = [];
    if (leistung[haupt] > leistung[anderer(haupt).id]) gruende.push(`${haupt} betreut mehr und ist zugleich leistungsfähiger`);
    const klein = e.eltern.find((p) => quote[p.id] < MATRIX_MINDESTANTEIL);
    if (klein) gruende.push(`auf ${klein.id} entfielen nur ${Math.round(quote[klein.id] * 100)} % des Barunterhalts`);
    if (gruende.length) hinweis('matrix_ungeeignet', `${k.id}: Die Aufteilung nach der Matrix ist hier besonders zu prüfen, denn ${gruende.join(', und ')}. Allenfalls ist der Barunterhalt mit einer Anpassung nach Ermessen festzusetzen (BGE 147 III 265 E. 5.5).`);
  }
  // Niemand trägt mehr, als über dem eigenen Existenzminimum bleibt; den Rest trägt der andere, soweit er kann.
  for (const p of e.eltern) {
    const soll = bar.map((b) => b.traegt[p.id]);
    const zuViel = summe(soll) - kapazitaet[p.id];
    if (zuViel <= 0) continue;
    const o = anderer(p.id);
    const frei = plus(kapazitaet[o.id] - summe(bar, (b) => b.traegt[o.id]));
    const verschoben = verteile(Math.min(zuViel, frei), soll);
    const verloren = verteile(zuViel - Math.min(zuViel, frei), soll);
    bar.forEach((b, i) => {
      b.traegt[p.id] -= verschoben[i] + verloren[i];
      b.traegt[o.id] += verschoben[i];
    });
    hinweis('leistungsgrenze', `${p.id} kann den Barunterhalt nur im Umfang von Fr. ${text(kapazitaet[p.id])} tragen, sonst wäre das eigene Existenzminimum verletzt.`);
  }

  const kinder = bar.map(({ kind: k, anspruch, quote, traegt }) => {
    // Was beim Elternteil direkt anfällt, bezahlt er selbst.
    const ganz = bedarfBis(k, VOLL);
    const gedeckt = d.stufe < 0 ? d.kinder[k.id] + Math.min(k.einkommen, bedarfBis(k, 0)) : bedarfBis(k, d.stufe, d.teil);
    const direkt = proId(e.eltern, (p) => {
      const dort = bedarfBis(k, VOLL, 0, (x) => (x.bei ?? k.obhut) === p.id);
      const anteilDort = k.obhut === ALTERNIEREND ? (anteil[k.id] * k.betreuung[p.id]) / 100 : 0;
      return Math.round((ganz ? (dort * gedeckt) / ganz : 0) + anteilDort);
    });
    // Bei alternierender Obhut behält der Bezüger die Familienzulagen und deckt damit Kosten des Kindes (OGer AG ZSU.2025.208 E. 3.9).
    // Zählt nur, was den Bedarf mindert. Ohne Angabe gelten sie als beim Empfänger des Beitrags bezogen.
    const angerechnet = k.einkommen ? (gedeckt - d.kinder[k.id]) / k.einkommen : 0;
    const bezogen = proId(e.eltern, (p) => (k.obhut === ALTERNIEREND ? Math.round((k.bezug?.[p.id] ?? 0) * angerechnet) : 0));
    if (k.obhut === ALTERNIEREND && k.einkommen > summe(Object.values(k.bezug ?? {}))) {
      hinweis('bezug_offen', `${k.id}: Bei den Einkünften des Kindes (Familienzulagen) fehlt die Angabe, welcher Elternteil sie bezieht. Gerechnet ist, wie wenn sie dem Empfänger des Barunterhalts ausgerichtet würden.`);
    }
    let von;
    let betrag;
    if (k.obhut !== ALTERNIEREND) {
      von = anderer(k.obhut).id;
      betrag = plus(traegt[von] - direkt[von]);
    } else {
      const saldoA = traegt[A.id] - direkt[A.id] + bezogen[A.id];
      const saldoB = traegt[B.id] - direkt[B.id] + bezogen[B.id];
      von = saldoA >= saldoB ? A.id : B.id;
      betrag = plus(Math.max(saldoA, saldoB));
    }
    const gerechnet = betrag;
    const a = anpassung('barunterhalt', k.id);
    if (a) {
      const eigen = a.betrag + direkt[von] - bezogen[von];
      if (eigen > kapazitaet[von]) hinweis('eingriff_existenzminimum', `Der angepasste Barunterhalt für ${k.id} greift in das Existenzminimum von ${von} ein.`);
      betrag = a.betrag;
      traegt = { ...traegt, [von]: eigen, [anderer(von).id]: plus(anspruch - eigen) };
    }
    return {
      id: k.id, von, an: anderer(von).id, nettobedarf: d.kinder[k.id], rechnerischerUeberschussanteil: rechnerisch[k.id],
      ueberschussanteil: anteil[k.id], anspruch, quote, traegt, direkt, bezogen, gerechnet, barunterhalt: betrag,
      betreuungsunterhalt: 0, fehlbetrag: d.fehlbetrag.bar[k.id], fehlbetragBetreuung: 0,
    };
  });

  if (e.anpassungen?.some((a) => a.art === 'barunterhalt')) {
    for (const p of e.eltern) {
      const zuViel = summe(kinder, (k) => k.traegt[p.id]) - kapazitaet[p.id];
      if (zuViel > 0) hinweis('anpassung_ungedeckt', `Nach der Anpassung müsste ${p.id} Fr. ${text(zuViel)} mehr tragen, als über dem eigenen Existenzminimum bleibt. Der gebührende Unterhalt ist insoweit nicht gesichert.`);
    }
  }

  // --- Betreuungsunterhalt und (nach)ehelicher Unterhalt
  const rest = proId(e.eltern, (p) => kapazitaet[p.id] - summe(kinder, (k) => k.traegt[p.id]));
  let ehegatte = null;
  for (const p of e.eltern) {
    const o = anderer(p.id);
    const bu = Math.min(betreuung[p.id], plus(rest[o.id]));
    // Gleichmässig auf die Kinder, die p betreut
    const betreut = kinder.filter((_, i) => [p.id, ALTERNIEREND].includes(minderjaehrige[i].obhut));
    verteile(d.fehlbetrag.betreuungVon[p.id], betreut.map(() => 1)).forEach((x, i) => { betreut[i].fehlbetragBetreuung += x; });
    if (bu > 0) {
      if (!betreut.length) throw new Error(`${p.id}: betreuungsbedingtes Manko ohne betreutes Kind`);
      verteile(bu, betreut.map(() => 1)).forEach((x, i) => {
        if (betreut[i].an !== p.id && betreut[i].barunterhalt > 0) hinweis('gegenlaeufig', `${betreut[i].id}: Bar- und Betreuungsunterhalt laufen in entgegengesetzter Richtung.`);
        betreut[i].betreuungsunterhalt = x;
        betreut[i].betreuungsunterhaltAn = p.id;
      });
      rest[o.id] -= bu;
    }
    if (!e.ehegattenunterhalt) continue;
    const anspruch = plus(ziel(p) - p.einkommen - betreuung[p.id]);
    if (anspruch === 0) continue;
    const gerechnet = Math.min(anspruch, plus(rest[o.id]));
    const a = anpassung('ehegattenunterhalt_hoechstens');
    const betrag = Math.min(gerechnet, a?.betrag ?? Infinity);
    ehegatte = { von: o.id, an: p.id, manko: manko[p.id] - betreuung[p.id], ueberschussanteil: anteil[p.id], anspruch, gerechnet, betrag };
    rest[o.id] -= betrag;
  }

  // --- Volljährige: im Verhältnis der verbleibenden Leistungsfähigkeit
  const erwachsene = volljaehrige.map((k, i) => ({ id: k.id, nettobedarf: vollNoetig[i], gedeckt: vollGedeckt[i], ungedeckt: vollNoetig[i] - vollGedeckt[i] }));
  const gewicht = e.eltern.map((p) => plus(rest[p.id]));
  erwachsene.forEach((k) => {
    const [a, b] = verteile(k.gedeckt, gewicht);
    k.traegt = { [A.id]: a, [B.id]: b };
  });
  for (const p of e.eltern) rest[p.id] -= summe(erwachsene, (k) => k.traegt[p.id]);

  // --- Ermessensstellen sichtbar machen
  const mangel = summe(Object.values(d.fehlbetrag.bar)) + d.fehlbetrag.betreuung;
  if (mangel > 0) hinweis('mankofall', `Der gebührende Unterhalt der Kinder ist im Umfang von Fr. ${text(mangel)} nicht gedeckt; der Fehlbetrag ist im Entscheid festzuhalten (Art. 287a lit. c ZGB, Art. 301a lit. c ZPO).`);
  else if (!voll) hinweis('enge_verhaeltnisse', 'Das familienrechtliche Existenzminimum ist nicht vollständig gedeckt; eine Etappe wurde anteilig aufgefüllt (Ermessen).');
  if (alleinObhut && voll) {
    const p = anderer(alleinObhut).id;
    if (rest[alleinObhut] > plus(rest[p])) {
      hinweis('beteiligung_obhutsinhaber', `${alleinObhut} hat die Obhut und verfügt nach dieser Rechnung über Fr. ${text(rest[alleinObhut])}, ${p} über Fr. ${text(plus(rest[p]))}. Zu prüfen ist, ob sich ${alleinObhut} am Barunterhalt beteiligt (BGE 147 III 265 E. 8.1).`);
    }
  }
  if (ueberschuss > 0) hinweis('ueberschuss_begruenden', 'Die Verteilung nach grossen und kleinen Köpfen ist zu begründen, auch wenn nicht davon abgewichen wird (BGE 147 III 265 E. 7.3).');

  const beitrag = (x) => rund(x, RUNDUNG.beitrag);
  return {
    stufe: d.stufe < 0 ? 'mangel' : voll ? 'familienrechtlich' : 'teilweise',
    ueberschuss,
    ueberschussbasis: nurPflichtiger ? 'pflichtiger' : 'familie',
    eltern: proId(e.eltern, (p) => ({ einkommen: p.einkommen, bedarf: bedarfBis(p, VOLL), gedeckterBedarf: d.eltern[p.id], ueberschussanteil: anteil[p.id], leistungsfaehigkeit: leistung[p.id], ausgeschieden: ausgeschieden[p.id], verbleibt: rest[p.id] })),
    kinder,
    volljaehrige: erwachsene,
    ehegatte,
    fehlbetrag: d.fehlbetrag,
    beitraege: [
      ...kinder.map((k) => ({ fuer: k.id, von: k.von, an: k.an, bar: beitrag(k.barunterhalt), betreuung: beitrag(k.betreuungsunterhalt), ...(k.betreuungsunterhaltAn && { betreuungAn: k.betreuungsunterhaltAn }) })),
      ...(ehegatte ? [{ fuer: ehegatte.an, von: ehegatte.von, an: ehegatte.an, ehegatte: beitrag(ehegatte.betrag) }] : []),
    ],
    hinweise,
    anpassungen: e.anpassungen ?? [],
  };
}
