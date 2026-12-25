import { text } from '../rechnen/geld.js';

const schwach = (stamm) => ({
  m: { nom: `der ${stamm}`, akk: `den ${stamm}n`, dat: `dem ${stamm}n`, gen: `des ${stamm}n` },
  w: { nom: `die ${stamm}`, akk: `die ${stamm}`, dat: `der ${stamm}n`, gen: `der ${stamm}n` },
});
const stark = (stamm) => ({
  m: { nom: `der ${stamm}`, akk: `den ${stamm}`, dat: `dem ${stamm}`, gen: `des ${stamm}s` },
  w: { nom: `die ${stamm}in`, akk: `die ${stamm}in`, dat: `der ${stamm}in`, gen: `der ${stamm}in` },
});
const FORMEN = {
  gesuchsteller: stark('Gesuchsteller'),
  gesuchsgegner: stark('Gesuchsgegner'),
  klaeger: stark('Kläger'),
  beklagter: schwach('Beklagte'),
  elternteil: {
    m: { nom: 'der Vater', akk: 'den Vater', dat: 'dem Vater', gen: 'des Vaters' },
    w: { nom: 'die Mutter', akk: 'die Mutter', dat: 'der Mutter', gen: 'der Mutter' },
  },
};

export const gross = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// Formen einer Partei; kurz = Tabellenkopf ohne Artikel
export function partei({ bezeichnung, geschlecht }) {
  const f = FORMEN[bezeichnung]?.[geschlecht];
  if (!f) throw new Error(`Bezeichnung oder Geschlecht fehlt: ${bezeichnung}/${geschlecht}`);
  const m = geschlecht === 'm';
  return {
    ...f, Nom: gross(f.nom), Dat: gross(f.dat), kurz: f.nom.replace(/^\S+ /, ''),
    von: m ? f.dat.replace(/^dem /, 'vom ') : `von ${f.dat}`,
    er: m ? 'er' : 'sie', ihm: m ? 'ihm' : 'ihr', sein: m ? 'sein' : 'ihr', dessen: m ? 'dessen' : 'deren',
  };
}

// Fliesstext: Fr. 1'010.--, mit Rappen Fr. 1'012.10
export const F = (rp) => `Fr. ${text(rp).replace(/\.00$/, '.--')}`;

export function aufzaehlung(teile) {
  return teile.length <= 1 ? teile.join('') : `${teile.slice(0, -1).join(', ')} und ${teile.at(-1)}`;
}

const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export function datum(iso) {
  const [j, m, t] = iso.split('-').map(Number);
  return `${t}. ${MONATE[m - 1]} ${j}`;
}
export const zeitraum = ({ ab, bis }) => (bis ? `${datum(ab)} bis ${datum(bis)}` : `ab ${datum(ab)}`);
export const wann = ({ ab, bis }) => (bis ? `vom ${datum(ab)} bis ${datum(bis)}` : `ab ${datum(ab)}`);

export const prozent = (q) => `${Math.round(q * 1000) / 10} %`;
