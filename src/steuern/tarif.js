// Steuer eines Elternteils für ein Jahr, in Franken. Regeln und Fundstellen: docs/steuern.md.
import { BERUFSPAUSCHALE, BUND_MINDESTENS, DEGRESSIV_PROZENT, PERSONALSTEUER, STEUERJAHRE, VERPFLEGUNG } from './daten.js';

const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
const hundert = (x) => Math.floor(Math.max(0, x) / 100) * 100;
const summe = (l) => l.reduce((a, x) => a + x, 0);

// Steuer je Einheit (§ 57 StG LU)
export function kantonstarif(jahr, tarif, einkommen) {
  const { stufen, satz } = STEUERJAHRE[jahr].kanton[tarif];
  let rest = hundert(einkommen);
  if (rest > summe(stufen.map((s) => s[1]))) return r2((rest * satz) / 100);
  let steuer = 0;
  for (const [prozent, breite] of stufen) {
    const teil = Math.min(rest, breite);
    steuer += teil * prozent;
    rest -= teil;
  }
  return r2(steuer / 100);
}

// Direkte Bundessteuer (Art. 36 DBG) nach Ermässigung für `kinder` Kinder im Haushalt
export function bundestarif(jahr, tarif, einkommen, kinder = 0) {
  const { bund } = STEUERJAHRE[jahr];
  const { stufen, ganz } = bund[tarif];
  const e = hundert(einkommen);
  let steuer = 0;
  if (e >= ganz) steuer = e * 0.115;
  else {
    const s = stufen.findLast(([ab]) => e >= ab);
    // Der Bund rundet auf 5 Rappen ab
    if (s) steuer = Math.floor(r2((s[1] + ((e - s[0]) / 100) * s[2]) * 20)) / 20;
  }
  if (tarif === 'familie') steuer -= kinder * bund.ermaessigungKind;
  return steuer < BUND_MINDESTENS ? 0 : r2(steuer);
}

// a = { jahr, einheiten, familie, kinderImHaushalt, lohn, einkuenfte, fahrkosten, verpflegung, unterhalt, weitereAbzuege,
//       kinder: [{ abzug: 0–1, eigenbetreuung: 0–1, fremdbetreuung, anteil: 0–1 }] }
// `einkuenfte` enthält den Lohn; `anteil` kürzt den Höchstabzug für Drittbetreuung, wenn beide Eltern betreuen.
export function berechneSteuern(a) {
  const { kanton, bund } = STEUERJAHRE[a.jahr];
  const tarif = a.familie ? 'familie' : 'allein';
  const { min, max, prozent } = BERUFSPAUSCHALE;
  const pauschale = a.lohn > 0 ? Math.min(max, Math.max(min, (a.lohn * prozent) / 100)) : 0;
  const kinderabzuege = summe(a.kinder.map((k) => k.abzug));

  const rein = (d) => {
    const abzuege = [
      { text: 'Fahrkosten', betrag: a.lohn > 0 ? Math.min(d.fahrkosten, a.fahrkosten) : 0 },
      { text: 'Auswärtige Verpflegung', betrag: a.lohn > 0 ? Math.min(VERPFLEGUNG, a.verpflegung) : 0 },
      { text: 'Übrige Berufskosten (Pauschale)', betrag: Math.min(pauschale, a.lohn) },
      { text: 'Bezahlte Unterhaltsbeiträge', betrag: a.unterhalt },
      { text: 'Versicherungen', betrag: d.versicherung + (a.lohn > 0 ? 0 : d.versicherungOhneVorsorge) + kinderabzuege * d.versicherungKind },
      { text: 'Weitere Abzüge', betrag: a.weitereAbzuege },
    ];
    return { abzuege, reineinkommen: Math.max(0, a.einkuenfte - summe(abzuege.map((x) => x.betrag))) };
  };
  const drittbetreuung = (hoechstens) => summe(a.kinder.map((k) => Math.min(k.fremdbetreuung, hoechstens * k.anteil)));
  const fertig = ({ abzuege, reineinkommen }, sozial) => ({
    abzuege: [...abzuege, ...sozial].filter((x) => x.betrag > 0).map((x) => ({ ...x, betrag: r2(x.betrag) })),
    reineinkommen: r2(reineinkommen),
    steuerbar: hundert(reineinkommen - summe(sozial.map((x) => x.betrag))),
  });

  const k = rein(kanton);
  const staat = fertig(k, [
    { text: 'Kinderabzug', betrag: kinderabzuege * kanton.kind },
    { text: 'Eigenbetreuung', betrag: summe(a.kinder.map((x) => x.eigenbetreuung)) * kanton.eigenbetreuung },
    { text: 'Fremdbetreuung', betrag: drittbetreuung(kanton.fremdbetreuung) },
    { text: 'Degressiver Sozialabzug', betrag: Math.max(0, ((kanton.degressiv[tarif] - k.reineinkommen) * DEGRESSIV_PROZENT) / 100) },
  ]);
  staat.jeEinheit = kantonstarif(a.jahr, tarif, staat.steuerbar);
  staat.steuer = r2(Math.min(staat.jeEinheit * a.einheiten, (staat.steuerbar * kanton[tarif].hoechstens) / 100));

  const direkte = fertig(rein(bund), [
    { text: 'Fremdbetreuung', betrag: drittbetreuung(bund.fremdbetreuung) },
    { text: 'Kinderabzug', betrag: kinderabzuege * bund.kind },
  ]);
  direkte.steuer = bundestarif(a.jahr, tarif, direkte.steuerbar, a.kinderImHaushalt);

  return { tarif, kanton: staat, bund: direkte, personalsteuer: PERSONALSTEUER, total: r2(staat.steuer + direkte.steuer + PERSONALSTEUER) };
}
