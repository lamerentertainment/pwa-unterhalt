// Formular der Oberfläche und seine Übersetzung in einen Fall (src/fall.js).
//
// Beträge sind Zeichenketten. Werte, die je Phase verschieden sein können, stehen in einer Karte
// { [phasenId]: Wert }. Ein leeres Feld übernimmt den Wert der vorherigen Phase; «0» beendet ihn.
import { GRUNDBETRAG, gueltig } from '../einstellungen.js';
import { grundbetragErwachsen, grundbetragKind } from '../rechnen/bedarf.js';
import { folgemonatNachGeburtstag, schlagePhasenVor } from '../rechnen/phasen.js';
import { F, partei } from '../texte/sprache.js';

export const VERFAHREN = [
  { id: 'eheschutz', text: 'Eheschutz', zivilstand: 'verheiratet' },
  { id: 'vorsorglich', text: 'Vorsorgliche Massnahmen im Scheidungsverfahren', zivilstand: 'verheiratet' },
  { id: 'scheidung', text: 'Scheidung', zivilstand: 'geschieden' },
  { id: 'kindesunterhalt', text: 'Kindesunterhalt (Eltern nicht verheiratet)', zivilstand: 'unverheiratet' },
];
export const BEZEICHNUNGEN = [
  { id: 'elternteil', m: 'Vater', w: 'Mutter' },
  { id: 'gesuchsteller', m: 'Gesuchsteller', w: 'Gesuchstellerin' },
  { id: 'gesuchsgegner', m: 'Gesuchsgegner', w: 'Gesuchsgegnerin' },
  { id: 'klaeger', m: 'Kläger', w: 'Klägerin' },
  { id: 'beklagter', m: 'Beklagter', w: 'Beklagte' },
];
export const STATUS = [
  { id: '', text: '–' },
  { id: 'belegt', text: 'belegt' },
  { id: 'anerkannt', text: 'anerkannt' },
  { id: 'bestritten', text: 'bestritten' },
  { id: 'nicht_belegt', text: 'nicht belegt' },
  { id: 'pauschale', text: 'Pauschale' },
];
export const STUFEN = [
  { id: 'be', text: 'betreibungsrechtlich', kurz: 'betreibungsr.' },
  { id: 'steuern', text: 'familienrechtlich, Steuern', kurz: 'fam.: Steuern' },
  { id: 'pauschale', text: 'familienrechtlich, Pauschale', kurz: 'fam.: Pauschale' },
  { id: 'uebrige', text: 'familienrechtlich, übrige', kurz: 'fam.: übrige' },
  { id: 'vorsorge', text: 'familienrechtlich, Altersvorsorge (nicht im Betreuungsunterhalt)', kurz: 'fam.: Vorsorge' },
];

let zaehler = 0;
export const neueId = (art) => `${art}${Date.now().toString(36)}${(zaehler += 1).toString(36)}`;

// bezug (nur Kinder): Elternteil, dem die Leistung ausgerichtet wird
// fundstellen: Stellen im eingelesenen PDF, siehe belege/uebernahme.js
export const neuerPosten = (text = '') => ({ id: neueId('p'), text, betraege: {}, hypothetisch: false, bezug: '', beleg: '', fundstellen: [], wuerdigung: '' });
// art: '' | 'grundbetrag' (Standardwert) | 'wohnkosten' (abzüglich Anteil der Kinder) | 'wohnanteil'
export const neuePosition = (text = '', stufe = 'be', art = '') => ({
  id: neueId('p'), art, text, stufe, bei: '', status: '', betraege: {}, herleitung: '', beleg: '', fundstellen: [], wuerdigung: '',
});
export const neuePhase = (ab = '', grund = '') => ({ id: neueId('f'), ab, grund });
export const neueAnpassung = (phase = '') => ({ id: neueId('a'), phase, art: 'ueberschussanteil', kind: '', betrag: '', grund: '' });

