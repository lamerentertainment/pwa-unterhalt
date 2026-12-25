// Tarife und Abzüge je Steuerjahr, in Franken. Quellen: docs/steuern.md.
// Tarif des Kantons: [Prozent, Breite der Stufe]; über der letzten Stufe `ab` gilt `satz` auf dem ganzen Einkommen.
// Tarif des Bundes (Art. 36 DBG): [ab Einkommen, Steuer dort, je weitere 100 Franken]; ab `ganz` 11,5 % des ganzen Einkommens.
const PROZENT_ALLEIN = [0, 0.5, 1, 2, 3, 4, 4.5, 5, 5.25, 5.5, 5.8];
const PROZENT_FAMILIE = [0, 0.5, 1.5, 2.5, 3, 3.5, 4.5, 5, 5.5, 5.8];
const stufen = (prozent, breiten) => prozent.map((p, i) => [p, breiten[i]]);

export const STEUERJAHRE = {
  2025: {
    kanton: {
      allein: { stufen: stufen(PROZENT_ALLEIN, [9900, 2400, 3200, 1100, 1200, 2900, 4300, 85000, 53800, 26200, 1903000]), satz: 5.7, hoechstens: 22.8 },
      familie: { stufen: stufen(PROZENT_FAMILIE, [19900, 4100, 1000, 1200, 2100, 4200, 66500, 38900, 21100, 1265300]), satz: 5.6, hoechstens: 22.4 },
      fahrkosten: 6500, versicherung: 2600, versicherungOhneVorsorge: 700, versicherungKind: 700,
      kind: 8000, eigenbetreuung: 2000, fremdbetreuung: 18000, degressiv: { allein: 50000, familie: 80000 },
    },
    bund: {
      allein: { stufen: [[15200, 0, 0.77], [33200, 138.6, 0.88], [43500, 229.2, 2.64], [58000, 612, 2.97], [76100, 1149.55, 5.94], [82000, 1500, 6.6], [108800, 3268.8, 8.8], [141500, 6146.4, 11], [184900, 10920.4, 13.2]], ganz: 793400 },
      familie: { stufen: [[29700, 0, 1], [53400, 237, 2], [61300, 395, 3], [79100, 929, 4], [94900, 1561, 5], [108600, 2246, 6], [120500, 2960, 7], [130500, 3660, 8], [138300, 4284, 9], [144200, 4815, 10], [148200, 5215, 11], [150300, 5446, 12], [152300, 5686, 13]], ganz: 940900 },
      fahrkosten: 3300, versicherung: 1800, versicherungOhneVorsorge: 900, versicherungKind: 700,
      kind: 6800, fremdbetreuung: 25800, ermaessigungKind: 263,
    },
  },
  2026: {
    kanton: {
      allein: { stufen: stufen(PROZENT_ALLEIN, [9900, 2400, 3200, 1200, 1200, 2900, 4300, 85000, 53800, 26200, 1906700]), satz: 5.7, hoechstens: 22.8 },
      familie: { stufen: stufen(PROZENT_FAMILIE, [19900, 4100, 1000, 1200, 2100, 4200, 66700, 38900, 21100, 1266300]), satz: 5.6, hoechstens: 22.4 },
      fahrkosten: 6500, versicherung: 2600, versicherungOhneVorsorge: 700, versicherungKind: 700,
      kind: 8100, eigenbetreuung: 2000, fremdbetreuung: 18200, degressiv: { allein: 50400, familie: 80700 },
    },
    bund: {
      allein: { stufen: [[15200, 0, 0.77], [33200, 138.6, 0.88], [43500, 229.2, 2.64], [58000, 612, 2.97], [76200, 1152.5, 5.94], [82100, 1502.95, 6.6], [108900, 3271.75, 8.8], [141500, 6140.55, 11], [185100, 10936.55, 13.2]], ganz: 794000 },
      familie: { stufen: [[29700, 0, 1], [53400, 237, 2], [61300, 395, 3], [79100, 929, 4], [94900, 1561, 5], [108700, 2251, 6], [120600, 2965, 7], [130500, 3658, 8], [138400, 4290, 9], [144300, 4821, 10], [148300, 5221, 11], [150400, 5452, 12], [152400, 5692, 13]], ganz: 941400 },
      fahrkosten: 3300, versicherung: 1800, versicherungOhneVorsorge: 900, versicherungKind: 700,
      kind: 6800, fremdbetreuung: 25800, ermaessigungKind: 263,
    },
  },
  2027: {
    kanton: {
      allein: { stufen: stufen(PROZENT_ALLEIN, [10000, 2400, 3200, 1200, 1100, 2900, 4300, 85500, 54100, 26600, 1915300]), satz: 5.7, hoechstens: 22.8 },
      familie: { stufen: stufen(PROZENT_FAMILIE, [20000, 4100, 1000, 1200, 2100, 4300, 66900, 39100, 21300, 1272000]), satz: 5.6, hoechstens: 22.4 },
      fahrkosten: 6500, versicherung: 2700, versicherungOhneVorsorge: 700, versicherungKind: 700,
      kind: 8100, eigenbetreuung: 2000, fremdbetreuung: 18300, degressiv: { allein: 50700, familie: 81100 },
    },
    bund: {
      allein: { stufen: [[15300, 0, 0.77], [33400, 139.35, 0.88], [43700, 229.95, 2.64], [58300, 615.35, 2.97], [76500, 1155.85, 5.94], [82400, 1506.3, 6.6], [109400, 3288.3, 8.8], [142200, 6174.7, 11], [185900, 10981.7, 13.2]], ganz: 797500 },
      familie: { stufen: [[29900, 0, 1], [53700, 238, 2], [61600, 396, 3], [79500, 933, 4], [95400, 1569, 5], [109200, 2259, 6], [121200, 2979, 7], [131100, 3672, 8], [139100, 4312, 9], [145000, 4843, 10], [149000, 5243, 11], [151100, 5474, 12], [153100, 5714, 13]], ganz: 946000 },
      fahrkosten: 3300, versicherung: 1800, versicherungOhneVorsorge: 900, versicherungKind: 700,
      kind: 6800, fremdbetreuung: 25900, ermaessigungKind: 264,
    },
  },
};

// In allen Steuerjahren gleich
export const BERUFSPAUSCHALE = { prozent: 3, min: 2000, max: 4000 };
export const VERPFLEGUNG = 3200;
export const DEGRESSIV_PROZENT = 14;
export const PERSONALSTEUER = 50;
export const BUND_MINDESTENS = 25;
