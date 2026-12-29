// OGer AG ZSU.2025.208 vom 21.4.2026, E. 3.6–3.11: alternierende Obhut 50/50, der Beklagte bezieht die Kinderzulagen.
// https://entscheidsuche.ch/view/AG_OG_001_ZSU-2025-208_2026-04-21
// Der Entscheid nennt nur die Summe der Kinderzulagen; sie ist hier hälftig auf die Kinder verteilt, was die Beiträge nicht beeinflusst.
import { fr } from '../../src/rechnen/geld.js';

const be = (text, x, bei) => ({ text, betrag: fr(x), stufe: 'be', ...(bei && { bei }) });
const steuern = (x, bei) => ({ text: 'Steuern', betrag: fr(x), stufe: 'fam', etappe: 'steuern', ...(bei && { bei }) });

const phase = ({ ab, k, b, zulagen, praemien }) => {
  const kind = (praemie, fremd) => ({
    obhut: 'alternierend', betreuung: { K: 50, B: 50 }, einkommen: [{ text: 'Kinderzulage', betrag: fr(zulagen / 2), bezug: 'B' }],
    bedarf: [be('Grundbetrag', 300, 'K'), be('Grundbetrag', 300, 'B'), be('Wohnkostenanteil', 250, 'K'), be('Wohnkostenanteil', 250, 'B'), be('Krankenkasse', praemie, 'K'), be('Fremdbetreuung', fremd, 'K'), steuern(50, 'K')],
  });
  const elternteil = ([lohn, bedarf, steuer]) => ({ einkommen: [{ text: 'Lohn', betrag: fr(lohn) }], bedarf: [be('Bedarf vor Steuern', bedarf), steuern(steuer)] });
  return { ab, eltern: { K: elternteil(k), B: elternteil(b) }, kinder: { C: kind(praemien[0], 132), D: kind(praemien[1], 111) } };
};

export const fall = {
  verfahren: 'vorsorglich', zivilstand: 'verheiratet', ehegattenunterhalt: true,
  eltern: [{ id: 'K', bezeichnung: 'klaeger', geschlecht: 'w' }, { id: 'B', bezeichnung: 'beklagter', geschlecht: 'm' }],
  kinder: [{ id: 'C', name: 'C.', geschlecht: 'w' }, { id: 'D', name: 'D.', geschlecht: 'w' }],
  phasen: [
    phase({ ab: '2023-12-01', k: [5430, 4335, 700], b: [13090, 3744, 1400], zulagen: 638, praemien: [123, 123] }),
    phase({ ab: '2025-01-01', k: [4750, 4333, 600], b: [12665, 3924, 1300], zulagen: 675, praemien: [136, 137] }),
    phase({ ab: '2026-01-01', k: [3800, 4217, 600], b: [12665, 3986, 1300], zulagen: 675, praemien: [157, 159] }),
    phase({ ab: '2026-03-01', k: [7125, 4574, 900], b: [12665, 3986, 1300], zulagen: 675, praemien: [157, 159] }),
  ],
};
// Phase 1, D.: Der Entscheid spricht Fr. 1'360.-- zu, weil E. 3.10.4 für die Krankenkasse Fr. 132.-- einsetzt. E. 3.1 und der Bedarf
// von Fr. 1'334.-- beruhen auf Fr. 123.-- (offenbar ein Verschrieb); damit ergeben sich Fr. 1'350.--.
export const erwartet = [
  { ueberschuss: 6190, C: 1370, D: 1350, K: 1670 },
  { ueberschuss: 5117, C: 1295, D: 1275, K: 1890 },
  { ueberschuss: 4178, C: 1235, D: 1220, K: 2410 },
  { ueberschuss: 6846, C: 1460, D: 1440, K: 630 },
];