const neuerElternteil = (id, geschlecht) => ({
  id, bezeichnung: 'elternteil', belegname: '', geschlecht, partnerschaft: false, vermoegen: '', wuerdigungEinkommen: '', wuerdigungBedarf: '',
  einkommen: [neuerPosten('Nettolohn inkl. Anteil 13. Monatslohn')],
  bedarf: [
    neuePosition('Grundbetrag', 'be', 'grundbetrag'), neuePosition('Wohnkosten', 'be', 'wohnkosten'), neuePosition('Krankenkasse (KVG)'),
    neuePosition('Arbeitsweg'), neuePosition('Auswärtige Verpflegung'), neuePosition('Gesundheitskosten'),
    neuePosition('Steuern', 'steuern'), neuePosition('Kommunikations- und Versicherungspauschale', 'pauschale'), neuePosition('Zusatzversicherung (VVG)', 'uebrige'),
  ],
  sparquote: {}, betreuungsbedingt: {}, hoechstens: {}, mankoGrund: {},
  // gemeinde: '' = nicht schätzen, 'hand' = Einheiten von Hand; Einkünfte und Abzüge pro Jahr
  steuer: { gemeinde: '', konfession: 'andere', einheiten: '', familientarif: 'auto', einkuenfte: {}, abzuege: {} },
});

export function neuesKind(kinder = []) {
  const nr = Math.max(0, ...kinder.map((k) => Number(k.id.slice(1)) || 0)) + 1;
  return {
    id: `k${nr}`, name: '', belegname: '', geschlecht: 'w', geboren: '', einschulung: '', sekundarstufe: '', vermoegen: '', wuerdigungEinkommen: '', wuerdigungBedarf: '',
    einkommen: [neuerPosten('Familienzulagen')],
    bedarf: [
      neuePosition('Grundbetrag', 'be', 'grundbetrag'), neuePosition('Wohnkostenanteil', 'be', 'wohnanteil'), neuePosition('Krankenkasse (KVG)'), neuePosition('Fremdbetreuung'),
      neuePosition('Steueranteil', 'steuern'), neuePosition('Zusatzversicherung (VVG)', 'uebrige'),
    ],
    obhut: {}, anteilE1: {},
  };
}

export function leeresFormular() {
  return {
    name: '', verfahren: 'eheschutz', ehegattenunterhalt: true,
    eltern: [neuerElternteil('e1', 'm'), neuerElternteil('e2', 'w')],
    kinder: [neuesKind()], phasen: [neuePhase()], bis: '', anpassungen: [],
    dossiers: [], // eingelesene PDFs: { id: Prüfsumme, datei, akte: Aktennummer, kuerzel: 'kläg.Bel.', von: einreichender Elternteil }; die Dateien liegen in belege/speicher.js
    wuerdigung: { obhut: '', ueberschuss: '', beteiligung: '', ehegatte: '' },
    teuerung: 'offen', teuerungStand: '', teuerungPunkte: '',
    geleistet: { aktiv: false, von: 'e1', betrag: '', zeitraum: '' },
  };
}

// PDFs, die zu einem Fall gehören; ältere Fälle kennen nur die Fundstellen. Verträgt auch ungeprüfte Daten.
export function dossiersVon(f) {
  const l = new Map();
  const nimm = (id, datei) => { if (typeof id === 'string' && id && !l.has(id)) l.set(id, { id, datei: String(datei ?? '') || 'Dossier' }); };
  for (const d of f?.dossiers ?? []) nimm(d?.id, d?.datei);
  for (const p of [...(f?.eltern ?? []), ...(f?.kinder ?? [])]) for (const x of [...(p?.einkommen ?? []), ...(p?.bedarf ?? [])]) for (const s of x?.fundstellen ?? []) nimm(s?.pdf, s?.datei);
  return [...l.values()];
}
export function entferneDossier(f, id) {
  f.dossiers = f.dossiers.filter((d) => d.id !== id);
  for (const p of [...f.eltern, ...f.kinder]) for (const x of [...p.einkommen, ...p.bedarf]) x.fundstellen = x.fundstellen.filter((s) => s.pdf !== id);
}

