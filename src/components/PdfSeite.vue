<script setup>
// Eine PDF-Seite in voller Breite; der Inhalt des Slots liegt darüber (Lage in Prozent)
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
const props = defineProps({ pdf: { type: Object, default: null }, nr: { type: Number, required: true } });
const emit = defineEmits(['bereit']);
const flaeche = ref(null);
const bild = ref(null);
const fehler = ref('');
const format = ref('210 / 297');
let lauf = null;
async function zeichne() {
  lauf?.cancel();
  if (!props.pdf || !bild.value) return;
  const { pdf, nr } = props;
  const aktuell = () => nr === props.nr && pdf === props.pdf && bild.value;
  try {
    const p = await pdf.getPage(nr);
    if (!aktuell()) return;
    const eins = p.getViewport({ scale: 1 });
    format.value = `${eins.width} / ${eins.height}`;
    const viewport = p.getViewport({ scale: (flaeche.value.clientWidth * Math.min(2, devicePixelRatio || 1)) / eins.width });
    // pdf.js zeichnet nur einmal gleichzeitig auf eine Leinwand: neu zeichnen heisst neue Leinwand
    const c = document.createElement('canvas');
    Object.assign(c, { width: Math.ceil(viewport.width), height: Math.ceil(viewport.height), className: 'block w-full' });
    lauf = p.render({ canvas: c, canvasContext: c.getContext('2d'), viewport });
    await lauf.promise;
    if (aktuell()) { bild.value.replaceChildren(c); fehler.value = ''; emit('bereit'); }
  } catch (e) {
    if (e?.name !== 'RenderingCancelledException') fehler.value = `Seite kann nicht angezeigt werden: ${e.message}`;
  }
}
onMounted(zeichne);
onBeforeUnmount(() => lauf?.cancel());
watch(() => [props.nr, props.pdf], zeichne, { flush: 'post' });
</script>
<template>
  <p v-if="fehler" role="alert" class="text-sm text-error">{{ fehler }}</p>
  <div ref="flaeche" class="relative border border-base-300 bg-white" :style="{ aspectRatio: format }">
    <div ref="bild" class="absolute inset-0 overflow-hidden"></div>
    <slot />
  </div>
</template>
