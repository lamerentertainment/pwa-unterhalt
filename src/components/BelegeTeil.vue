<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { ARTEN, ZIELE } from '../belege/regeln.js';
import { aendereKuerzel, aktualisiere, alle, bestaetige, leere, lies, neuerVorschlag, nummeriere, seiten, verbinde, vorhanden, waehle, wechsleEinreicher, z } from '../belege/zustand.js';
import { hole } from '../belege/speicher.js';
import { akteVon, kuerzelVon, setzeAkte } from '../belege/zitat.js';
import { AMTLICH, KUERZEL } from '../belege/nummern.js';
import LoeschKnopf from './LoeschKnopf.vue';
import { betrag, dossiersVon, entferneDossier, namenVon } from '../ui/formular.js';

const props = defineProps({ form: { type: Object, required: true } });
const emit = defineEmits(['muster', 'entfernt']);
const namen = computed(() => namenVon(props.form));
const personen = computed(() => [...props.form.eltern, ...props.form.kinder]);
const datei = ref(null);
const ueber = ref(false);
const ziele = Object.values(ZIELE);
const fehlerSeiten = computed(() => seiten.value.filter((s) => s.fehler).map((s) => s.nr));
const offen = computed(() => alle().filter((v) => v.status === 'offen').length);

onMounted(() => aktualisiere(props.form));
watch(() => [z.einreicher, ...personen.value.map((p) => `${p.name ?? ''}|${p.belegname}`)].join('§'), () => aktualisiere(props.form));