// --- Werte je Phase

export function wertAm(karte, phasen, i) {
  for (let j = i; j >= 0; j -= 1) {
    const w = karte[phasen[j].id];
    if (w != null && w !== '') return w;
  }
  return '';
}

function* karten(f) {
  for (const p of [...f.eltern, ...f.kinder]) for (const x of [...p.einkommen, ...p.bedarf]) yield x.betraege;
  for (const e of f.eltern) yield* [e.sparquote, e.betreuungsbedingt, e.hoechstens, e.mankoGrund, e.steuer.einkuenfte, e.steuer.abzuege];
  for (const k of f.kinder) yield* [k.obhut, k.anteilE1];
}

// Phase zeitlich einordnen. Wird sie die erste, übernimmt sie die Werte der bisherigen ersten.
export function fuegePhaseEin(f, ab, grund = '') {
  const da = f.phasen.find((p) => p.ab === ab);
  if (da) {
    if (grund && !da.grund.includes(grund)) da.grund = [da.grund, grund].filter(Boolean).join('; ');
    return da;
  }
  const neu = neuePhase(ab, grund);
  const alteErste = f.phasen[0];
  const i = ab ? f.phasen.findIndex((p) => p.ab && p.ab > ab) : -1;
  f.phasen.splice(i < 0 ? f.phasen.length : i, 0, neu);
  if (f.phasen[0].id === neu.id && alteErste) for (const k of karten(f)) if (k[alteErste.id] != null) k[neu.id] = k[alteErste.id];
  return neu;
}

// Phase löschen; die folgende behält die Werte, die sie bisher übernommen hat. War es die erste, beginnt die folgende an ihrem Datum.
export function loeschePhase(f, id) {
  const i = f.phasen.findIndex((p) => p.id === id);
  if (i < 0 || f.phasen.length === 1) return;
  const folgende = f.phasen[i + 1];
  for (const k of karten(f)) {
    if (folgende) {
      const w = wertAm(k, f.phasen, i + 1);
      if (w !== '') k[folgende.id] = w;
    }
    delete k[id];
  }
  if (i === 0) folgende.ab = f.phasen[0].ab;
  f.anpassungen = f.anpassungen.filter((a) => a.phase !== id);
  f.phasen.splice(i, 1);
}

export function loescheKind(f, id) {
  f.kinder = f.kinder.filter((k) => k.id !== id);
  f.anpassungen = f.anpassungen.filter((a) => a.kind !== id);
}

export function phasenVorschlaege(f) {
  const von = f.phasen[0]?.ab;
  if (!von) return [];
  const kinder = f.kinder.filter((k) => k.geboren).map((k) => ({
    name: k.name || 'Kind', geboren: k.geboren, einschulung: k.einschulung || undefined, sekundarstufe: k.sekundarstufe || undefined,
  }));
  return schlagePhasenVor({ von, kinder }).slice(1).filter((p) => (!f.bis || p.ab <= f.bis) && !f.phasen.some((x) => x.ab === p.ab));
}

// --- Beträge

