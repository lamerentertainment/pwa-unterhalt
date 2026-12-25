// Textstücke einer Seite zu Zeilen ordnen.
// Stück: { text, x, y, w, h, score?, neigung? } in PDF-Punkten, Ursprung oben links.
// Zeile: { text, stuecke: [Stück mit von/bis im Zeilentext], x, y, w, h }

// Höhe der Stückmitte am linken Seitenrand: Auf schiefen Scans liegen Bezeichnung und Betrag
// derselben Zeile sonst verschieden hoch
const mitteVon = (s) => s.y + s.h / 2 - (s.x + s.w / 2) * (s.neigung ?? 0);

export function zuZeilen(stuecke) {
  const zeilen = [];
  for (const s of stuecke.filter((x) => x.text.trim()).sort((a, b) => mitteVon(a) - mitteVon(b))) {
    const mitte = mitteVon(s);
    // passende Zeile: Mitte liegt näher als die halbe kleinere Höhe
    const z = zeilen.findLast((r) => Math.abs(r.mitte - mitte) < Math.min(r.h, s.h) * 0.5);
    if (z) {
      z.stuecke.push(s);
      z.mitte = z.stuecke.reduce((n, x) => n + mitteVon(x), 0) / z.stuecke.length;
    } else zeilen.push({ stuecke: [s], mitte, h: s.h });
  }
  return zeilen.sort((a, b) => a.mitte - b.mitte).map((z) => {
    let text = '';
    const teile = z.stuecke.sort((a, b) => a.x - b.x).map((s, i, alle) => {
      const vor = alle[i - 1];
      // pdf.js liefert Wörter teils zerstückelt: nur bei sichtbarer Lücke trennen
      // eine breite Lücke ist eine Spaltengrenze (zwei Leerschläge): «300» und «418.60» sind zwei Zahlen
      const luecke = vor ? s.x - (vor.x + vor.w) : 0;
      if (luecke > s.h * 0.8) text = `${text.trimEnd()}  `;
      else if (vor && !/\s$/.test(text) && luecke > s.h * 0.15) text += ' ';
      const von = text.length;
      text += s.text;
      return { ...s, von, bis: von + s.text.trimEnd().length };
    });
    const x = Math.min(...teile.map((t) => t.x));
    const y = Math.min(...teile.map((t) => t.y));
    return {
      text, stuecke: teile, x, y, w: Math.max(...teile.map((t) => t.x + t.w)) - x, h: Math.max(...teile.map((t) => t.y + t.h)) - y,
    };
  });
}

// Rechteck eines Textbereichs; innerhalb eines Stücks nach Zeichenzahl geschätzt
export function kasten(zeile, von, bis) {
  const k = zeile.stuecke.filter((s) => s.bis > von && s.von < bis).map((s) => {
    const n = s.bis - s.von;
    const a = s.x + (s.w * Math.max(0, von - s.von)) / n;
    const b = s.x + (s.w * Math.min(n, bis - s.von)) / n;
    return { x: a, x2: b, y: s.y, y2: s.y + s.h };
  });
  if (!k.length) return { x: zeile.x, y: zeile.y, w: zeile.w, h: zeile.h };
  const x = Math.min(...k.map((r) => r.x));
  const y = Math.min(...k.map((r) => r.y));
  return { x, y, w: Math.max(...k.map((r) => r.x2)) - x, h: Math.max(...k.map((r) => r.y2)) - y };
}
