import { ref } from 'vue';

// 'start' | 'bereit' | 'entwicklung' | 'fehler'
export const offlineStatus = ref('start');
export const neueFassung = ref(null);
let laden = false;

export async function starteOffline() {
  if (import.meta.env.DEV) { offlineStatus.value = 'entwicklung'; return; }
  try {
    const hatte = Boolean(navigator.serviceWorker.controller);
    const reg = await navigator.serviceWorker.register('/sw.js');
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hatte && laden) location.reload(); });
    const wartet = () => { if (reg.waiting && navigator.serviceWorker.controller) neueFassung.value = reg.waiting; };
    wartet();
    reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', wartet));
    await navigator.serviceWorker.ready;
    offlineStatus.value = 'bereit';
  } catch {
    offlineStatus.value = 'fehler';
  }
}
export function aktiviereNeueFassung() {
  laden = true;
  neueFassung.value?.postMessage('AKTIVIEREN');
}