// «1'390.50», «Fr. 1390», «16080/12» → Rappen; leer → null
export function betrag(eingabe) {
  const s = String(eingabe ?? '').replace(/fr\.?|chf/gi, '').replace(/['’`\s]/g, '').replace(/\.-+$/, '').replace(',', '.');
  if (!s) return null;
  const m = /^(\d{1,9}(?:\.\d{1,2})?)(?:\/(\d{1,3}))?$/.exec(s);
  if (!m || m[2] === '0') throw new Error('kein gültiger Betrag');
  return Math.round((Number(m[1]) * 100) / Number(m[2] ?? 1));
}

export const istVolljaehrig = (k, ab) => Boolean(k.geboren && ab && ab >= folgemonatNachGeburtstag(k.geboren, 18));

// Standardwert des Grundbetrags; null, wenn Angaben fehlen
export function grundbetragStandard(f, person, i) {
  const ab = f.phasen[i].ab;
  if (!ab || ab < GRUNDBETRAG[0].ab) return null;
  if (f.kinder.some((k) => k.id === person.id)) {
    if (!person.geboren) return null;
    // Volljährige: kein Standard, die Wohnsituation entscheidet
    return istVolljaehrig(person, ab) ? null : grundbetragKind(person.geboren, ab);
  }
  const betreut = f.kinder.some((k) => !istVolljaehrig(k, ab) && [person.id, 'alternierend'].includes(wertAm(k.obhut, f.phasen, i)));
  const allein = grundbetragErwachsen('alleinstehend', ab);
  const zuschlag = betreut ? grundbetragErwachsen('alleinerziehend', ab) - allein : 0;
  return (person.partnerschaft ? gueltig(GRUNDBETRAG, ab).paar / 2 : allein) + zuschlag;
}

export function namenVon(f) {
  const n = {};
  for (const e of f.eltern) n[e.id] = BEZEICHNUNGEN.find((b) => b.id === e.bezeichnung)?.[e.geschlecht] ?? e.id;
  f.kinder.forEach((k, i) => { n[k.id] = k.name.trim() || `Kind ${i + 1}`; });
  return n;
}

// Kennungen in Meldungen des Rechenkerns durch Namen ersetzen
export const lesbar = (text, namen) => text.replace(/\b[ek]\d+\b/g, (id) => namen[id] ?? id);

// --- Übersetzung

const leer = (s) => !String(s ?? '').trim();
const wenn = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v != null && v !== false));

