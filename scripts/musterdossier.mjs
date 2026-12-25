// Erzeugt public/beispiel/musterdossier.pdf: erfundene Belege, drei Seiten davon als schiefe Scans.
// Nur bei Änderungen nötig. Aufruf: node scripts/musterdossier.mjs <Pfad zu playwright-core>/index.mjs
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const { chromium } = await import(pathToFileURL(process.argv[2]).href);
const tab = (zeilen) => `<table>${zeilen.map((r) => `<tr>${r.map((c, i) => `<td class="${i && /\d$|--$/.test(c) ? 'r' : ''}">${c}</td>`).join('')}</tr>`).join('')}</table>`;
const seite = (nr, kopf, inhalt) => `<section><div class="nr">Beilage ${nr}</div><p class="kopf">${kopf}</p>${inhalt}<p class="fuss">Muster, frei erfunden</p></section>`;
const sandra = '<p>Frau<br>Sandra Muster<br>Beispielweg 4<br>6000 Luzern</p>';
const SEITEN = [
  { scan: true, html: seite(1, 'Lohnausweis – Certificat de salaire', `${sandra}<p>D Jahr 2025 &nbsp; E von 01.01.2025 bis 31.12.2025</p>${tab([
    ['1. Lohn', "49'920"], ['7. Andere Leistungen: Familienzulagen', "5'160"], ['8. Bruttolohn total', "55'080"], ['9. Beiträge AHV/IV/EO/ALV/NBUV', "3'870"], ['10. Berufliche Vorsorge', "2'610"], ['11. Nettolohn', "48'600"], ['12. Quellensteuerabzug', ''],
  ])}<p>Arbeitgeberin: Beispiel Treuhand AG, Luzern</p>`) },
  { scan: true, html: seite(2, 'Mietvertrag für Wohnräume', `<p>Vermieterin: Musterhaus Immobilien AG, Luzern<br>Mieterin: Sandra Muster</p><p>4½-Zimmer-Wohnung, 2. Obergeschoss, Beispielweg 4, 6000 Luzern<br>Mietbeginn: 1. Februar 2025</p>${tab([
    ['Nettomietzins pro Monat', "Fr. 1'640.00"], ['Heiz- und Nebenkosten akonto', 'Fr. 220.00'], ['Bruttomietzins pro Monat', "Fr. 1'860.00"], ['Parkplatz Einstellhalle', 'Fr. 130.00'],
  ])}<p>Die Kaution beträgt Fr. 4'920.00.</p>`) },
  { html: seite(3, 'Musterkasse Krankenversicherung AG – Versicherungspolice 2026', `${sandra}<p><b>Versicherte Person: Sandra Muster</b>, geb. 11.06.1986</p>${tab([
    ['Obligatorische Krankenpflegeversicherung (KVG), Franchise 300', '418.60'], ['Spitalzusatzversicherung (VVG)', '38.40'], ['Zusatzversicherung Ambulant (VVG)', '17.20'],
  ])}<p><b>Versicherte Person: Lena Muster</b>, geb. 14.03.2016</p>${tab([['Obligatorische Krankenpflegeversicherung (KVG), Franchise 0', '104.30'], ['Zahnversicherung (VVG)', '12.50']])}
   <p><b>Versicherte Person: Nino Muster</b>, geb. 02.09.2022</p>${tab([['Obligatorische Krankenpflegeversicherung (KVG), Franchise 0', '104.30']])}<p>Total Monatsprämie: 695.30</p>`) },
  { scan: true, html: seite(4, 'Kindertagesstätte Regenbogenmuster', `${sandra}<p>Rechnung Januar 2026<br>Kind: Nino Muster</p>${tab([['Betreuung 2 Tage pro Woche', 'CHF 860.00'], ['Verpflegung', 'CHF 96.00'], ['Total Rechnungsbetrag', 'CHF 956.00']])}`) },
  { html: seite(5, 'Familienausgleichskasse Muster – Verfügung über Familienzulagen', `${sandra}<p>Sie haben Anspruch auf folgende Zulagen pro Monat:</p>${tab([['Kinderzulage Lena Muster, geb. 14.03.2016', 'Fr. 215.00'], ['Kinderzulage Nino Muster, geb. 02.09.2022', 'Fr. 215.00'], ['Total', 'Fr. 430.00']])}`) },
  { html: seite(6, 'Steueramt Musterstadt – Akontorechnung 2026', `${sandra}<p>Staats- und Gemeindesteuern sowie direkte Bundessteuer</p>${tab([['Steuerbares Einkommen', "41'300.00"], ['Staats- und Gemeindesteuern', "2'604.00"], ['Direkte Bundessteuer', '96.00'], ['Total Steuern', "2'700.00"]])}`) },
  { html: seite(7, 'Verkehrsbetriebe Muster – Kaufbeleg', `<p>Jahresabo Verbund, 2. Klasse, Zonen 10 und 23<br>Kundin: Sandra Muster</p>${tab([['Preis Jahresabo', 'CHF 846.00']])}`) },
  { html: seite(8, 'Restaurant Beispielhof', `<p>Tisch 12, 14.01.2026</p>${tab([['2 Tagesmenu', '49.00'], ['Mineralwasser', '6.50'], ['Summe CHF', '55.50']])}`) },
];
const CSS = `*{box-sizing:border-box}body{margin:0;font:11pt/1.5 Arial}section{width:210mm;height:296mm;padding:22mm;position:relative;page-break-after:always;overflow:hidden}
.nr{position:absolute;right:20mm;top:12mm;border:1px solid;padding:1mm 3mm}.kopf{font-size:15pt;font-weight:bold;margin:8mm 0}table{width:100%;border-collapse:collapse;margin:5mm 0}td{border-bottom:1px solid #aaa;padding:1.5mm 0}.r{text-align:right}.fuss{position:absolute;bottom:12mm;color:#666;font-size:8pt}`;
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const p = await b.newPage({ viewport: { width: 794, height: 1119 }, deviceScaleFactor: 1.6 });
const teile = [];
for (const [i, s] of SEITEN.entries()) {
  if (!s.scan) { teile.push(s.html); continue; }
  await p.setContent(`<style>${CSS} html{background:#fff} section{transform:rotate(${i % 2 ? -0.7 : 0.9}deg);filter:contrast(.75) blur(.35px)}</style>${s.html}`);
  teile.push(`<section style="padding:0"><img style="width:100%" src="data:image/jpeg;base64,${(await p.screenshot({ type: 'jpeg', quality: 60 })).toString('base64')}"></section>`);
}
await p.setContent(`<style>@page{size:A4;margin:0}${CSS}</style>${teile.join('')}`);
await p.pdf({ path: join(import.meta.dirname, '../public/beispiel/musterdossier.pdf'), preferCSSPageSize: true });
await b.close();
