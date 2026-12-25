// Belegarten erkennen und Beträge vorschlagen. Reine Funktionen, ohne Browser.
// Jeder Treffer ist nur ein Vorschlag: Er trägt seine Fundstelle, und ein Mensch bestätigt ihn.
import { kasten } from './zeilen.js';
import { KUERZEL, stempelJeSeite, zellen } from './nummern.js';

// Vergleichsform: klein, ohne Umlautpunkte und Akzente
export const norm = (s) => s.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`´]/g, "'");

// --- Beträge

// «1'390.00», «1’390.–», «1 390.00», «413.--», «93'600»; ganze Zahlen ohne Trennzeichen nur mit `ganze`
const MIT_RAPPEN = /(?<![\d.,'’])(\d{1,3}(?:(?:['’‘`´] ?| )\d{3})+|\d+)(?:[.,](\d{2})(?!\d|[.,]\d)|[.,] ?[-–—]{1,2}(?!\d))/g;
const TAUSENDER = /(?<![\d.,'’])(\d{1,3}(?:['’‘`´] ?\d{3})+)(?![\d.,'’])/g;
const GANZE = /(?<![\d.,'’/])(\d{3,7})(?![\d.,'’/])/g;

export function betraege(text, ganze = false) {
  const out = [];
  for (const re of [MIT_RAPPEN, TAUSENDER, ...(ganze ? [GANZE] : [])]) {
    for (const m of text.matchAll(re)) {
      const von = m.index;
      const bis = von + m[0].length;
      if (out.some((x) => x.von < bis && x.bis > von)) continue;
      const rappen = Number(m[1].replace(/\D/g, '')) * 100 + Number(m[2] ?? 0);
      if (rappen > 0) out.push({ von, bis, rappen, minus: /[-–−]\s?$/.test(text.slice(0, von)), leerschlag: /\d \d/.test(m[1]) });
    }
  }
  return out.sort((a, b) => a.von - b.von);
}

// --- Rhythmus: Zahl der Monate, für die der Betrag gilt
const RHYTHMEN = [
  [1, /\bmonat|\bmtl\b|\/ ?mt\b|\bpro mt\b|(?:januar|februar|marz|april|mai|juni|juli|august|september|oktober|november|dezember) 20\d\d/],
  [3, /quartal|vierteljahr|\b3 monate/],
  [6, /semester|halbjahr|\b6 monate/],
  [12, /\bjahr|\bjahrlich|\bp\. ?a\.|\bper annum|\b12 monate/],
];
export function rhythmus(text) {
  const t = norm(text);
  const treffer = [3, 6, 12, 1].filter((n) => RHYTHMEN.find((r) => r[0] === n)[1].test(t));
  // «12 Monate» und «Jahresprämie, zahlbar monatlich» sind mehrdeutig: nur eindeutige Angaben zählen
  const ohneMonat = treffer.filter((n) => n !== 1);
  if (ohneMonat.length === 1 && (treffer.length === 1 || /\d+ monate/.test(t))) return ohneMonat[0];
  return treffer.length === 1 ? treffer[0] : null;
}

// Volle Monate zwischen zwei Daten «01.03.2025 … 31.12.2025» in einem Text
export function monateZwischen(text) {
  const d = [...text.matchAll(/(\d{1,2})\.\s?(\d{1,2})\.\s?(20\d\d)/g)].map((m) => ({ t: +m[1], m: +m[2], j: +m[3] }));
  if (d.length < 2) return null;
  const n = (d[1].j - d[0].j) * 12 + d[1].m - d[0].m + 1;
  return n >= 1 && n <= 12 ? n : null;
}

// --- Belegarten
// merkmale: [Muster, Gewicht]; ab 3 Punkten gilt die Art.
// suche: [{ ziel, muster: [in der Reihenfolge der Verlässlichkeit], nicht?, alle?, monate? }]
// ziel: { feld, art? | text, rolle: 'eltern' | 'kind' | 'alle' }
const TOTAL = /\btotal\b|\bsumme\b|rechnungsbetrag|zu bezahlen|zu ihren lasten|zahlbar/;
const Z = {
  lohn: { feld: 'einkommen', text: 'Nettolohn inkl. Anteil 13. Monatslohn', rolle: 'eltern' },
  ersatz: { feld: 'einkommen', text: 'Ersatzeinkommen', rolle: 'eltern' },
  zulage: { feld: 'einkommen', text: 'Familienzulagen', rolle: 'kind' },
  wohnen: { feld: 'bedarf', art: 'wohnkosten', text: 'Wohnkosten', rolle: 'eltern' },
  kvg: { feld: 'bedarf', text: 'Krankenkasse (KVG)', rolle: 'alle' },
  vvg: { feld: 'bedarf', text: 'Zusatzversicherung (VVG)', stufe: 'uebrige', rolle: 'alle' },
  gesundheit: { feld: 'bedarf', text: 'Gesundheitskosten', rolle: 'alle' },
  steuern: { feld: 'bedarf', text: 'Steuern', stufe: 'steuern', rolle: 'eltern' },
  weg: { feld: 'bedarf', text: 'Arbeitsweg', rolle: 'eltern' },
  betreuung: { feld: 'bedarf', text: 'Fremdbetreuung', rolle: 'kind' },
};
export const ZIELE = Z;

export const ARTEN = [
  { id: 'lohnausweis', text: 'Lohnausweis', merkmale: [[/lohnausweis|certificat de salaire/, 4], [/nettolohn/, 1], [/bruttolohn total/, 1], [/quellensteuerabzug/, 1]],
    ganze: true, monate: 12,
    suche: [{ ziel: Z.lohn, muster: [/^\s*11\b.*nettolohn/, /nettolohn/], nicht: /bruttolohn/ }],
    hinweis: 'Der Lohnausweis enthält auch ausbezahlte Familienzulagen. Diese gehören zum Einkommen des Kindes und sind hier abzuziehen.' },
  { id: 'lohnabrechnung', text: 'Lohnabrechnung', merkmale: [[/lohnabrechnung|salarabrechnung|gehaltsabrechnung|lohnblatt/, 4], [/nettolohn/, 1], [/\bahv\b/, 1], [/bruttolohn/, 1], [/auszahlung/, 1]],
    monate: 1, monateFest: true,
    suche: [{ ziel: Z.lohn, muster: [/nettolohn|netto ?salar/, /auszahlung/] }],
    hinweis: 'Monatslohn. Anteil am 13. Monatslohn und Familienzulagen prüfen.' },
  { id: 'miete', text: 'Mietvertrag', merkmale: [[/mietvertrag|mietzinsanpassung|mietzinserhohung|mietzinsanderung|mietzinsrechnung/, 4], [/\bvermieter/, 1], [/\bmieter/, 1], [/nettomiet|bruttomiet|mietzins/, 1], [/nebenkosten/, 1]],
    monate: 1,
    suche: [{ ziel: Z.wohnen, muster: [/bruttomiet|mietzins brutto|brutto-?mietzins|(?:total|gesamt)\D*miet|miet\D*(?:total|inkl)|\btotal\b/, /mietzins|\bmiete\b/], nicht: /kaution|depot|parkplatz|einstell|garage|referenz|bisher/ }],
    hinweis: 'Parkplatz und Garage sind nicht enthalten.' },
  { id: 'hypothek', text: 'Hypothekarzins', merkmale: [[/hypothekarzins|hypothekarvertrag|zinsabrechnung|festhypothek|saron-?hypothek/, 4], [/hypothek/, 1], [/amortisation/, 1]],
    suche: [{ ziel: Z.wohnen, muster: [/(?:hypothekar)?zins(?:betrag|en)?\b.*total|total.*zins/, /hypothekarzins|\bzins\b/], nicht: /amortisation|zinssatz/ }],
    hinweis: 'Amortisation ist nicht enthalten. Unterhalts- und Nebenkosten der Liegenschaft fehlen noch.' },
  { id: 'krankenkasse', text: 'Krankenkassenpolice', merkmale: [[/versicherungspolice|versicherungsausweis|pramienrechnung|pramienubersicht|\bpolice\b/, 3], [/grundversicherung/, 1], [/zusatzversicherung/, 1], [/krankenversicherung|krankenkasse|krankenpflege/, 2], [/\bkvg\b/, 1], [/\bvvg\b/, 1], [/franchise/, 1], [/\bpramie/, 1]],
    monate: 1,
    suche: [
      { ziel: Z.kvg, muster: [/obligatorische krankenpflege|grundversicherung|\bokp\b|\bkvg\b/], alle: true, nicht: /\btotal|umweltabgabe|verbilligung|gesetz|rabatt|gunsten/ },
      { ziel: Z.vvg, muster: [/\bvvg\b|zusatzversicherung|spitalzusatz|spitalversicherung|zahnversicherung/], alle: true, nicht: /\btotal|gesetz|\bkvg\b|rabatt|gunsten/ },
    ] },
  { id: 'gesundheit', text: 'Leistungsabrechnung Krankenkasse', merkmale: [[/leistungsabrechnung|kostenbeteiligung/, 4], [/selbstbehalt/, 1], [/franchise/, 1]],
    suche: [{ ziel: Z.gesundheit, muster: [/(?:total|summe).*(?:kostenbeteiligung|zu ihren lasten)|kostenbeteiligung.*total/, /zu ihren lasten|kostenbeteiligung/] }],
    hinweis: 'Nur regelmässig anfallende, ungedeckte Kosten gehören zum Bedarf.' },
  { id: 'steuern', text: 'Steuerrechnung', merkmale: [[/steuerrechnung|steuerveranlagung|veranlagungsverfugung|schlussrechnung|akontorechnung/, 4], [/steueramt\b|steuerverwaltung/, 2], [/bundessteuer|gemeindesteuer|staatssteuer|staats- und/, 2], [/steuerbares einkommen/, 1]],
    monate: 12,
    suche: [{ ziel: Z.steuern, muster: [/geschuldete steuer|(?:total|summe).*steuer|steuer.*total|steuerbetrag/, TOTAL], vorzug: /geschuldete steuer/, nicht: /einfache|\beinf\.|steuerbar|einkommen|vermogen|bereits|verrechnung|zins/ }],
    hinweis: 'Frühere Steuern beruhen oft auf gemeinsamer Veranlagung. Massgebend ist die voraussichtliche Belastung nach der Trennung.' },
  { id: 'betreuung', text: 'Fremdbetreuung', merkmale: [[/kindertagesstatte|\bkita\b|kinderkrippe|tagesfamilie|mittagstisch|tagesstruktur|\bhort\b/, 4], [/betreuung/, 1], [/elternbeitrag|monatspauschale/, 1]],
    suche: [{ ziel: Z.betreuung, muster: [TOTAL, /elternbeitrag|monatspauschale|betreuungskosten/] }] },
  { id: 'arbeitsweg', text: 'Abonnement öffentlicher Verkehr', merkmale: [[/generalabonnement|\bga 2\. klasse|verbundabo|verbundabonnement|streckenabo|jahresabo|monatsabo|passepartout/, 4], [/2\. klasse/, 1], [/\bzonen?\b/, 1]],
    suche: [{ ziel: Z.weg, muster: [TOTAL, /abonnement|\babo\b|\bpreis\b/] }],
    hinweis: 'Nur zu berücksichtigen, soweit für den Arbeitsweg nötig.' },
  { id: 'zulagen', text: 'Familienzulagen', merkmale: [[/familienzulagen|kinderzulagen?/, 2], [/ausbildungszulage/, 2], [/familienausgleichskasse|ausgleichskasse/, 2], [/verfugung|entscheid|bestatigung/, 1]],
    monate: 1,
    suche: [{ ziel: Z.zulage, muster: [/kinderzulage|ausbildungszulage|familienzulage/], alle: true, nicht: /\btotal|gesetz/ }] },
  { id: 'taggeld', text: 'Taggeld oder Rente', merkmale: [[/taggeldabrechnung|arbeitslosenkasse|rentenverfugung|invalidenrente|krankentaggeld/, 4], [/vers(?:icherter|\.) ?verdienst|kontrollierte tage/, 4], [/taggeld/, 1], [/\bauszahlung/, 1]],
    monate: 1,
    suche: [{ ziel: Z.ersatz, muster: [/netto.*|auszahlung/, /monatliche rente|invalidenrente|\brente\b/] }],
    hinweis: 'Taggelder schwanken je nach Zahl der Arbeitstage. Durchschnitt mehrerer Monate prüfen.' },
];
export const artVon = (id) => ARTEN.find((a) => a.id === id);

export function erkenneArt(zeilen) {
  const text = norm(zeilen.map((z) => z.text).join('\n'));
  const kopf = norm(zeilen.slice(0, Math.max(6, Math.ceil(zeilen.length / 4))).map((z) => z.text).join('\n'));
  // Titel stehen in Briefen oft erst unter der Anschrift: kurze Zellen, die mit dem Merkmal beginnen
  const titel = zeilen.flatMap((z) => zellen(z)).map((c) => norm(c.text)).filter((c) => c.length < 40);
  // Hauptmerkmale zählen nur im Kopf oder als Titel voll: «Lohnausweis» in einer Beilagenliste macht noch keinen
  const punkte = ARTEN.map((a) => ({ a, p: a.merkmale.reduce((n, [re, g]) => n + (re.test(kopf) || (g >= 4 && titel.some((c) => c.search(re) === 0)) ? g : re.test(text) ? Math.min(1, g) : 0), 0) }))
    .sort((x, y) => y.p - x.p);
  return punkte[0].p >= 3 && punkte[0].p > punkte[1].p ? punkte[0].a.id : null;
}

// --- Personen
const tokens = (s) => norm(s).split(/[^a-z0-9]+/).filter((t) => t.length > 1);
function aehnlich(a, b) {
  if (a === b) return true;
  // ein Lesefehler ist erlaubt, aber nur in längeren Namen und bei gleicher Länge
  return a.length >= 6 && a.length === b.length && [...a].filter((c, i) => c !== b[i]).length === 1;
}
// personen: [{ id, name, rolle: 'eltern' | 'kind' }]. Der Vorname muss vorkommen; der volle Name schlägt den Vornamen.
export function personenIn(text, personen) {
  const da = tokens(text);
  const hat = (t) => da.some((x) => aehnlich(x, t));
  const treffer = personen.map((p) => ({ p, t: tokens(p.name) })).filter(({ t }) => t.length && hat(t[0]))
    .map(({ p, t }) => ({ id: p.id, voll: t.every(hat) }));
  return (treffer.some((x) => x.voll) ? treffer.filter((x) => x.voll) : treffer).map((x) => x.id);
}

// --- Belege aus Seiten bilden. Zusammengelegt wird nur bei einer Seitenzahl ab 2 («Seite 2 von 3») oder gleichem
// Stempel; alles andere bleibt getrennt und lässt sich von Hand verbinden.
// kuerzel: wie die Belege dieses Dossiers zitiert werden, wenn der Stempel die Partei nicht nennt
export function bildeBelege(seiten, kuerzel = KUERZEL.elternteil) {
  const stempel = stempelJeSeite(seiten);
  const belege = [];
  for (const s of seiten) {
    const art = erkenneArt(s.zeilen);
    const kopf = norm(s.zeilen.slice(0, 5).map((z) => z.text).join(' '));
    const folge = /seite [2-9]\d*\b/.test(norm(s.zeilen.map((z) => z.text).join(' '))) && !/seite 1\b/.test(kopf);
    const vor = belege.at(-1);
    const st = stempel.get(s.nr);
    const nr = st ? `${st.kuerzel || kuerzel} ${st.zahl}` : '';
    if (vor && (nr ? nr === vor.nr : folge) && (!art || art === vor.art)) vor.seiten.push(s.nr);
    // Gestempelt wird meist nur die erste Seite: Eine unbekannte Seite ohne Stempel gehört wohl zum Beleg davor
    else if (!nr && stempel.size > 1 && vor?.nr && (!art || art === vor.art)) belege.push({ id: `b${s.nr}`, art, seiten: [s.nr], nr: vor.nr, geerbt: true, pruefeNr: true });
    else belege.push({ id: `b${s.nr}`, art, seiten: [s.nr], nr, geerbt: false, pruefeNr: Boolean(st?.unsicher) });
  }
  return belege;
}

// --- Vorschläge

const franken = (r) => (r % 100 ? (r / 100).toFixed(2) : String(r / 100));
export const formel = (rappen, monate) => `${franken(rappen)}${monate > 1 ? `/${monate}` : ''}`;

function fund(seite, zeile, b) {
  const scores = zeile.stuecke.filter((s) => s.bis > b.von && s.von < b.bis && s.score != null).map((s) => s.score);
  return { seite: seite.nr, ...kasten(zeile, b.von, b.bis), zeile: zeile.text.trim(), unsicher: scores.some((s) => s < 0.9) };
}

// Formulare setzen den Betrag unter die Bezeichnung: gesucht ist der Betrag in derselben Spalte
function inSpalte(zeile, von, unten, kandidaten) {
  const alle = zellen(zeile);
  if (alle.length < 2) return kandidaten;
  const i = alle.findLastIndex((c) => c.von <= von);
  const rechts = alle[i + 1]?.x ?? Infinity;
  return kandidaten.filter((b) => {
    const k = kasten(unten, b.von, b.bis);
    return k.x + k.w > alle[i].x - 3 && k.x < rechts - 3;
  });
}

// Betrag zur Bezeichnung: rechts in derselben Zeile, sonst in den zwei Zeilen darunter ohne eigene Bezeichnung
function betragZu(zeilen, i, re, ganze) {
  const m = re.exec(norm(zeilen[i].text));
  const rechts = betraege(zeilen[i].text, ganze).filter((b) => !b.minus && b.von >= (m?.index ?? 0));
  if (rechts.length) return { i, b: rechts.at(-1), mehrere: rechts.length > 1, daneben: false };
  for (let j = i + 1; j <= i + 2 && j < zeilen.length; j += 1) {
    const b = inSpalte(zeilen[i], m?.index ?? 0, zeilen[j], betraege(zeilen[j].text, ganze).filter((x) => !x.minus));
    if (b.length) return /[a-z]{4}/.test(norm(zeilen[j].text)) ? null : { i: j, b: b.at(-1), mehrere: b.length > 1, daneben: true };
  }
  return null;
}

function treffer(seiten, suche, ganze) {
  for (const [rang, re] of suche.muster.entries()) {
    const out = [];
    for (const s of seiten) {
      s.zeilen.forEach((z, i) => {
        const t = norm(z.text);
        if (!re.test(t) || suche.nicht?.test(t)) return;
        const x = betragZu(s.zeilen, i, re, ganze);
        if (x) out.push({ ...x, seite: s, zeile: s.zeilen[x.i], bezeichnung: z, ort: i, rang });
      });
    }
    if (out.length) return suche.alle ? out : [(suche.vorzug && out.find((x) => suche.vorzug.test(norm(x.bezeichnung.text)))) ?? out.find((x) => TOTAL.test(norm(x.bezeichnung.text))) ?? out[0]];
  }
  return [];
}

// Person eines Treffers: in der Zeile, sonst im nächsten Abschnitt darüber
function personZu(t, personen) {
  for (let i = t.ort; i >= 0; i -= 1) {
    const text = t.seite.zeilen[i].text;
    const p = personenIn(text, personen);
    if (p.length === 1) return { id: p[0], unbekannt: false };
    if (p.length > 1) return null;
    if (/versicherte person|versicherte[rn]?:|versicherten-? ?n(?:r|ummer)|\bkind:/.test(norm(text))) return { id: '', unbekannt: true };
  }
  return null;
}

// Anschrift «Herr/Frau», darunter ein Name, der im Fall nicht vorkommt
function fremdeAnschrift(seite, personen) {
  return seite.zeilen.some((z, i) => {
    const anrede = zellen(z).find((c) => /^(herrn?|frau)$/.test(norm(c.text)));
    const name = anrede && seite.zeilen[i + 1] && zellen(seite.zeilen[i + 1]).find((c) => Math.abs(c.x - anrede.x) < 8);
    return name && !personenIn(name.text, personen).length;
  });
}

// beleg: { art, seiten: [nr] }, alle Seiten, personen, einreicher: Id des Elternteils
export function schlageVor(beleg, alleSeiten, personen, einreicher = '') {
  const art = artVon(beleg.art);
  if (!art) return [];
  const seiten = alleSeiten.filter((s) => beleg.seiten.includes(s.nr));
  const ganzerText = seiten.flatMap((s) => s.zeilen.map((z) => z.text)).join('\n');
  const out = [];
  for (const suche of art.suche) {
    const erlaubt = personen.filter((p) => suche.ziel.rolle === 'alle' || p.rolle === suche.ziel.rolle);
    for (const t of treffer(seiten, suche, art.ganze)) {
      const hinweise = [];
      let person = personZu(t, erlaubt);
      if (!person) {
        const imBeleg = [...new Set(seiten.flatMap((s) => s.zeilen.flatMap((z) => personenIn(z.text, erlaubt))))];
        person = { id: imBeleg.length === 1 ? imBeleg[0] : '', unbekannt: !imBeleg.length && fremdeAnschrift(seiten[0], personen) };
        if (imBeleg.length > 1) hinweise.push('Mehrere Personen im Beleg.');
      }
      if (!person.id) {
        const kinder = erlaubt.filter((p) => p.rolle === 'kind');
        if (!person.unbekannt && suche.ziel.rolle === 'kind' && kinder.length === 1) person = { id: kinder[0].id };
        else if (!person.unbekannt && suche.ziel.rolle !== 'kind' && einreicher) person = { id: einreicher };
        hinweise.push(person.unbekannt ? 'Die Person im Beleg ist im Fall nicht erfasst.' : 'Name im Beleg nicht eindeutig gefunden, Person prüfen.');
      }

      let monate = null;
      if (art.id === 'lohnausweis') {
        monate = seiten.flatMap((s) => s.zeilen).map((z) => monateZwischen(z.text)).find(Boolean) ?? null;
        if (monate && monate < 12) hinweise.push(`Der Lohnausweis umfasst nur ${monate} Monate.`);
      } else if (!art.monateFest) monate = rhythmus(t.bezeichnung.text) ?? rhythmus(t.zeile.text) ?? rhythmus(ganzerText);
      if (monate == null) {
        monate = art.monate ?? 1;
        if (!art.monate) hinweise.push('Zeitraum nicht erkannt, als Monatsbetrag eingesetzt.');
      }
      if (t.daneben) hinweise.push('Der Betrag steht nicht in derselben Zeile wie die Bezeichnung.');
      if (t.b.leerschlag) hinweise.push('Könnten auch zwei Zahlen nebeneinander sein.');
      if (t.mehrere) hinweise.push('Mehrere Beträge in der Zeile.');
      if (t.rang > 0) hinweise.push('Kein eindeutiges Total gefunden.');
      const f = fund(t.seite, t.zeile, t.b);
      if (f.unsicher) hinweise.push('Betrag unsicher gelesen.');

      const da = suche.alle && suche.ziel === Z.vvg && person.id && out.find((v) => v.ziel === Z.vvg && v.person === person.id);
      if (da && da.monate === monate) {
        da.rappen += t.b.rappen;
        da.funde.push(f);
        da.pruefen ||= hinweise.length > 0;
        continue;
      }
      out.push({ ziel: suche.ziel, person: person.id, rappen: t.b.rappen, monate, funde: [f], pruefen: hinweise.length > 0, hinweise });
    }
  }
  // Mietvertrag ohne Total: Nettomiete und Nebenkosten zusammenzählen
  if (art.id === 'miete' && out[0] && /netto/.test(norm(out[0].funde[0].zeile)) && out[0].monate === 1) {
    const nk = treffer(seiten, { muster: [/nebenkosten|akonto/], nicht: /nettomiet/ }, false)[0];
    if (nk) {
      out[0].rappen += nk.b.rappen;
      out[0].funde.push(fund(nk.seite, nk.zeile, nk.b));
      out[0].hinweise.push('Nettomiete und Nebenkosten zusammengezählt.');
      out[0].pruefen = true;
    }
  }
  // Police nur für eine Versicherungsart und eine Person: das Gesamttotal berücksichtigt auch die Rabatte
  if (art.id === 'krankenkasse') {
    const titel = seiten[0].zeilen.map((z) => /^police (grund|zusatz)versicherung/.exec(norm(z.text.trim()))?.[1]).find(Boolean);
    const total = titel && treffer(seiten, { muster: [/gesamttotal/] }, false)[0];
    const imBeleg = [...new Set(seiten.flatMap((s) => s.zeilen.filter((z) => /versicherten-? ?n(?:r|ummer)/.test(norm(z.text))).map((z) => personenIn(z.text, personen).join())))];
    if (total && imBeleg.length === 1) {
      const ziel = titel === 'grund' ? Z.kvg : Z.vvg;
      const id = imBeleg[0].includes(',') ? '' : imBeleg[0];
      out.splice(0, out.length, {
        ziel, person: id, rappen: total.b.rappen, monate: rhythmus(total.zeile.text) ?? 1, funde: [fund(total.seite, total.zeile, total.b)],
        pruefen: !id, hinweise: id ? [] : ['Die Person im Beleg ist im Fall nicht erfasst.'],
      });
    }
  }
  if (art.id === 'krankenkasse' && /verbilligung/.test(norm(ganzerText))) for (const v of out) if (v.ziel === Z.kvg) v.hinweise.push('Im Beleg ist eine Prämienverbilligung erwähnt.');
  // Zulagen im Lohnbeleg beziffern: Sie sind vom Nettolohn abzuziehen
  let hinweis = art.hinweis;
  if (['lohnausweis', 'lohnabrechnung'].includes(art.id)) {
    const zulagen = seiten.flatMap((s) => s.zeilen).filter((z) => {
      // nur Tabellenzeilen: kurze Bezeichnung, Betrag in einer späteren Spalte
      const c = zellen(z);
      const i = c.findIndex((x) => (x.text.length < 45 ? /kinderzulage|ausbildungszulage|familienzulage/ : /(?:kinder|ausbildungs|familien)zulagen?$/).test(norm(x.text)));
      return i >= 0 && c.slice(i + 1).some((x) => betraege(x.text, art.ganze).length);
    }).map((z) => betraege(z.text, art.ganze).filter((b) => !b.minus).at(-1)?.rappen).filter(Boolean);
    if (zulagen.length) {
      hinweis = `Enthält Familienzulagen von Fr. ${franken(zulagen.reduce((a, b) => a + b, 0))}. Sie gehören zum Einkommen der Kinder und sind hier abzuziehen.`;
      for (const v of out) v.pruefen = true;
    }
  }
  return out.map((v) => ({ ...v, hinweise: hinweis ? [...v.hinweise, hinweis] : v.hinweise, betrag: formel(v.rappen, v.monate) }));
}