// Ergebnis: { fall, fehler: [{ ort, text }] }; fall ist nur ohne Fehler verwendbar.
export function zuFall(f) {
  const fehler = [];
  const melde = (ort, text) => fehler.push({ ort, text });
  const lies = (x, ort) => {
    try {
      return betrag(x) ?? 0;
    } catch {
      melde(ort, `«${x}» ist kein gültiger Betrag.`);
      return 0;
    }
  };
  const namen = namenVon(f);
  const verfahren = VERFAHREN.find((v) => v.id === f.verfahren);
  const ehe = f.ehegattenunterhalt && verfahren.zivilstand !== 'unverheiratet';

  if (partei(f.eltern[0]).kurz === partei(f.eltern[1]).kurz) melde('Parteien', 'Beide Eltern haben die gleiche Bezeichnung.');
  const doppelt = f.kinder.map((k) => namen[k.id]).filter((n, i, l) => l.indexOf(n) !== i);
  if (doppelt.length) melde('Kinder', `Der Name «${doppelt[0]}» kommt mehrfach vor.`);
  if (!f.kinder.length && !ehe) melde('Kinder', 'Es ist kein Kind erfasst und kein Ehegattenunterhalt zu prüfen.');
  f.phasen.forEach((p, i) => {
    if (!p.ab) melde('Phasen', `Beginn von Phase ${i + 1} fehlt.`);
    else if (i && f.phasen[i - 1].ab >= p.ab) melde('Phasen', `Phase ${i + 1} muss nach Phase ${i} beginnen.`);
  });
  if (f.bis && f.phasen.at(-1).ab > f.bis) melde('Phasen', 'Das Ende liegt vor dem Beginn der letzten Phase.');

  const phasen = f.phasen.map((phase, i) => {
    const wo = f.phasen.length > 1 ? `, Phase ${i + 1}` : '';
    const am = (karte) => wertAm(karte, f.phasen, i);
    const obhutVon = Object.fromEntries(f.kinder.map((k) => [k.id, istVolljaehrig(k, phase.ab) ? '' : am(k.obhut)]));

    const einkommen = (p) => p.einkommen.flatMap((x) => {
      const b = lies(am(x.betraege), `${namen[p.id]}, ${x.text || 'Einkommen'}${wo}`);
      if (!b) return [];
      if (leer(x.text)) melde(`${namen[p.id]}, Einkommen`, 'Bezeichnung fehlt.');
      return [wenn({ id: x.id, text: x.text.trim(), betrag: b, hypothetisch: x.hypothetisch, bezug: f.kinder.includes(p) ? x.bezug : '', beleg: x.beleg.trim(), wuerdigung: x.wuerdigung.trim() })];
    });

    const rohwert = (p, x) => {
      const eingabe = am(x.betraege);
      if (eingabe !== '') return lies(eingabe, `${namen[p.id]}, ${x.text || 'Bedarf'}${wo}`);
      if (x.art !== 'grundbetrag' || !phase.ab) return 0;
      const s = grundbetragStandard(f, p, i);
      if (s == null) melde(`${namen[p.id]}, Grundbetrag${wo}`, p.geboren === '' ? 'Geburtsdatum oder Grundbetrag eingeben.' : 'Grundbetrag eingeben (kein Standardwert).');
      return s ?? 0;
    };
    const position = (x, b, mehr = {}) => wenn({
      id: x.id, text: x.text.trim(), betrag: b, stufe: x.stufe === 'be' ? 'be' : 'fam', etappe: x.stufe === 'be' ? '' : x.stufe,
      status: x.status, herleitung: x.herleitung.trim(), beleg: x.beleg.trim(), wuerdigung: x.wuerdigung.trim(), ...mehr,
    });
    const wohnanteil = { e1: 0, e2: 0 };

    const kinder = {};
    for (const k of f.kinder) {
      const voll = istVolljaehrig(k, phase.ab);
      const obhut = obhutVon[k.id];
      const alternierend = obhut === 'alternierend';
      if (!voll && !obhut) melde(`${namen[k.id]}${wo}`, 'Obhut angeben.');
      let e1 = 50;
      if (alternierend) {
        e1 = Number(am(k.anteilE1) || 50);
        if (!Number.isInteger(e1) || e1 < 1 || e1 > 99) {
          melde(`${namen[k.id]}${wo}`, 'Betreuungsanteil als ganze Zahl zwischen 1 und 99 eingeben.');
          e1 = 50;
        }
      }
      const bedarf = k.bedarf.flatMap((x) => {
        const b = rohwert(k, x);
        if (!b) return [];
        if (leer(x.text)) melde(`${namen[k.id]}, Bedarf`, 'Bezeichnung fehlt.');
        if (alternierend && x.art === 'grundbetrag' && !x.bei) {
          const a = Math.round((b * e1) / 100);
          return [position(x, a, { bei: 'e1' }), position(x, b - a, { bei: 'e2' })];
        }
        if (alternierend && !x.bei) melde(`${namen[k.id]}, ${x.text}${wo}`, 'Bei alternierender Obhut unter «Details» angeben, bei welchem Elternteil die Kosten anfallen.');
        if (x.art === 'wohnanteil') {
          const bei = x.bei || obhut;
          if (bei in wohnanteil) wohnanteil[bei] += b;
        }
        return [position(x, b, voll ? {} : { bei: x.bei })];
      });
      kinder[k.id] = {
        einkommen: einkommen(k), bedarf,
        ...(voll ? { volljaehrig: true } : { obhut, ...(alternierend && { betreuung: { e1, e2: 100 - e1 } }) }),
      };
    }

    const eltern = {};
    for (const e of f.eltern) {
      const bedarf = e.bedarf.flatMap((x) => {
        const b = rohwert(e, x);
        if (x.art !== 'wohnkosten' || !wohnanteil[e.id]) {
          if (b && leer(x.text)) melde(`${namen[e.id]}, Bedarf`, 'Bezeichnung fehlt.');
          return b ? [position(x, b)] : [];
        }
        const netto = b - wohnanteil[e.id];
        if (netto < 0) {
          melde(`${namen[e.id]}, ${x.text}${wo}`, 'Der Wohnkostenanteil der Kinder übersteigt die Wohnkosten. Hier die ganzen Wohnkosten eingeben, der Abzug erfolgt automatisch.');
          return [];
        }
        const abzug = `${F(b)} abzüglich Wohnkostenanteil der Kinder von ${F(wohnanteil[e.id])}`;
        return [position(x, netto, { herleitung: [x.herleitung.trim(), abzug].filter(Boolean).join('; ') })];
      });
      const bb = am(e.betreuungsbedingt);
      eltern[e.id] = {
        einkommen: einkommen(e), bedarf,
        sparquote: lies(am(e.sparquote), `${namen[e.id]}, Sparquote${wo}`),
        mankoBetreuungsbedingt: bb === 'ja' ? true : bb === 'hoechstens' ? lies(am(e.hoechstens), `${namen[e.id]}, Manko${wo}`) : false,
        mankoGrund: am(e.mankoGrund),
      };
    }

    const anpassungen = f.anpassungen.filter((a) => a.phase === phase.id).flatMap((a) => {
      const ort = `Anpassung${wo}`;
      if (leer(a.betrag)) return melde(ort, 'Betrag fehlt.') ?? [];
      if (leer(a.grund)) return melde(ort, 'Begründung fehlt.') ?? [];
      const brauchtKind = a.art !== 'ehegattenunterhalt_hoechstens';
      if (brauchtKind && !(obhutVon[a.kind])) return melde(ort, 'Minderjähriges Kind auswählen.') ?? [];
      return [{ art: a.art, ...(brauchtKind && { kind: a.kind }), betrag: lies(a.betrag, ort), grund: a.grund.trim() }];
    });
    return { ab: phase.ab, gruende: leer(phase.grund) ? [] : [phase.grund.trim()], eltern, kinder, anpassungen };
  });
  if (f.anpassungen.some((a) => !f.phasen.some((p) => p.id === a.phase))) melde('Anpassung', 'Phase auswählen.');

  const personen = [...f.eltern, ...f.kinder];
  const texte = (feld) => Object.fromEntries(personen.filter((p) => !leer(p[feld])).map((p) => [p.id, p[feld].trim()]));
  const g = f.geleistet;
  if (g.aktiv && (leer(g.betrag) || leer(g.zeitraum))) melde('Geleistete Zahlungen', 'Betrag und Zeitraum eingeben.');
  if (f.teuerung === 'ja' && (leer(f.teuerungStand) || leer(f.teuerungPunkte))) melde('Teuerung', 'Indexstand und Punkte eingeben.');
  const fall = {
    verfahren: f.verfahren, zivilstand: verfahren.zivilstand, ehegattenunterhalt: ehe,
    eltern: f.eltern.map(({ id, bezeichnung, geschlecht }) => ({ id, bezeichnung, geschlecht })),
    kinder: f.kinder.map(({ id, geschlecht, geboren }) => ({ id, name: namen[id], geschlecht, geboren })),
    phasen, bis: f.bis || undefined,
    vermoegen: Object.fromEntries(personen.filter((p) => !leer(p.vermoegen)).map((p) => [p.id, lies(p.vermoegen, `${namen[p.id]}, Vermögen`)])),
    teuerung: f.teuerung === 'nein' ? false : f.teuerung === 'ja' ? { stand: f.teuerungStand.trim(), punkte: f.teuerungPunkte.trim() } : undefined,
    geleistet: g.aktiv ? { von: g.von, betrag: lies(g.betrag, 'Geleistete Zahlungen'), zeitraum: g.zeitraum.trim() } : undefined,
    wuerdigung: { ...f.wuerdigung, einkommen: texte('wuerdigungEinkommen'), bedarf: texte('wuerdigungBedarf') },
  };
  return { fall, fehler: fehler.filter((x, i) => fehler.findIndex((y) => y.ort === x.ort && y.text === x.text) === i) };
}
