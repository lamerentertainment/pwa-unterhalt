<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import FallTeil from './components/FallTeil.vue';
import PersonTeil from './components/PersonTeil.vue';
import ErmessenTeil from './components/ErmessenTeil.vue';
import SteuernTeil from './components/SteuernTeil.vue';
import BelegeTeil from './components/BelegeTeil.vue';
import SeitenAnsicht from './components/SeitenAnsicht.vue';
import VorschauTeil from './components/VorschauTeil.vue';
import HerkunftLeiste from './components/HerkunftLeiste.vue';
import AnleitungTeil from './components/AnleitungTeil.vue';
import LoeschKnopf from './components/LoeschKnopf.vue';
import { importierePdfs, pdfsFuerExport, raeumePdfs } from './ui/pdfs.js';
import { dossiersVon, leeresFormular, lesbar, namenVon, zuFall } from './ui/formular.js';
import { dateiname, ergaenze, exportInhalt, istLeer, ladeEntwurf, ladeFaelle, leseImport, loescheFall, sichereEntwurf, speichereFall } from './ui/faelle.js';
import { istUebernommen, schaetze, uebernimmSteuern, weichtAb } from './ui/steuern.js';
import { beispiel, musterfall } from './ui/beispiel.js';
import { MUSTERDOSSIER } from './ui/musterbelege.js';
import { sprung, vergiss, zeige, zieleVon } from './ui/sprung.js';
import { KUERZEL } from './belege/nummern.js';
import { aendereKuerzel, leere, lies, schliesseDokumente } from './belege/zustand.js';
import { erstelleUnterhaltstext } from './texte/unterhaltstext.js';
import { aktiviereNeueFassung, neueFassung, offlineStatus, starteOffline } from './ui/offline.js';

const BUILD = __BUILD__;
const entwurf = ladeEntwurf();
const form = ref(entwurf?.formular ?? leeresFormular());
const fallId = ref(entwurf?.id ?? null);
const faelle = ref(ladeFaelle());
const teil = ref('fall');
const meldung = ref('');
const speicherFehler = ref('');
const datei = ref(null);
const menue = ref(null);

const namen = computed(() => namenVon(form.value));
const teile = computed(() => [
  { id: 'fall', text: 'Fall' },
  { id: 'belege', text: 'Belege' },
  ...[...form.value.eltern, ...form.value.kinder].map((p) => ({ id: p.id, text: namen.value[p.id] })),
  { id: 'steuern', text: 'Steuern' },
  { id: 'ermessen', text: 'Ermessen und Dispositiv' },
]);
const person = computed(() => [...form.value.eltern, ...form.value.kinder].find((p) => p.id === teil.value));
watch(teile, (t) => { if (!t.some((x) => x.id === teil.value)) teil.value = 'fall'; });

const ergebnis = computed(() => {
  const { fall, fehler } = zuFall(form.value);
  if (fehler.length) return { fehler };
  try {
    return { fehler: [], fall, text: erstelleUnterhaltstext(fall) };
  } catch (e) {
    return { fehler: [{ ort: 'Berechnung', text: lesbar(e.message, namen.value) }] };
  }
});

// Klick im Text: erste Eingabe zeigen, die übrigen stehen in der Leiste
const links = ref(null);
const rechts = ref(null);
let herkunft = null;
async function gehe(ziel) {
  Object.assign(sprung, { aktiv: ziel.key, nr: sprung.nr + 1 });
  teil.value = ziel.teil;
  await nextTick();
  zeige(links.value, ziel.key, sprung.phase);
}
function springe({ keys, phase, titel, el }) {
  const ziele = zieleVon(form.value, keys);
  if (!ziele.length) return;
  herkunft = el;
  Object.assign(sprung, { titel, ziele, phase });
  gehe(ziele[0]);
}
const zurueck = () => (herkunft?.isConnected ? herkunft : rechts.value).scrollIntoView({ block: 'center' });

// Aus «Mutter» wird «Klägerin»: Belege neu zitieren, ausser das Kürzel wurde von Hand gesetzt
watch(() => [form.value, ...form.value.eltern.map((e) => e.bezeichnung)], ([f, ...neu], [vor, ...alt]) => {
  if (f !== vor) return;
  for (const d of f.dossiers) {
    const i = f.eltern.findIndex((e) => e.id === d.von);
    if (i >= 0 && neu[i] !== alt[i] && d.kuerzel === KUERZEL[alt[i]]) aendereKuerzel(f, d, KUERZEL[neu[i]]);
  }
});

const steuern = computed(() => (ergebnis.value.fall ? schaetze(form.value, ergebnis.value.fall) : null));
const steuernAbweichend = computed(() => Boolean(steuern.value?.schaetzung && weichtAb(form.value, ergebnis.value.fall, steuern.value)));
const uebernehmeSteuern = () => uebernimmSteuern(form.value, ergebnis.value.fall, steuern.value);

