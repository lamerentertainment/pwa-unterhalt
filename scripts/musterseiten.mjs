// Inhalt des Musterdossiers. Alles frei erfunden. «{schlüssel|Text}» markiert einen Betrag, den der
// Beispielfall (src/ui/beispiel.js) verwendet; scripts/musterdossier.mjs hält seine Lage fest.
const tab = (zeilen) => `<table>${zeilen.map((r) => `<tr>${r.map((c, i) => `<td class="${i ? 'r' : ''}">${c}</td>`).join('')}</tr>`).join('')}</table>`;
const martin = '<p>Herr<br>Martin Muster<br>Musterstrasse 21<br>6000 Luzern</p>';
const sandra = '<p>Frau<br>Sandra Muster<br>Beispielweg 4<br>6000 Luzern</p>';
const kb = (nr, kopf, inhalt, scan = false) => ({ nr: `kläg.Bel. ${nr}`, kopf, inhalt, scan });
const bb = (nr, kopf, inhalt, scan = false) => ({ nr: `bekl.Bel. ${nr}`, kopf, inhalt, scan });

export const SEITEN = [
  kb(1, 'Lohnausweis – Certificat de salaire', `${martin}<p>D Jahr 2025 &nbsp; E von 01.01.2025 bis 31.12.2025</p>${tab([
    ['1. Lohn', "139'200"], ['3. Unregelmässige Leistungen: Bonus', "9'000"], ['8. Bruttolohn total', "148'200"], ['9. Beiträge AHV/IV/EO/ALV/NBUV', "10'374"], ['10. Berufliche Vorsorge', "9'426"], ['11. Nettolohn', "{lohnM|128'400}"], ['12. Quellensteuerabzug', ''],
  ])}<p>Arbeitgeberin: Musterwerk Technik AG, Zürich</p>`, true),
  kb(2, 'Musterwerk Technik AG – Bonus der letzten drei Jahre', `${martin}<p>Wir bestätigen folgende Auszahlungen (brutto):</p>${tab([
    ['Bonus 2023', "12'000.00"], ['Bonus 2024', "6'000.00"], ['Bonus 2025', "{bonus|9'000.00}"],
  ])}<p>Der Bonus hängt vom Geschäftsgang ab. Ein Anspruch besteht nicht.</p>`),
  kb(3, 'Mietvertrag für Wohnräume', `<p>Vermieterin: Seeblick Muster Immobilien AG, Luzern<br>Mieter: Martin Muster</p><p>4½-Zimmer-Wohnung, 5. Obergeschoss, Musterstrasse 21, 6000 Luzern<br>Mietbeginn: 1. Januar 2026, erstmals kündbar auf 30. Juni 2026</p>${tab([
    ['Nettomietzins pro Monat', "Fr. 2'380.00"], ['Heiz- und Nebenkosten akonto', 'Fr. 300.00'], ['Bruttomietzins pro Monat', "Fr. {mieteM|2'680.00}"], ['Parkplatz Einstellhalle', 'Fr. 140.00'],
  ])}<p>Die Kaution beträgt Fr. 7'140.00.</p>`, true),
  kb(4, 'Musterkasse Krankenversicherung AG – Versicherungspolice 2026', `${martin}<p><b>Versicherte Person: Martin Muster</b>, geb. 23.08.1984</p>${tab([
    ['Obligatorische Krankenpflegeversicherung (KVG), Franchise 300', '{kvgM|412.80}'], ['Spitalzusatzversicherung (VVG)', '{vvgM|46.20}'],
  ])}<p>Total Monatsprämie: 459.00</p>`),
  kb(5, 'Verkehrsbetriebe Muster – Kaufbeleg', `<p>Jahresabo Strecke Luzern–Zürich, 2. Klasse<br>Kunde: Martin Muster</p>${tab([['Preis Jahresabo', "CHF {wegM|3'384.00}"]])}`),
  kb(6, 'Liegenschaftsabrechnung 2025', `${martin}<p>2½-Zimmer-Wohnung Beispielhalde 9, 6010 Kriens (Erbschaft)</p>${tab([
    ['Einnahmen aus Vermietung', "16'800.00"], ['Bankzinsen', "- 5'400.00"], ['Unterhalt und Verwaltung', "- 4'200.00"], ['Nettoertrag 2025', "{ertrag|7'200.00}"],
  ])}<p>Musterverwaltung GmbH, Kriens</p>`),
  kb(7, 'Steueramt Musterstadt – Schlussrechnung 2025', `<p>Martin und Sandra Muster<br>Musterstrasse 21<br>6000 Luzern</p><p>Staats- und Gemeindesteuern sowie direkte Bundessteuer, gemeinsame Veranlagung</p>${tab([
    ['Steuerbares Einkommen', "142'300.00"], ['Staats- und Gemeindesteuern', "18'240.00"], ['Direkte Bundessteuer', "3'360.00"], ['Total Steuern', "21'600.00"],
  ])}`),
  kb(8, 'Vorsorgestiftung Muster – Bescheinigung Säule 3a', `${martin}${tab([['Einzahlungen im Jahr 2025', "4'800.00"], ['Einzahlungen im Jahr 2024', "4'800.00"]])}`),
  kb(9, 'Bank Muster – Daueraufträge 2026', `${martin}<p>Begünstigte: Sandra Muster, Vermerk «Unterhalt Familie»</p>${tab([['11 Zahlungen Januar bis November 2026, je', "3'500.00"], ['Zusammen', "38'500.00"]])}`),

  bb(1, 'Lohnausweis – Certificat de salaire', `${sandra}<p>D Jahr 2025 &nbsp; E von 01.01.2025 bis 31.12.2025</p>${tab([
    ['1. Lohn (Pensum 40 %)', "39'936"], ['7. Andere Leistungen: Familienzulagen', "5'160"], ['8. Bruttolohn total', "45'096"], ['9. Beiträge AHV/IV/EO/ALV/NBUV', "2'796"], ['10. Berufliche Vorsorge', "1'740"], ['11. Nettolohn', "{lohnS|40'560}"], ['12. Quellensteuerabzug', ''],
  ])}<p>Arbeitgeberin: Beispiel Treuhand AG, Luzern</p>`, true),
  bb(2, 'Mietvertrag für Wohnräume', `<p>Vermieterin: Musterhaus Immobilien AG, Luzern<br>Mieterin: Sandra Muster</p><p>4½-Zimmer-Wohnung, 2. Obergeschoss, Beispielweg 4, 6000 Luzern<br>Mietbeginn: 1. Januar 2026</p>${tab([
    ['Nettomietzins pro Monat', "Fr. 1'640.00"], ['Heiz- und Nebenkosten akonto', 'Fr. 220.00'], ['Bruttomietzins pro Monat', "Fr. {mieteS|1'860.00}"], ['Parkplatz Einstellhalle', 'Fr. 130.00'],
  ])}<p>Die Kaution beträgt Fr. 4'920.00.</p>`, true),
  bb(3, 'Musterkasse Krankenversicherung AG – Versicherungspolice 2026', `${sandra}<p><b>Versicherte Person: Sandra Muster</b>, geb. 11.06.1986</p>${tab([
    ['Obligatorische Krankenpflegeversicherung (KVG), Franchise 300', '{kvgS|418.60}'], ['Spitalzusatzversicherung (VVG)', '{vvgS1|38.40}'], ['Zusatzversicherung Ambulant (VVG)', '{vvgS2|17.20}'],
  ])}<p><b>Versicherte Person: Lena Muster</b>, geb. 14.03.2016</p>${tab([['Obligatorische Krankenpflegeversicherung (KVG), Franchise 0', '{kvgL|104.30}'], ['Zahnversicherung (VVG)', '{vvgL|12.50}']])}
   <p><b>Versicherte Person: Nino Muster</b>, geb. 02.09.2022</p>${tab([['Obligatorische Krankenpflegeversicherung (KVG), Franchise 0', '{kvgN|104.30}']])}<p>Total Monatsprämie: 695.30</p>`),
  bb(4, 'Kindertagesstätte Regenbogenmuster', `${sandra}<p>Rechnung Januar 2026<br>Kind: Nino Muster</p>${tab([['Betreuung 2 Tage pro Woche', 'CHF 860.00'], ['Verpflegung', 'CHF 96.00'], ['Total Rechnungsbetrag', 'CHF {kita|956.00}']])}`, true),
  bb(5, 'Tagesstruktur Schulhaus Musterfeld', `${sandra}<p>Rechnung Januar 2026<br>Kind: Lena Muster</p>${tab([['Nachmittagsbetreuung, 2 Tage pro Woche', 'CHF 240.00'], ['Total Rechnungsbetrag', 'CHF {hort|240.00}']])}`),
  bb(6, 'Familienausgleichskasse Muster – Verfügung über Familienzulagen', `${sandra}<p>Sie haben Anspruch auf folgende Zulagen pro Monat, ausbezahlt mit dem Lohn:</p>${tab([['Kinderzulage Lena Muster, geb. 14.03.2016', 'Fr. {zulageL|215.00}'], ['Kinderzulage Nino Muster, geb. 02.09.2022', 'Fr. {zulageN|215.00}'], ['Total', 'Fr. 430.00']])}`),
  bb(7, 'Musterkasse Krankenversicherung AG – Leistungsabrechnung', `${sandra}<p>Jahresübersicht 2025, ärztliche Dauerbehandlung</p>${tab([['Franchise', '300.00'], ['Selbstbehalt', '660.00'], ['Total zu Ihren Lasten', '{gesundheit|960.00}']])}`),
  bb(8, 'Verkehrsbetriebe Muster – Kaufbeleg', `<p>Jahresabo Verbund, 2. Klasse, Zonen 10 und 23<br>Kundin: Sandra Muster</p>${tab([['Preis Jahresabo', 'CHF {wegS|846.00}']])}`),
  bb(9, 'Musterversicherung AG – Krankentaggeldabrechnung', `${sandra}<p>September 2026, Arbeitsunfähigkeit 100 % seit 1. Juli 2026</p>${tab([['Taggeld (80 % des versicherten Verdienstes)', '87.50'], ['Anzahl Tage', '30'], ['Auszahlung', "CHF {taggeld|2'625.00}"]])}`),
  bb(10, 'Praxis Dr. med. Beispiel – Arztzeugnis', '<p>Sandra Muster, geb. 11.06.1986</p><p>Die Patientin ist seit 1. Juli 2026 zu 100 % arbeitsunfähig, voraussichtlich bis 31. Dezember 2026. Danach ist die Rückkehr ins bisherige Pensum vorgesehen.</p><p>Luzern, 5. Oktober 2026</p>'),
  bb(11, 'Restaurant Beispielhof', `<p>Tisch 12, 14.01.2026</p>${tab([['2 Tagesmenu', '49.00'], ['Mineralwasser', '6.50'], ['Summe CHF', '55.50']])}`),
];
