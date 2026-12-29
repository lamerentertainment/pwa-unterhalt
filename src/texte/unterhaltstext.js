// Erwägungen und Dispositiv zum Unterhalt aus einem Fall (Aufbau: src/fall.js).
// Ergebnis: { phasen, erwaegungen: [Abschnitt], dispositiv: [[Block]], offen: [String], warnungen: [{ phase, art, text }] }
// Absätze und Zeilen tragen ihre `quelle`, siehe ausgabe.js. `quellen`: dieselben Schlüssel für die Ergebnisübersicht.
// Was das Gericht selbst würdigen muss, erscheint als [Platzhalter] und steht in `offen`.
import { berechneFall } from '../fall.js';
import { betreuungsbedarf } from '../rechnen/unterhalt.js';
import { bedarfBis, VOLL } from '../rechnen/bedarf.js';
import { rund, summe } from '../rechnen/geld.js';
import { RUNDUNG } from '../einstellungen.js';
import { rechtliches } from './rechtliches.js';
import { F, aufzaehlung, gross, partei, prozent, wann, zeitraum } from './sprache.js';

const ALT = 'alternierend';
const beitrag = (x) => rund(x, RUNDUNG.beitrag);

export function erstelleUnterhaltstext(fall) {
  const phasen = berechneFall(fall);
  const w = fall.wuerdigung ?? {};
  const offen = [];
  const platz = (t) => {
    if (!offen.includes(t)) offen.push(t);
    return `[${t}]`;
  };
  const frei = (t, sonst) => (t?.trim() ? t.trim() : platz(sonst));
  const P = Object.fromEntries(fall.eltern.map((e) => [e.id, partei(e)]));
  const N = Object.fromEntries(fall.kinder.map((k) => [k.id, k.name]));
  const [A, B] = fall.eltern.map((e) => e.id);
  const anderer = (id) => (id === A ? B : A);
  const eine = phasen.length === 1;
  const kopf = phasen.map((p) => (eine ? 'Betrag' : `Phase ${p.nr}`));
  const phasenListe = (l) => (l.length === phasen.length ? (eine ? '' : 'in allen Phasen') : `in ${l.length === 1 ? 'Phase' : 'den Phasen'} ${aufzaehlung(l.map((p) => String(p.nr)))}`);
  const kindErg = (p, id) => p.ergebnis.kinder.find((k) => k.id === id);
  const kindEin = (p, id) => p.eingabe.kinder.find((k) => k.id === id);
  const elternEin = (p, id) => p.eingabe.eltern.find((k) => k.id === id);
  const person = (p, id) => elternEin(p, id) ?? kindEin(p, id);
  const kinderIds = fall.kinder.map((k) => k.id);
  const minder = kinderIds.filter((id) => phasen.some((p) => kindErg(p, id)));
  const voll = kinderIds.filter((id) => phasen.some((p) => p.ergebnis.volljaehrige.some((k) => k.id === id)));
  const zeile = (t, f, art) => ({ text: t, werte: phasen.map(f), ...(art && { art }) });
  const hatWert = (z) => z.werte.some((x) => x != null && x !== 0);
  const tabelle = (zeilen, titel, quelle) => ({ tabelle: { ...(titel && { titel }), spalten: kopf, zeilen }, ...(quelle && { quelle }) });

  // --- Quellen: welche Eingaben stehen hinter einer Stelle?
  const mit = (quelle, z) => ({ ...z, quelle });
  const nrVon = (l) => (l?.length ? l[0].nr - 1 : undefined);
  const satz = (text, quelle, l, mehr) => ({ text, quelle: [...new Set(quelle)], phase: nrVon(l), ...mehr });
  const postenVon = (id, feld, passt = () => true) => {
    const ids = phasen.flatMap((p) => (p.phase.eltern[id] ?? p.phase.kinder[id])?.[feld] ?? []).filter((x) => x.id && passt(x)).map((x) => `posten/${x.id}`);
    return ids.length ? [...new Set(ids)] : [`${id}/${feld}`];
  };
  const anpassungen = (...arten) => (phasen.some((p) => (p.phase.anpassungen ?? []).some((a) => arten.includes(a.art))) ? ['ermessen/anpassungen'] : []);
  const mittel = (id) => [`${id}/einkommen`, `${id}/bedarf`];
  const kindRechnung = (id) => [`${id}/bedarf`, `${id}/einkommen`, ...mittel(A), ...mittel(B), ...anpassungen('ueberschussanteil', 'barunterhalt')];
  const topfRechnung = () => [...mittel(A), ...mittel(B), ...kinderIds.flatMap(mittel)];
  const eheRechnung = (id) => [...mittel(id), ...mittel(anderer(id)), ...kinderIds.map((k) => `${k}/bedarf`), ...anpassungen('ueberschussanteil', 'ehegattenunterhalt_hoechstens')];
  const hinweis = (p, art) => p.ergebnis.hinweise.some((h) => h.art === art);

  const m = {
    verfahren: fall.verfahren,
    ehegattenunterhalt: fall.ehegattenunterhalt,
    unverheiratet: fall.zivilstand === 'unverheiratet',
    minderjaehrige: minder.length > 0,
    volljaehrige: voll.length > 0,
    pflichtigerBasis: phasen.some((p) => p.ergebnis.ueberschussbasis === 'pflichtiger'),
    alternierend: phasen.some((p) => p.eingabe.kinder.some((k) => !k.volljaehrig && k.obhut === ALT)),
    alleinige: phasen.some((p) => p.eingabe.kinder.some((k) => !k.volljaehrig && k.obhut !== ALT)),
    betreuungsunterhalt: minder.length > 0 && phasen.some((p) => p.eingabe.eltern.some((e) => e.einkommen < bedarfBis(e, VOLL))),
    mangel: phasen.some((p) => hinweis(p, 'mankofall')),
    steueranteil: fall.phasen.some((p) => Object.values(p.kinder).some((k) => k.bedarf.some((x) => x.etappe === 'steuern' && x.betrag))),
  };

  // Aufeinanderfolgende Phasen mit gleichem Inhalt zusammenfassen
  const gruppen = (f) => {
    const out = [];
    for (const p of phasen) {
      const x = f(p);
      if (x == null) continue;
      const s = JSON.stringify(x);
      const g = out.find((y) => y.s === s);
      if (g) g.phasen.push(p);
      else out.push({ s, x, phasen: [p] });
    }
    return out;
  };

  // --- Obhut und Phasen
  const obhutSaetze = minder.flatMap((id) => gruppen((p) => {
    const k = kindEin(p, id);
    return !k || k.volljaehrig ? null : { obhut: k.obhut, betreuung: k.obhut === ALT ? k.betreuung : null };
  }).map(({ x, phasen: l }) => {
    const wo = phasenListe(l);
    return satz(x.obhut === ALT
      ? `${N[id]} steht ${wo ? `${wo} ` : ''}unter der alternierenden Obhut der Eltern und wird zu ${x.betreuung[A]} % ${P[A].von} und zu ${x.betreuung[B]} % ${P[B].von} betreut.`
      : `${N[id]} steht ${wo ? `${wo} ` : ''}unter der alleinigen Obhut ${P[x.obhut].gen}.`, [`fall/${id}`], l);
  }));
  const phasenText = eine
    ? [satz(`Der Unterhalt ist ${wann(phasen[0])} festzusetzen. Eine Unterteilung in mehrere Phasen ist nicht angezeigt.`, ['fall/phasen'])]
    : [
      'Die Verhältnisse verändern sich im massgebenden Zeitraum wesentlich. Der Unterhalt ist deshalb in Phasen zu berechnen:',
      ...phasen.map((p) => satz(`Phase ${p.nr}: ${zeitraum(p)} (${p.phase.gruende?.length ? p.phase.gruende.join('; ') : platz(`Grund für Phase ${p.nr}`)})`, ['fall/phasen'], [p])),
    ];

  // --- Einkommen
  const einkommenAbsaetze = (id) => {
    const elternteil = P[id];
    const out = gruppen((p) => (p.phase.eltern[id] ?? p.phase.kinder[id])?.einkommen).map(({ x, phasen: l }) => {
      const wo = phasenListe(l);
      const total = summe(x, (q) => q.betrag);
      if (total === 0) return satz(`${elternteil ? elternteil.Nom : N[id]} erzielt ${wo ? `${wo} ` : ''}kein Einkommen.`, [`${id}/einkommen`], l);
      const quelle = x.map((q) => (q.id ? `posten/${q.id}` : `${id}/einkommen`));
      const teile = x.map((q) => `${q.text} ${F(q.betrag)}${q.beleg ? ` [${q.beleg}]` : ''}`);
      const herkunft = x.length > 1 ? ` (${aufzaehlung(teile)})` : ` (${x[0].text}${x[0].beleg ? `; ${x[0].beleg}` : ''})`;
      return satz(elternteil
        ? `${elternteil.Dat} ist ${wo ? `${wo} ` : ''}ein ${x.every((q) => q.hypothetisch) ? 'hypothetisches ' : ''}monatliches Nettoeinkommen von ${F(total)}${herkunft} anzurechnen.`
        : `${N[id]} hat ${wo ? `${wo} ` : ''}Einkünfte von monatlich ${F(total)}${herkunft}.`, quelle, l, x.length > 1 && { stellen: x.map((q, i) => ({ text: teile[i], quelle: [quelle[i]], phase: nrVon(l) })) });
    });
    const posten = phasen.flatMap((p) => (p.phase.eltern[id] ?? p.phase.kinder[id])?.einkommen ?? []);
    if (posten.some((q) => q.hypothetisch)) {
      const t = posten.find((q) => q.hypothetisch && q.wuerdigung)?.wuerdigung;
      out.push(satz(frei(t, `Würdigung hypothetisches Einkommen ${elternteil ? elternteil.gen : N[id]}: Zumutbarkeit, tatsächliche Möglichkeit, Übergangsfrist`), postenVon(id, 'einkommen', (q) => q.hypothetisch)));
    }
    if (w.einkommen?.[id]) out.push(satz(w.einkommen[id], [`${id}/wuerdigungEinkommen`]));
    return out;
  };

  // --- Bedarf
  const bedarfBloecke = (id) => {
    const bed = (p) => person(p, id)?.bedarf ?? [];
    const namen = [];
    for (const p of phasen) for (const q of bed(p)) if (!namen.some((n) => n.text === q.text && n.stufe === q.stufe)) namen.push({ text: q.text, stufe: q.stufe });
    const wert = (p, n) => (person(p, id) ? summe(bed(p).filter((q) => q.text === n.text && q.stufe === n.stufe), (q) => q.betrag) : null);
    const quelleVon = (n) => postenVon(id, 'bedarf', (q) => q.text === n.text && q.stufe === n.stufe);
    const teil = (stufe) => namen.filter((n) => n.stufe === stufe).map((n) => mit(quelleVon(n), zeile(n.text, (p) => wert(p, n))));
    const fam = teil('fam');
    const zeilen = [
      ...(fam.length ? [{ text: 'Betreibungsrechtliches Existenzminimum', werte: [], art: 'titel' }] : []),
      ...teil('be'),
      ...(fam.length ? [
        zeile('Zwischentotal', (p) => (person(p, id) ? bedarfBis(person(p, id), 0) : null), 'summe'),
        { text: 'Erweiterung auf das familienrechtliche Existenzminimum', werte: [], art: 'titel' }, ...fam] : []),
      zeile('Total', (p) => (person(p, id) ? bedarfBis(person(p, id), VOLL) : null), 'summe'),
    ];
    const wessen = P[id] ? P[id].gen : `von ${N[id]}`;
    const erl = [];
    for (const n of namen) {
      const vorkommen = phasen.flatMap((p) => bed(p).filter((q) => q.text === n.text && q.stufe === n.stufe));
      const eines = (f) => [...new Set(vorkommen.map((q) => q[f]?.trim()).filter(Boolean))];
      const zusatz = [...eines('herleitung'), ...eines('beleg')].join('; ');
      const texte = eines('wuerdigung');
      const status = vorkommen.find((q) => ['bestritten', 'nicht_belegt'].includes(q.status))?.status;
      const sag = (t) => erl.push(satz(t, quelleVon(n)));
      if (texte.length) sag(`${n.text}${zusatz ? ` (${zusatz})` : ''}: ${texte.join(' ')}`);
      else if (status) sag(`${n.text}${zusatz ? ` (${zusatz})` : ''}: ${platz(`Würdigung ${n.text} ${wessen}: ${status === 'bestritten' ? 'bestritten' : 'nicht belegt'}`)}`);
      else if (zusatz) sag(`${n.text}: ${zusatz}.`);
    }
    return [`Der monatliche Bedarf ${wessen} setzt sich wie folgt zusammen:`, tabelle(zeilen, '', [`${id}/bedarf`]), ...erl, ...(w.bedarf?.[id] ? [satz(w.bedarf[id], [`${id}/wuerdigungBedarf`])] : [])];
  };

  // --- Überschuss: Einkommen minus Bedarf, damit die Tabelle nachgerechnet werden kann
  const imTopf = (p, id) => p.ergebnis.ueberschussbasis === 'familie' || kindImmer(p) !== id;
  function kindImmer(p) {
    return p.eingabe.kinder.find((k) => !k.volljaehrig)?.obhut;
  }
  // Im Mangelfall zählt nur das betreibungsrechtliche Existenzminimum
  const niveau = (p) => (p.ergebnis.stufe === 'mangel' ? 0 : VOLL);
  const netto = (p, id) => {
    const k = kindEin(p, id);
    if (!k || (k.volljaehrig && niveau(p) === 0)) return null;
    return Math.max(0, bedarfBis(k, niveau(p)) - k.einkommen);
  };
  const saldo = (p, id) => elternEin(p, id).einkommen - bedarfBis(elternEin(p, id), niveau(p));
  const buBedarf = (p, id) => (p.eingabe.kinder.some((k) => !k.volljaehrig) ? betreuungsbedarf(elternEin(p, id), niveau(p)) : 0);
  const ohneAnspruch = (p) => (fall.ehegattenunterhalt ? 0 : summe([A, B].filter((id) => imTopf(p, id)), (id) => Math.max(0, -saldo(p, id)) - buBedarf(p, id)));
  const buAusserhalb = (p) => summe([A, B].filter((id) => !imTopf(p, id)), (id) => buBedarf(p, id));
  const spar = (p) => (niveau(p) === 0 ? 0 : summe([A, B].filter((id) => imTopf(p, id)), (id) => elternEin(p, id).sparquote ?? 0));
  const vollBedarf = (p) => summe(p.eingabe.kinder.filter((k) => k.volljaehrig), (k) => netto(p, k.id));
  const topf = (p) => summe([A, B].filter((id) => imTopf(p, id)), (id) => saldo(p, id))
    - summe(p.eingabe.kinder.filter((k) => !k.volljaehrig), (k) => netto(p, k.id)) + ohneAnspruch(p) - buAusserhalb(p) - vollBedarf(p) - spar(p);
  const mittelKind = (id) => [`${id}/bedarf`, `${id}/einkommen`];
  const mankoSeite = [A, B].map((id) => `${id}/manko`);
  const ueberschussTabelle = tabelle([
    { text: 'Einkommen', werte: [], art: 'titel' },
    ...[A, B].map((id) => mit(postenVon(id, 'einkommen'), zeile(P[id].kurz, (p) => (imTopf(p, id) ? elternEin(p, id).einkommen : null)))),
    { text: `${phasen.every((p) => niveau(p) === 0) ? 'Betreibungsrechtliches' : phasen.every((p) => niveau(p)) ? 'Familienrechtliches' : ''} Existenzminimum (Kinder: nach Abzug ihrer Einkünfte)`.trim(), werte: [], art: 'titel' },
    ...[A, B].map((id) => mit([`${id}/bedarf`], zeile(P[id].kurz, (p) => (imTopf(p, id) ? bedarfBis(elternEin(p, id), niveau(p)) : null)))),
    ...kinderIds.map((id) => mit(mittelKind(id), zeile(N[id], (p) => netto(p, id)))),
    ...[
      mit(mankoSeite, zeile('Betreuungsbedingtes Manko', buAusserhalb)),
      mit(mankoSeite, zeile('Manko ohne Unterhaltsanspruch (nicht zu berücksichtigen)', ohneAnspruch)),
      mit(mankoSeite, zeile('Sparquote', spar)),
    ].filter(hatWert),
    zeile(phasen.every((p) => topf(p) >= 0) ? 'Überschuss' : phasen.every((p) => topf(p) < 0) ? 'Fehlbetrag' : 'Überschuss bzw. Fehlbetrag (negativ)', topf, 'summe'),
  ], '', topfRechnung());
  const mitUeberschuss = phasen.filter((p) => p.ergebnis.ueberschuss > 0);
  const anteilTabelle = tabelle([
    ...[A, B].map((id) => zeile(P[id].kurz, (p) => (imTopf(p, id) ? p.ergebnis.eltern[id].ueberschussanteil : null))),
    ...minder.map((id) => zeile(N[id], (p) => kindErg(p, id)?.rechnerischerUeberschussanteil ?? null)),
  ], 'Rechnerische Überschussanteile', ['ermessen/ueberschuss', ...anpassungen('ueberschussanteil'), ...topfRechnung()]);

  const vorsorge = phasen.some((p) => p.eingabe.eltern.some((e) => e.bedarf.some((x) => x.etappe === 'vorsorge' && x.betrag)));
  const stufenSaetze = [];
  for (const p of phasen) {
    const anfang = eine ? 'Die Mittel reichen' : `In Phase ${p.nr} reichen die Mittel`;
    if (p.ergebnis.stufe === 'teilweise') stufenSaetze.push(`${anfang} für das betreibungsrechtliche, nicht aber vollständig für das familienrechtliche Existenzminimum aller Beteiligten. Die Aufstockung erfolgt etappenweise, zuerst um die Steuern, danach um die Kommunikations- und Versicherungspauschale und die übrigen Positionen${vorsorge ? ', zuletzt um die Altersvorsorge' : ''}. Soweit die Mittel für eine Etappe nicht ausreichen, wird sie bei allen Beteiligten im gleichen Verhältnis gekürzt.`);
    if (p.ergebnis.stufe === 'mangel') stufenSaetze.push(`${anfang} nicht aus, um das betreibungsrechtliche Existenzminimum aller Beteiligten zu decken. In der Gegenüberstellung ist deshalb ${eine ? '' : 'für diese Phase '}nur das betreibungsrechtliche Existenzminimum eingesetzt.`);
  }

  const verteilung = [];
  if (mitUeberschuss.length) {
    verteilung.push(anteilTabelle);
    verteilung.push(satz(frei(w.ueberschuss, 'Würdigung Überschussverteilung: weshalb die Regel der grossen und kleinen Köpfe angewendet oder davon abgewichen wird'), ['ermessen/ueberschuss']));
    for (const { x, phasen: l } of gruppen((p) => {
      const a = (p.phase.anpassungen ?? []).filter((q) => q.art === 'ueberschussanteil');
      return a.length && p.ergebnis.ueberschuss > 0 ? a : null;
    })) {
      const wo = phasenListe(l);
      for (const a of x) verteilung.push(satz(`${wo ? `${gross(wo)} wird der` : 'Der'} Überschussanteil von ${N[a.kind]} ${wo ? '' : 'wird '}auf ${F(a.betrag)} festgesetzt: ${a.grund.trim().replace(/\.?$/, '.')}`, ['ermessen/anpassungen'], l));
    }
  } else verteilung.push('Ein Überschuss, der zu verteilen wäre, besteht nicht.');

  // --- Barunterhalt je Kind
  const zahltBar = (p, id) => {
    const k = kindErg(p, id);
    return k ? k.barunterhalt : null;
  };
  const kindBloecke = (id) => {
    const alt = phasen.some((p) => kindEin(p, id)?.obhut === ALT);
    const vonAn = gruppen((p) => (kindErg(p, id) ? { von: kindErg(p, id).von, an: kindErg(p, id).an } : null));
    const out = [];
    const feld = (f) => (p) => (kindErg(p, id) ? f(kindErg(p, id), p) : null);
    if (alt) {
      for (const p of phasen) {
        const k = kindErg(p, id);
        if (!k || kindEin(p, id).obhut !== ALT) continue;
        const l = p.ergebnis.eltern;
        const tot = l[A].leistungsfaehigkeit + l[B].leistungsfaehigkeit;
        out.push(satz(`${eine ? 'Nach' : `In Phase ${p.nr} verbleiben nach`} Deckung des eigenen Bedarfs und des eigenen Überschussanteils ${eine ? 'verbleiben ' : ''}${P[A].dat} ${F(l[A].leistungsfaehigkeit)} und ${P[B].dat} ${F(l[B].leistungsfaehigkeit)}${tot ? ` (${prozent(l[A].leistungsfaehigkeit / tot)} bzw. ${prozent(l[B].leistungsfaehigkeit / tot)})` : ''}. Unter Einbezug der Betreuungsanteile hat somit ${P[A].nom} ${prozent(k.quote[A])} und ${P[B].nom} ${prozent(k.quote[B])} des Barunterhalts von ${F(k.anspruch)} zu tragen.`, [`fall/${id}`, ...mittel(A), ...mittel(B)], [p]));
      }
    }
    const zeilen = [
      mit(mittelKind(id), zeile('Ungedeckter Barbedarf', feld((k) => k.nettobedarf))),
      mit(['ermessen/ueberschuss', ...anpassungen('ueberschussanteil'), ...topfRechnung()], zeile('Überschussanteil', feld((k) => k.ueberschussanteil))),
      zeile('Barunterhalt', feld((k) => k.anspruch), 'summe'),
    ];
    const abweichend = phasen.some((p) => kindErg(p, id) && kindErg(p, id).barunterhalt !== kindErg(p, id).anspruch);
    if (abweichend) {
      for (const e of [A, B]) {
        const l = (p) => kindErg(p, id)?.von === e;
        if (!phasen.some(l)) continue;
        zeilen.push(zeile(`davon zulasten ${P[e].gen}`, (p) => (l(p) ? kindErg(p, id).traegt[e] : null)));
        const direkt = zeile(`abzüglich ${P[e].von} direkt getragene Kosten`, (p) => (l(p) ? kindErg(p, id).direkt[e] : null));
        if (hatWert(direkt)) zeilen.push(direkt);
        const bezogen = zeile(`zuzüglich ${P[e].von} bezogene Einkünfte des Kindes`, (p) => (l(p) ? kindErg(p, id).bezogen[e] : null));
        if (hatWert(bezogen)) zeilen.push(mit(postenVon(id, 'einkommen'), bezogen));
      }
      zeilen.push(zeile('Zu überweisender Barunterhalt', (p) => zahltBar(p, id), 'summe'));
    }
    const bu = mit([...mankoSeite, ...mittel(A), ...mittel(B)], zeile('Betreuungsunterhalt', feld((k) => k.betreuungsunterhalt)));
    if (hatWert(bu)) zeilen.push(bu);
    zeilen.push(zeile('Gerundet', feld((k) => beitrag(k.barunterhalt) + beitrag(k.betreuungsunterhalt)), 'summe'));
    out.push(tabelle(zeilen, '', kindRechnung(id)));
    for (const { x, phasen: l } of vonAn) {
      const wo = phasenListe(l);
      out.push(satz(`Den Barunterhalt von ${N[id]} schuldet ${wo ? `${wo} ` : ''}${P[x.von].nom}.`, [`fall/${id}`], l));
    }
    for (const { x: e, phasen: l } of [A, B].flatMap((y) => gruppen((p) => (kindErg(p, id)?.bezogen[y] ? y : null)))) {
      const wo = phasenListe(l);
      out.push(satz(`Die Familienzulagen und anderen Einkünfte von ${N[id]}, die ${P[e].dat} ausgerichtet werden, verbleiben ${P[e].ihm} ${wo ? `${wo} ` : ''}aufgrund der alternierenden Obhut und sind beim Ausgleich unter den Eltern berücksichtigt.`, [...postenVon(id, 'einkommen'), `fall/${id}`], l));
    }
    for (const p of phasen) {
      const k = kindErg(p, id);
      if (!k) continue;
      const wo = eine ? '' : `In Phase ${p.nr} `;
      const a = (p.phase.anpassungen ?? []).find((q) => q.art === 'barunterhalt' && q.kind === id);
      if (a) out.push(satz(`${wo ? `${wo}wird` : 'Es wird'} der rechnerische Betrag von ${F(k.gerechnet)} nach Ermessen auf ${F(a.betrag)} festgesetzt: ${a.grund.trim().replace(/\.?$/, '.')}`, ['ermessen/anpassungen'], [p]));
      const grenze = kindEin(p, id).obhut !== ALT && k.traegt[anderer(k.von)] > 0 && !a;
      if (grenze) out.push(satz(`${P[k.von].Nom} kann den Barunterhalt ${eine ? '' : `in Phase ${p.nr} `}nur soweit tragen, als ${P[k.von].ihm} das eigene Existenzminimum verbleibt. Den Rest von ${F(k.traegt[anderer(k.von)])} trägt ${P[anderer(k.von)].nom}.`, [...mittel(k.von), ...mittelKind(id)], [p]));
      const fehlt = k.fehlbetrag + k.fehlbetragBetreuung;
      if (fehlt > 0) out.push(satz(`Zur Deckung des gebührenden Unterhalts von ${N[id]} fehlen ${eine ? '' : `in Phase ${p.nr} `}monatlich ${F(fehlt)}${k.fehlbetrag && k.fehlbetragBetreuung ? ` (Barunterhalt ${F(k.fehlbetrag)}, Betreuungsunterhalt ${F(k.fehlbetragBetreuung)})` : ` (${k.fehlbetrag ? 'Barunterhalt' : 'Betreuungsunterhalt'})`}.`, kindRechnung(id), [p]));
    }
    return out;
  };

  const betreuungBloecke = [A, B].flatMap((id) => [...gruppen((p) => {
    const e = elternEin(p, id);
    if (!p.eingabe.kinder.some((k) => !k.volljaehrig) || e.einkommen >= bedarfBis(e, VOLL)) return null;
    return { b: e.mankoBetreuungsbedingt ?? false, grund: p.phase.eltern[id].mankoGrund ?? '' };
  }).map(({ x, phasen: l }) => {
    const wo = phasenListe(l);
    const grund = frei(x.grund, `Begründung, ob das Manko ${P[id].gen} betreuungsbedingt ist`);
    const folge = x.b === false ? 'ist nicht auf die Kinderbetreuung zurückzuführen. Betreuungsunterhalt ist nicht geschuldet.'
      : typeof x.b === 'number' ? `ist im Umfang von höchstens ${F(x.b)} auf die Kinderbetreuung zurückzuführen.`
        : 'ist auf die Kinderbetreuung zurückzuführen und als Betreuungsunterhalt zu berücksichtigen.';
    return satz(`${P[id].Nom} kann ${P[id].sein} familienrechtliches Existenzminimum ${wo ? `${wo} ` : ''}nicht selbst decken. ${grund} Das Manko ${folge}`, [`${id}/manko`, ...mittel(id)], l);
  }),
  // Was vom Manko nicht zum Betreuungsunterhalt gehört
  ...gruppen((p) => {
    const x = p.ergebnis.eltern[id].ausgeschieden;
    return x.vorsorge || x.steuern ? x : null;
  }).map(({ x, phasen: l }) => {
    const wo = phasenListe(l);
    const teile = [x.vorsorge && `die Altersvorsorge von ${F(x.vorsorge)}`, x.steuern && `der auf den Ehegattenunterhalt entfallende Steueranteil von ${F(x.steuern)}`].filter(Boolean);
    const mehrere = teile.length > 1;
    return satz(`Nicht zum Betreuungsunterhalt ${mehrere ? 'gehören' : 'gehört'} ${wo ? `${wo} ` : ''}${aufzaehlung(teile)}.${fall.ehegattenunterhalt ? ` ${mehrere ? 'Beides ist' : 'Dieser Betrag ist'} beim Ehegattenunterhalt zu berücksichtigen.` : ''}`, [`${id}/bedarf`, `${id}/manko`], l);
  })]);

  const beteiligung = phasen.filter((p) => hinweis(p, 'beteiligung_obhutsinhaber'));
  const beteiligungBloecke = beteiligung.length ? [
    ...beteiligung.map((p) => {
      const o = kindImmer(p);
      const v = anderer(o);
      const r = p.ergebnis.eltern;
      return satz(`${eine ? 'Nach' : `In Phase ${p.nr} verbleiben nach`} Leistung der Unterhaltsbeiträge ${eine ? 'verbleiben ' : ''}${P[o].dat} über dem eigenen Existenzminimum ${F(Math.max(0, r[o].verbleibt))} und ${P[v].dat} ${F(Math.max(0, r[v].verbleibt))}.`, [...mittel(o), ...mittel(v)], [p]);
    }),
    satz(frei(w.beteiligung, 'Würdigung, ob sich der obhutsberechtigte Elternteil am Barunterhalt zu beteiligen hat'), ['ermessen/beteiligung']),
  ] : [];

  // --- Volljährige
  const vollErg = (p, id) => p.ergebnis.volljaehrige.find((k) => k.id === id);
  const vollBloecke = (id) => [tabelle([
    zeile('Ungedeckter Bedarf', (p) => vollErg(p, id)?.nettobedarf ?? null),
    ...[A, B].map((e) => zeile(`Anteil ${P[e].gen}`, (p) => vollErg(p, id)?.traegt[e] ?? null)),
    ...[zeile('Ungedeckt', (p) => vollErg(p, id)?.ungedeckt ?? null)].filter(hatWert),
  ], '', kindRechnung(id)), `Die Eltern haben für den Unterhalt von ${N[id]} im Verhältnis der Mittel aufzukommen, die ihnen nach Leistung der übrigen Beiträge verbleiben.`];

  // --- Ehegatte
  const ehe = (p) => p.ergebnis.ehegatte;
  const mitEhe = phasen.filter((p) => ehe(p));
  const eheBloecke = [];
  if (fall.ehegattenunterhalt) {
    if (fall.verfahren === 'scheidung') eheBloecke.push(satz(frei(w.ehegatte, 'Würdigung nachehelicher Unterhalt: Anspruch dem Grundsatz nach und Dauer (Art. 125 ZGB)'), ['ermessen/ehegatte']));
    else if (w.ehegatte) eheBloecke.push(satz(w.ehegatte, ['ermessen/ehegatte']));
    if (!mitEhe.length) eheBloecke.push('Beide Ehegatten können ihren Bedarf und ihren Anteil am Überschuss aus eigenen Mitteln decken. Ein Unterhaltsbeitrag an einen Ehegatten ist nicht geschuldet.');
    for (const id of [A, B]) {
      const l = mitEhe.filter((p) => ehe(p).an === id);
      if (!l.length) continue;
      const f = (g) => (p) => (ehe(p)?.an === id ? g(ehe(p)) : null);
      eheBloecke.push(`Der Anspruch ${P[id].gen} entspricht dem Teil des Bedarfs und des Überschussanteils, den ${P[id].er} nicht aus eigenen Mitteln deckt:`);
      const gekuerzt = l.some((p) => ehe(p).betrag !== ehe(p).anspruch);
      eheBloecke.push(tabelle([
        ...[zeile('Manko (soweit nicht Betreuungsunterhalt)', f((x) => x.manko))].filter(hatWert),
        zeile('Überschussanteil', f((x) => x.ueberschussanteil)),
        ...[zeile('abzüglich eigene Mittel über dem Bedarf', f((x) => x.manko + x.ueberschussanteil - x.anspruch))].filter(hatWert),
        zeile('Anspruch', f((x) => x.anspruch), 'summe'),
        ...(gekuerzt ? [zeile('Zuzusprechen', f((x) => x.betrag), 'summe')] : []),
        zeile('Gerundet', f((x) => beitrag(x.betrag)), 'summe'),
      ], '', eheRechnung(id)));
      for (const p of l) {
        const x = ehe(p);
        const a = (p.phase.anpassungen ?? []).find((q) => q.art === 'ehegattenunterhalt_hoechstens');
        const wo = eine ? '' : `in Phase ${p.nr} `;
        if (a && x.betrag < x.gerechnet) eheBloecke.push(satz(`Der Beitrag ist ${wo}auf ${F(a.betrag)} zu begrenzen: ${a.grund.trim().replace(/\.?$/, '.')}`, ['ermessen/anpassungen'], [p]));
        if (x.gerechnet < x.anspruch) eheBloecke.push(satz(`Die Mittel ${P[x.von].gen} reichen ${wo}nur für ${F(x.gerechnet)} aus.`, mittel(x.von), [p]));
      }
    }
  }

  // --- Erwägungen
  const phasenBeteiligte = [...fall.eltern.map((e) => e.id), ...kinderIds];
  const titel = (id) => (P[id] ? P[id].kurz : N[id]);
  const erwaegungen = [
    { titel: 'Rechtliche Grundlagen', bloecke: rechtliches(m) },
    { titel: minder.length ? 'Obhut und Phasen' : 'Phasen', bloecke: [...obhutSaetze, ...(w.obhut ? [satz(w.obhut, ['ermessen/obhut'])] : []), ...phasenText] },
    { titel: 'Einkommen', bloecke: [], unter: phasenBeteiligte.map((id) => ({ titel: titel(id), bloecke: einkommenAbsaetze(id) })) },
    { titel: 'Bedarf', bloecke: [], unter: phasenBeteiligte.map((id) => ({ titel: titel(id), bloecke: bedarfBloecke(id) })) },
    { titel: 'Überschuss', bloecke: ['Aus den Einkommen und dem Bedarf ergibt sich folgende Gegenüberstellung:', ueberschussTabelle, ...stufenSaetze, ...verteilung] },
    ...(minder.length ? [{
      titel: 'Kinderunterhalt', bloecke: [...betreuungBloecke, ...beteiligungBloecke],
      unter: minder.map((id) => ({ titel: N[id], bloecke: kindBloecke(id) })),
    }] : []),
    ...(voll.length ? [{ titel: 'Unterhalt volljähriger Kinder', bloecke: [], unter: voll.map((id) => ({ titel: N[id], bloecke: vollBloecke(id) })) }] : []),
    ...(fall.ehegattenunterhalt ? [{ titel: fall.verfahren === 'scheidung' ? 'Nachehelicher Unterhalt' : 'Ehelicher Unterhalt', bloecke: eheBloecke }] : []),
  ];

  // --- Dispositiv
  const dispositiv = [];
  const richtungen = (ids, f) => {
    // [{ von, an, positionen: [{ id, p, … }] }]
    const out = [];
    for (const id of ids) for (const p of phasen) for (const x of f(p, id)) {
      let g = out.find((y) => y.von === x.von && y.an === x.an);
      if (!g) out.push(g = { von: x.von, an: x.an, positionen: [] });
      g.positionen.push({ id, p, ...x });
    }
    return out;
  };
  // Familienzulagen: zusätzlich geschuldet (Art. 285a Abs. 1 ZGB) oder, wo sie eingerechnet sind, beim Bezüger belassen
  const zulagen = (r) => {
    const alle = r.positionen;
    const eingerechnet = (x, e) => kindErg(x.p, x.id).bezogen[e] > 0;
    const zu = (l) => {
      if (l.length === alle.length) return '';
      const teile = [...new Set(l.map((x) => x.id))].map((id) => {
        const von = l.filter((x) => x.id === id);
        return `für ${N[id]}${von.length === alle.filter((x) => x.id === id).length ? '' : ` ${aufzaehlung(von.map((x) => wann(x.p)))}`}`;
      });
      return `${aufzaehlung(teile)} `;
    };
    const quelle = (l) => l.flatMap((x) => postenVon(x.id, 'einkommen'));
    const offeneZulagen = alle.filter((x) => !eingerechnet(x, A) && !eingerechnet(x, B));
    return [
      ...(offeneZulagen.length ? [satz(`Hinzu kommen ${zu(offeneZulagen)}allfällige Familienzulagen, die ${P[r.von].dat} ausgerichtet werden.`, quelle(offeneZulagen))] : []),
      ...[A, B].flatMap((e) => {
        const l = alle.filter((x) => eingerechnet(x, e));
        return l.length ? [satz(`Familienzulagen, die ${P[e].dat} ausgerichtet werden, verbleiben ${zu(l)}${P[e].ihm}; sie sind in den Beiträgen berücksichtigt.`, quelle(l))] : [];
      }),
    ];
  };
  for (const r of richtungen(minder, (p, id) => {
    const k = kindErg(p, id);
    if (!k) return [];
    const bar = beitrag(k.barunterhalt);
    const bu = beitrag(k.betreuungsunterhalt);
    const buAn = k.betreuungsunterhaltAn;
    if (!bu || buAn === k.an || !bar) return bar + bu ? [{ von: bu && !bar ? anderer(buAn) : k.von, an: bu && !bar ? buAn : k.an, bar, bu }] : [];
    return [{ von: k.von, an: k.an, bar, bu: 0 }, { von: anderer(buAn), an: buAn, bar: 0, bu }];
  })) {
    const ids = minder.filter((id) => r.positionen.some((x) => x.id === id));
    dispositiv.push([
      `${P[r.von].Nom} hat ${P[r.an].dat} an den Unterhalt von ${aufzaehlung(ids.map((id) => N[id]))} monatlich im Voraus folgende Beiträge zu bezahlen:`,
      ...ids.flatMap((id) => [...(ids.length > 1 ? [`${N[id]}:`] : []), ...r.positionen.filter((x) => x.id === id).map((x) => satz(`${F(x.bar + x.bu)} ${wann(x.p)}${x.bu ? ` (Barunterhalt ${F(x.bar)}, Betreuungsunterhalt ${F(x.bu)})` : ''}`, kindRechnung(id), [x.p]))]),
      ...zulagen(r),
    ]);
  }
  if (minder.length && !dispositiv.length) dispositiv.push(['Es wird festgestellt, dass kein Kinderunterhalt geschuldet ist.']);
  const luecken = minder.flatMap((id) => phasen.filter((p) => kindErg(p, id) && kindErg(p, id).fehlbetrag + kindErg(p, id).fehlbetragBetreuung > 0).map((p) => satz(`${N[id]}: ${F(beitrag(kindErg(p, id).fehlbetrag + kindErg(p, id).fehlbetragBetreuung))} ${wann(p)}`, kindRechnung(id), [p])));
  if (luecken.length) dispositiv.push(['Zur Deckung des gebührenden Unterhalts fehlen monatlich:', ...luecken]);
  else if (phasen.some((p) => hinweis(p, 'anpassung_ungedeckt'))) dispositiv.push([satz(platz('Fehlbetrag zur Deckung des gebührenden Unterhalts nach der Anpassung (Art. 301a lit. c ZPO)'), ['ermessen/anpassungen'])]);
  else if (minder.length) dispositiv.push(['Mit diesen Beiträgen ist der gebührende Unterhalt der Kinder gedeckt.']);
  for (const r of richtungen(voll, (p, id) => [A, B].flatMap((e) => {
    const x = beitrag(vollErg(p, id)?.traegt[e] ?? 0);
    return x ? [{ von: e, an: id, x }] : [];
  }))) {
    dispositiv.push([`${P[r.von].Nom} hat ${N[r.an]} an den Unterhalt monatlich im Voraus folgende Beiträge zu bezahlen:`, ...r.positionen.map((x) => satz(`${F(x.x)} ${wann(x.p)}`, kindRechnung(r.an), [x.p]))]);
  }
  if (fall.ehegattenunterhalt) {
    const l = richtungen(['ehe'], (p) => (ehe(p) && beitrag(ehe(p).betrag) ? [{ von: ehe(p).von, an: ehe(p).an, x: beitrag(ehe(p).betrag) }] : []));
    if (!l.length) dispositiv.push([`Es wird festgestellt, dass kein ${fall.verfahren === 'scheidung' ? 'nachehelicher' : 'ehelicher'} Unterhalt geschuldet ist.`]);
    for (const r of l) dispositiv.push([`${P[r.von].Nom} hat ${P[r.an].dat} an ${P[r.an].dessen} persönlichen Unterhalt monatlich im Voraus folgende Beiträge zu bezahlen:`, ...r.positionen.map((x) => satz(`${F(x.x)} ${wann(x.p)}`, eheRechnung(r.an), [x.p]))]);
  }
  if (fall.geleistet) {
    const g = fall.geleistet;
    dispositiv.push([satz(`${P[g.von].Nom} ist berechtigt, bereits geleistete Unterhaltszahlungen ${g.zeitraum} im Betrag von ${F(g.betrag)} an die Beiträge gemäss den vorstehenden Ziffern anzurechnen.`, ['ermessen/dispositiv'])]);
  }
  const vermoegen = phasenBeteiligte.map((id) => ({ text: `${titel(id)} ${fall.vermoegen?.[id] == null ? platz(`Vermögen ${titel(id)}`) : F(fall.vermoegen[id])}`, quelle: [P[id] ? 'fall/parteien' : `fall/${id}`] }));
  dispositiv.push([
    'Die Unterhaltsbeiträge beruhen auf folgenden monatlichen Nettoeinkommen (bei den Kindern einschliesslich Familienzulagen):',
    tabelle(phasenBeteiligte.map((id) => mit(postenVon(id, 'einkommen'), zeile(titel(id), (p) => person(p, id)?.einkommen ?? null)))),
    ...(eine ? [] : [`${phasen.map((p) => `Phase ${p.nr}: ${zeitraum(p)}`).join('; ')}.`]),
    satz(`Vermögen: ${vermoegen.map((x) => x.text).join('; ')}.`, ['fall/parteien'], null, { stellen: vermoegen }),
  ]);
  if (fall.teuerung === false) dispositiv.push([satz('Die Unterhaltsbeiträge werden nicht an die Teuerung angepasst.', ['ermessen/dispositiv'])]);
  else if (fall.teuerung) {
    dispositiv.push([satz(`Die Unterhaltsbeiträge beruhen auf dem Landesindex der Konsumentenpreise, Stand ${fall.teuerung.stand} (${fall.teuerung.punkte} Punkte). ${platz('Anpassungsklausel Teuerung nach Praxis des Gerichts')}`, ['ermessen/dispositiv'])]);
  } else dispositiv.push([satz(platz('Teuerung: ob und in welchem Ausmass die Beiträge angepasst werden (Art. 301a lit. d ZPO)'), ['ermessen/dispositiv'])]);

  // Hinweise des Rechenkerns, die der Text nicht selbst aufnimmt
  const WARNUNGEN = ['gemischte_obhut', 'eingriff_existenzminimum', 'anpassung_ungedeckt', 'gegenlaeufig', 'sparquote', 'manko_ohne_anspruch', 'matrix_ungeeignet', 'bezug_offen'];
  const warnungen = phasen.flatMap((p) => p.ergebnis.hinweise.filter((h) => WARNUNGEN.includes(h.art)).map((h) => ({ phase: p.nr, ...h })));

  // Wo sind die offenen Punkte auszufüllen?
  const bloecke = [...erwaegungen.flatMap((a) => [...a.bloecke, ...(a.unter ?? []).flatMap((u) => u.bloecke)]), ...dispositiv.flat()].filter((b) => b.text);
  const offenBei = Object.fromEntries(offen.map((t) => {
    const b = bloecke.find((x) => x.text.includes(`[${t}]`));
    return [t, (b?.stellen?.find((s) => s.text.includes(`[${t}]`)) ?? b)?.quelle ?? []];
  }));
  const quellen = { ueberschuss: topfRechnung(), offen: offenBei, beitrag: { ...Object.fromEntries(kinderIds.map((id) => [id, kindRechnung(id)])), [A]: eheRechnung(A), [B]: eheRechnung(B) } };

  return { phasen, erwaegungen, dispositiv, offen, warnungen, quellen };
}