const stand = computed(() => JSON.stringify(form.value));
const gespeichert = computed(() => faelle.value.some((f) => f.id === fallId.value && JSON.stringify(f.formular) === stand.value));
// Stand beim Öffnen: ein unverändertes Beispiel oder ein unveränderter Import wird nicht gespeichert
let basis = null;
let uhr;
function sichern() {
  clearTimeout(uhr);
  try {
    sichereEntwurf({ id: fallId.value, formular: form.value });
    speicherFehler.value = '';
  } catch {
    speicherFehler.value = 'Der Browser kann nichts speichern. Bitte den Fall als Datei exportieren.';
  }
}
watch([stand, fallId], () => { clearTimeout(uhr); uhr = setTimeout(sichern, 400); });
onMounted(() => { starteOffline(); raeumePdfs(form.value); addEventListener('pagehide', sichern); });
onBeforeUnmount(() => removeEventListener('pagehide', sichern));

// Erst den Entwurf sichern, sonst hält sein alter Stand entfernte PDFs fest
const raeumeAuf = () => { sichern(); raeumePdfs(form.value); };

function melde(text, ms = 4000) {
  meldung.value = text;
  setTimeout(() => { if (meldung.value === text) meldung.value = ''; }, ms);
}
const zu = () => menue.value?.removeAttribute('open');
function speichern() {
  try {
    fallId.value = speichereFall({ id: fallId.value, formular: form.value }).id;
    faelle.value = ladeFaelle();
    raeumeAuf();
    melde('Gespeichert');
  } catch {
    speicherFehler.value = 'Speichern nicht möglich. Bitte den Fall als Datei exportieren.';
  }
}
// Was noch nicht gespeichert ist, wird vor dem Wechsel gesichert, nie verworfen
function wechsle(formular, id = null) {
  if (!gespeichert.value && stand.value !== basis && !istLeer(form.value)) {
    speichern();
    if (speicherFehler.value) return false;
  }
  form.value = ergaenze(JSON.parse(JSON.stringify(formular)));
  basis = stand.value;
  fallId.value = id;
  teil.value = 'fall';
  leere();
  schliesseDokumente();
  vergiss();
  raeumeAuf();
  zu();
  return true;
}
// Ausgefülltes Beispiel oder leerer Musterfall, beide mit dem Musterdossier
async function oeffneMuster(formular, start) {
  if (!wechsle(formular)) return;
  teil.value = start;
  const geoeffnet = form.value;
  try {
    const r = await fetch('/beispiel/musterdossier.pdf');
    if (!r.ok) throw new Error();
    const daten = await r.arrayBuffer();
    if (form.value === geoeffnet) await lies(MUSTERDOSSIER.datei, daten, geoeffnet);
  } catch {
    melde('Das Musterdossier lässt sich nicht laden.', 12000);
  }
}
function entferne(id) {
  loescheFall(id);
  faelle.value = ladeFaelle();
  if (fallId.value === id) fallId.value = null;
  raeumeAuf();
}
async function exportiere(mitPdf) {
  zu();
  const formular = form.value;
  const { name } = formular;
  const kopie = JSON.parse(JSON.stringify(formular));
  if (mitPdf) meldung.value = 'Export wird erstellt';
  try {
    const { pdfs, fehlend } = mitPdf ? await pdfsFuerExport(kopie) : { pdfs: [], fehlend: [] };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([exportInhalt(kopie, pdfs)], { type: 'application/json' }));
    a.download = dateiname(name);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    if (fehlend.length) melde(`Exportiert, aber ohne: ${fehlend.join(', ')}`, 12000);
    else melde('Exportiert');
  } catch {
    melde('Export nicht möglich. Bei sehr grossen Dossiers bitte ohne PDF exportieren.', 12000);
  }
}
async function importiere(e) {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const { formular, pdfs } = leseImport(await f.text());
    const fehlend = await importierePdfs(formular, pdfs);
    wechsle(formular);
    if (fehlend.length) melde(`Importiert, aber ohne: ${fehlend.join(', ')}`, 12000);
    else melde('Importiert');
  } catch (err) {
    melde(err.message);
  }
}
const OFFLINE = { start: 'wird vorbereitet', bereit: 'offline bereit', entwicklung: 'Entwicklungsserver', fehler: 'nicht offline verfügbar' };
</script>
<template>
  <div class="min-h-screen bg-base-200">
    <header class="border-b border-base-300 bg-base-100">
      <div class="mx-auto flex max-w-[1800px] flex-wrap items-center gap-3 px-4 py-2">
        <img src="/icon.svg" alt="" class="size-7" />
        <h1 class="font-semibold">Unterhalt berechnen</h1>
        <input v-model="form.name" class="input input-sm w-64" placeholder="Fallbezeichnung" aria-label="Fallbezeichnung" />
        <button type="button" class="btn btn-primary btn-sm" :disabled="gespeichert" @click="speichern">{{ gespeichert ? 'Gespeichert' : 'Speichern' }}</button>
        <details ref="menue" class="dropdown">
          <summary class="btn btn-sm">Fälle</summary>
          <div class="dropdown-content z-10 mt-1 w-80 max-w-[90vw] rounded-box border border-base-300 bg-base-100 p-2 text-sm shadow-lg">
            <div class="flex flex-wrap gap-1">
              <button type="button" class="btn btn-ghost btn-sm" @click="wechsle(leeresFormular())">Neuer Fall</button>
              <button type="button" class="btn btn-ghost btn-sm" @click="oeffneMuster(beispiel(), 'fall')">Beispiel</button>
              <button type="button" class="btn btn-ghost btn-sm" @click="exportiere(true)">Exportieren</button>
              <button v-if="dossiersVon(form).length" type="button" class="btn btn-ghost btn-sm" @click="exportiere(false)">Exportieren ohne PDF</button>
              <button type="button" class="btn btn-ghost btn-sm" @click="datei.click()">Importieren</button>
            </div>
            <p class="px-2 pt-2 text-xs text-base-content/70">{{ faelle.length ? 'In diesem Browser gespeichert:' : 'Noch keine Fälle gespeichert.' }}</p>
            <div v-for="f in faelle" :key="f.id" class="flex items-center">
              <button type="button" class="btn btn-ghost btn-sm flex-1 justify-start truncate font-normal" @click="wechsle(f.formular, f.id)">{{ f.name }}</button>
              <LoeschKnopf :titel="`${f.name} löschen`" @loeschen="entferne(f.id)" />
            </div>
          </div>
        </details>
        <input ref="datei" type="file" accept=".json,application/json" class="hidden" @change="importiere" />
        <AnleitungTeil />
        <span role="status" class="text-sm">{{ meldung }}</span>
        <button v-if="neueFassung" type="button" class="btn btn-sm ml-auto" @click="sichern(); aktiviereNeueFassung()">Neue Fassung laden</button>
        <span class="text-xs text-base-content/70" :class="{ 'ml-auto': !neueFassung }">{{ OFFLINE[offlineStatus] }}</span>
      </div>
      <p v-if="speicherFehler" role="alert" class="bg-error px-4 py-1 text-sm text-error-content">{{ speicherFehler }}</p>
    </header>
    <main class="mx-auto grid max-w-[1800px] grid-cols-[minmax(0,1fr)] gap-4 p-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <div ref="links" class="rounded-box border border-base-300 bg-base-100 p-4">
        <HerkunftLeiste @gehe="gehe" @zurueck="zurueck" />
        <nav class="mb-4 flex flex-wrap gap-1 border-b border-base-300 pb-2" aria-label="Eingabe">
          <button v-for="t in teile" :key="t.id" type="button" class="btn btn-sm" :class="teil === t.id ? 'btn-neutral' : 'btn-ghost font-normal'" :aria-current="teil === t.id ? 'page' : undefined" @click="vergiss(); teil = t.id">{{ t.text }}</button>
        </nav>
        <FallTeil v-if="teil === 'fall'" :form="form" />
        <BelegeTeil v-else-if="teil === 'belege'" :form="form" @muster="oeffneMuster(musterfall(), 'belege')" @entfernt="raeumeAuf" />
        <SteuernTeil v-else-if="teil === 'steuern'" :form="form" :steuern="steuern" :abweichend="steuernAbweichend" :bereit="Boolean(ergebnis.fall)" @uebernehmen="uebernehmeSteuern" />
        <ErmessenTeil v-else-if="teil === 'ermessen'" :form="form" />
        <PersonTeil v-else-if="person" :key="person.id" :form="form" :person="person" />
      </div>
      <div ref="rechts" class="rounded-box border border-base-300 bg-base-100 p-4 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:self-start lg:overflow-y-auto">
        <SeitenAnsicht v-if="teil === 'belege'" />
        <VorschauTeil v-else :ergebnis="ergebnis" :namen="namen" :steuern-veraltet="steuernAbweichend && istUebernommen(form)" @steuern="uebernehmeSteuern" @sprung="springe" />
      </div>
    </main>
    <footer class="flex flex-wrap gap-x-4 gap-y-1 px-4 pb-4 text-xs text-base-content/70">
      <span>Version {{ BUILD.version }}</span>
      <span v-if="BUILD.commit">Build <a class="link" :href="`${BUILD.repository}/commit/${BUILD.commit}`" target="_blank" rel="noopener noreferrer">{{ BUILD.commit.slice(0, 7) }}</a><template v-if="BUILD.geaendert"> (lokale Änderungen)</template></span>
      <a class="link" :href="BUILD.repository" target="_blank" rel="noopener noreferrer">Quellcode (Open Source)</a>
    </footer>
  </div>
</template>