async function nimm(f) {
  if (!f) return;
  if (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name)) { z.fehler = 'Bitte eine PDF-Datei wählen.'; return; }
  await lies(f.name, await f.arrayBuffer(), props.form);
}
const dossiers = computed(() => dossiersVon(props.form));
async function erneut(d) {
  const blob = await hole(d.id).catch(() => null);
  if (blob) await lies(d.datei, await blob.arrayBuffer(), props.form);
  else z.fehler = `«${d.datei}» ist in diesem Browser nicht gespeichert. Bitte die Datei neu wählen.`;
}
function entferne(d) {
  if (z.pdfId === d.id) leere();
  entferneDossier(props.form, d.id);
  emit('entfernt');
}
const gewaehlt = (e) => { const f = e.target.files[0]; e.target.value = ''; nimm(f); };
const fallen = (e) => { ueber.value = false; nimm(e.dataTransfer.files[0]); };
const aendere = (v) => { v.bearbeitet = true; };
function problem(v) {
  if (!v.person) return 'Person wählen';
  const istKind = v.person.startsWith('k');
  if ((v.ziel.rolle === 'kind' && !istKind) || (v.ziel.rolle === 'eltern' && istKind)) return 'Posten passt nicht zur Person';
  try { return betrag(v.betrag) ? '' : 'Betrag fehlt'; } catch { return 'Betrag ungültig'; }
}
</script>
<template>
  <section class="space-y-3">
    <h2 class="font-semibold">Belegdossier einlesen</h2>
    <p class="text-xs text-base-content/70">Das PDF bleibt auf diesem Gerät. Es wird mit dem Fall im Browser gespeichert, beim Exportieren mitgegeben und mit dem Fall gelöscht.</p>
    <div class="grid gap-2 sm:grid-cols-2">
      <label v-for="p in personen" :key="p.id" class="block text-xs">Name in den Belegen: {{ namen[p.id] }}<input v-model.lazy="p.belegname" class="input input-sm w-full" placeholder="Vorname Nachname" /></label>
      <label class="block text-xs">Eingereicht von<select :value="z.einreicher" @change="wechsleEinreicher(form, $event.target.value)" class="select select-sm w-full"><option v-for="e in form.eltern" :key="e.id" :value="e.id">{{ namen[e.id] }}</option></select></label>
    </div>
    <p class="text-xs text-base-content/70">Die Namen dienen nur der Zuordnung und erscheinen nicht im Text. Sie werden mit dem Fall gespeichert und exportiert.</p>
    <div class="rounded-box border-2 border-dashed p-4 text-center text-sm" :class="ueber ? 'border-primary bg-base-200' : 'border-base-300'" @dragover.prevent="ueber = true" @dragleave="ueber = false" @drop.prevent="fallen">
      <template v-if="z.laeuft">
        <p role="status">{{ z.status || 'Wird geöffnet' }}</p>
        <progress class="progress my-2 w-full" :value="z.anteil" max="1"></progress>
        <button type="button" class="btn btn-sm" @click="leere">Abbrechen</button>
      </template>
      <template v-else>
        <p v-if="z.datei && seiten.length" class="mb-2">{{ z.datei }}: {{ seiten.length }} Seiten, {{ z.belege.length }} Belege</p>
        <button type="button" class="btn btn-primary btn-sm" @click="datei.click()">{{ seiten.length ? 'Anderes PDF wählen' : 'PDF wählen' }}</button>
        <button v-if="!seiten.length" type="button" class="btn btn-ghost btn-sm" title="Öffnet den leeren Musterfall. Der jetzige Fall wird vorher gespeichert." @click="emit('muster')">Musterdossier laden</button>
        <p v-if="!seiten.length" class="mt-1 text-xs text-base-content/70">oder die Datei hierher ziehen</p>
      </template>
      <input ref="datei" type="file" accept="application/pdf,.pdf" class="hidden" aria-label="PDF wählen" @change="gewaehlt" />
    </div>
    <ul v-if="dossiers.length" class="space-y-1 text-sm">
      <li v-for="d in dossiers" :key="d.id" class="flex flex-wrap items-center gap-2">
        <span class="min-w-32 flex-1 truncate">{{ d.datei }}</span>
        <label class="flex items-center gap-1 text-xs">Zitiert als<input :value="kuerzelVon(form, d.id)" list="kuerzel" class="input input-sm w-32" placeholder="z. B. kläg.Bel." :aria-label="`Zitiert als ${d.datei}`" @change="aendereKuerzel(form, d, $event.target.value); $event.target.value = kuerzelVon(form, d.id)" /></label>
        <label class="flex items-center gap-1 text-xs">Aktennummer<input :value="akteVon(form, d.id)" class="input input-sm w-32" placeholder="wenn üblich" :aria-label="`Aktennummer ${d.datei}`" @change="setzeAkte(form, d, $event.target.value)" /></label>
        <span v-if="d.id === z.pdfId" class="text-xs text-base-content/70">geöffnet</span>
        <button v-else type="button" class="btn btn-ghost btn-xs" :disabled="z.laeuft" @click="erneut(d)">Öffnen</button>
        <LoeschKnopf :titel="`${d.datei} entfernen`" @loeschen="entferne(d)" />
      </li>
    </ul>
    <p v-if="dossiers.length" class="text-xs text-base-content/70">Die Belegnummern liest die App vom Stempel oben auf der Seite. Zitiert wird zum Beispiel «kläg.Bel. 4», bei mehrseitigen Belegen «kläg.Bel. 4 S. 2». Änderungen wirken auch auf bereits übernommene Beträge.</p>
    <datalist id="kuerzel"><option v-for="k in [...Object.values(KUERZEL), AMTLICH]" :key="k" :value="k" /></datalist>
    <p v-if="z.fehler" role="alert" class="text-sm text-error">{{ z.fehler }}</p>
    <p v-if="fehlerSeiten.length" role="alert" class="text-sm text-error">Texterkennung fehlgeschlagen auf Seite {{ fehlerSeiten.join(', ') }}.</p>
  </section>

  <section v-if="z.belege.length" class="mt-6 space-y-3">
    <h2 class="font-semibold">Vorschläge <span class="font-normal text-base-content/70">({{ offen }} offen)</span></h2>
    <div v-for="(b, n) in z.belege" :key="b.id" class="rounded-box border border-base-300 p-3">
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" class="btn btn-ghost btn-xs" @click="z.seite = b.seiten[0]">S. {{ b.seiten.length > 1 ? `${b.seiten[0]}–${b.seiten.at(-1)}` : b.seiten[0] }}</button>
        <select v-model="b.art" class="select select-sm w-56" :aria-label="`Art des Belegs auf Seite ${b.seiten[0]}`" @change="aktualisiere(form, b)">
          <option :value="null">nicht erkannt</option><option v-for="a in ARTEN" :key="a.id" :value="a.id">{{ a.text }}</option>
        </select>
        <input :value="b.nr" class="input input-sm w-36" placeholder="Nr." title="Belegnummer, wird im Text zitiert. Eine Zahl genügt." @change="$event.target.value = nummeriere(form, { id: z.pdfId, beleg: b.seiten[0], nr: $event.target.value })" :aria-label="`Belegnummer Seite ${b.seiten[0]}`" />
        <span v-if="b.pruefeNr" class="badge badge-warning badge-sm" :title="b.geerbt ? 'Kein Stempel auf dieser Seite, Nummer des vorherigen Belegs übernommen' : 'Blosse Zahl in der Ecke, könnte eine Seitenzahl sein'">Nr. prüfen</span>
        <button v-if="n && !b.vorschlaege.some((v) => v.status === 'uebernommen')" type="button" class="btn btn-ghost btn-xs ml-auto" title="Diese Seiten gehören zum vorherigen Beleg" @click="verbinde(form, b)">Mit vorherigem verbinden</button>
        <button type="button" class="btn btn-ghost btn-xs" @click="neuerVorschlag(form, b, ZIELE.wohnen)">+ Betrag</button>
      </div>
      <p v-if="!b.vorschlaege.length" class="mt-1 text-xs text-base-content/70">Kein Betrag vorgeschlagen.</p>
      <div v-for="v in b.vorschlaege" :key="v.id" class="mt-2 rounded border-l-4 p-2" :class="[z.aktiv === v.id ? 'border-primary bg-base-200' : 'border-base-300', v.status !== 'offen' && 'opacity-70']" @click="waehle(v)" @focusin="z.aktiv !== v.id && waehle(v)">
        <div v-if="v.status !== 'offen'" class="flex items-center gap-2 text-sm">
          <span>{{ v.status === 'uebernommen' ? '✓ Übernommen' : 'Verworfen' }}: {{ v.ziel.text }}, {{ namen[v.person] ?? '–' }}, {{ v.betrag }}</span>
          <button v-if="v.status === 'verworfen'" type="button" class="btn btn-ghost btn-xs" @click.stop="v.status = 'offen'">Zurückholen</button>
        </div>
        <template v-else>
          <div class="grid items-end gap-2 sm:grid-cols-[1fr_1fr_8rem]">
            <label class="block text-xs">Person<select v-model="v.person" class="select select-sm w-full" @change="aendere(v)"><option value="">– wählen –</option><option v-for="p in personen" :key="p.id" :value="p.id">{{ namen[p.id] }}</option></select></label>
            <label class="block text-xs">Posten<select v-model="v.ziel" class="select select-sm w-full" @change="aendere(v)"><option v-for="t in ziele" :key="t.text" :value="t">{{ t.text }}</option></select></label>
            <label class="block text-xs">Betrag<input v-model.lazy.trim="v.betrag" class="input input-sm w-full text-right tabular-nums" inputmode="decimal" @change="aendere(v)" /></label>
            <label v-if="form.phasen.length > 1" class="block text-xs">Gilt ab<select v-model="v.phase" class="select select-sm w-full" @change="aendere(v)"><option v-for="(p, i) in form.phasen" :key="p.id" :value="p.id">Phase {{ i + 1 }}</option></select></label>
            <label v-if="vorhanden(form, v)" class="block text-xs">Bereits erfasst: {{ vorhanden(form, v) }}<select v-model="v.weise" class="select select-sm w-full" @change="aendere(v)"><option value="ersetzen">ersetzen</option><option value="zusaetzlich">zusätzlicher Posten</option></select></label>
          </div>
          <p v-if="v.funde[0]" class="mt-1 truncate text-xs text-base-content/70" :title="v.funde.map((f) => f.zeile).join(' / ')">«{{ v.funde.map((f) => f.zeile).join(' / ') }}»</p>
          <ul v-if="v.hinweise.length" class="mt-1 text-xs"><li v-for="h in v.hinweise" :key="h">{{ h }}</li></ul>
          <div class="mt-2 flex items-center gap-2">
            <button type="button" class="btn btn-primary btn-xs" :disabled="Boolean(problem(v))" @click.stop="bestaetige(form, b, v)">Übernehmen</button>
            <button type="button" class="btn btn-ghost btn-xs" @click.stop="v.status = 'verworfen'">Verwerfen</button>
            <span v-if="problem(v)" class="text-xs text-error">{{ problem(v) }}</span>
            <span v-else-if="v.pruefen" class="badge badge-warning badge-sm">genau prüfen</span>
          </div>
        </template>
      </div>
    </div>
  </section>
</template>
