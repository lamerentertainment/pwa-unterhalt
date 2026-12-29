<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';

// Verlinkbar unter #anleitung
const dialog = ref(null);
const oeffne = () => { if (!dialog.value.open) dialog.value.showModal(); };
const pruefe = () => { if (location.hash === '#anleitung') oeffne(); };
const geschlossen = () => { if (location.hash === '#anleitung') history.replaceState(null, '', location.pathname); };
onMounted(() => { pruefe(); addEventListener('hashchange', pruefe); });
onBeforeUnmount(() => removeEventListener('hashchange', pruefe));
</script>
<template>
  <button type="button" class="btn btn-ghost btn-sm" @click="oeffne">Anleitung</button>
  <dialog ref="dialog" class="modal" aria-labelledby="anleitung-titel" @close="geschlossen">
    <div class="anleitung modal-box max-w-3xl text-sm">
      <div class="sticky -top-6 z-10 -mx-6 -mt-6 mb-4 flex items-center border-b border-base-300 bg-base-100 px-6 py-3">
        <h2 id="anleitung-titel" class="text-base font-semibold">Kurzanleitung</h2>
        <form method="dialog" class="ml-auto"><button class="btn btn-sm">Schliessen</button></form>
      </div>

      <p>Die App berechnet Kinder- und Ehegattenunterhalt und schreibt daraus Erwägungen und Dispositiv. Links stehen die Eingaben, rechts das Ergebnis. Zum Ausprobieren: «Fälle», dann «Beispiel» öffnet einen fertigen Fall mit seinen Belegen. Wer das Einlesen selbst üben will, wählt unter «Belege» «Musterdossier laden»: derselbe Fall, noch ohne Beträge. Alle Angaben sind erfunden.</p>

      <h3>In sechs Schritten zum Text</h3>
      <ol>
        <li><b>Fall:</b> Verfahren, Parteien, Kinder und Obhut erfassen. Bei alternierender Obhut beim Kind unter «Familienzulagen», «Details», angeben, wer sie bezieht. Ändern sich die Verhältnisse, eine weitere Phase einfügen. Die App schlägt Phasen nach Alter und Schulstufe der Kinder vor.</li>
        <li><b>Belege:</b> Zuerst die Namen eintragen, wie sie in den Belegen stehen, und wählen, wer das Dossier eingereicht hat. Dann das PDF wählen. Jeden Vorschlag mit der Seite rechts vergleichen und übernehmen, ändern oder verwerfen. Ein Klick auf einen Betrag im PDF setzt ihn beim gewählten Vorschlag ein.</li>
        <li><b>Einkommen und Bedarf:</b> Unter dem Namen jeder Person Posten ergänzen und anpassen. Der graue Grundbetrag ist der Standardwert; wer einen anderen Betrag einträgt, ersetzt ihn. Unter «Details» stehen Status, Beleg und Würdigung.</li>
        <li><b>Steuern:</b> Bei Wohnsitz im Kanton Luzern die Schätzung prüfen und in den Bedarf übernehmen. Sonst die Steuern von Hand eintragen.</li>
        <li><b>Ermessen und Dispositiv:</b> Würdigungen schreiben und Abweichungen von der Rechnung begründen.</li>
        <li><b>Text übernehmen:</b> Rechts «Erwägungen» oder «Dispositiv» wählen und «Für Word kopieren» anklicken. Gelb markierte Stellen sind noch offen.</li>
      </ol>

      <h3>Zahlen nachprüfen</h3>
      <p>Ein Klick auf einen Betrag oder eine Textstelle rechts führt zur Eingabe und, falls vorhanden, zur Belegseite.</p>
      <p>Belegnummern liest die App vom Stempel oben auf der Seite und zitiert sie zum Beispiel als «kläg.Bel. 4». Bei «Nr. prüfen» ist sie unsicher. Nummer und Abkürzung lassen sich unter «Belege» ändern.</p>

      <h3>Speichern und weitergeben</h3>
      <ul>
        <li>«Speichern» legt den Fall in diesem Browser ab. Unter «Fälle» lässt er sich wieder öffnen oder löschen. Den offenen Fall sichert die App zudem laufend.</li>
        <li>«Exportieren» erstellt eine Datei mit dem Fall und seinen PDFs, zum Sichern oder für ein anderes Gerät. Dort «Importieren» wählen.</li>
      </ul>

      <h3 id="anleitung-lokal">Alles bleibt auf diesem Gerät</h3>
      <p>Die App rechnet vollständig im Browser. Sie überträgt weder Falldaten noch PDFs, und es gibt kein Benutzerkonto.</p>
      <table>
        <tbody>
          <tr><th scope="row">PDF einlesen</th><td>Der Browser öffnet die Datei direkt vom Gerät. Sie wird nicht hochgeladen.</td></tr>
          <tr><th scope="row">Texterkennung (OCR)</th><td>Gescannte Seiten liest ein Erkennungsprogramm, das mit der App geladen wurde und auf diesem Gerät läuft. Kein Cloud-Dienst ist beteiligt.</td></tr>
          <tr><th scope="row">Zuordnung, Rechnung, Text</th><td>Feste Regeln in der App. Es wird kein KI-Dienst wie ChatGPT angefragt.</td></tr>
          <tr><th scope="row">Fälle und PDFs</th><td>Sie liegen im Speicher dieses Browsers. Das PDF wird entfernt, wenn es kein Fall mehr braucht, spätestens beim nächsten Start der App nach einem Tag.</td></tr>
          <tr><th scope="row">Export</th><td>Die Datei landet im Download-Ordner. Wer sie erhält, bestimmen Sie.</td></tr>
          <tr><th scope="row">Internet</th><td>Nötig ist es nur für das erste Laden und für neue Fassungen der App. Dabei erfährt der Webserver wie bei jeder Website die IP-Adresse, aber nichts aus dem Fall.</td></tr>
        </tbody>
      </table>
      <p><b>Selbst prüfen:</b> Sobald oben rechts «offline bereit» steht, die Internetverbindung trennen. Die App funktioniert weiter, auch die Texterkennung.</p>

      <h3>Darauf achten</h3>
      <ul>
        <li>Fälle und Exportdateien sind nicht verschlüsselt. Wer Zugang zu diesem Benutzerprofil oder zur Exportdatei hat, kann sie lesen, samt Namen und PDFs.</li>
        <li>Werden die Browserdaten gelöscht, sind auch die Fälle weg. In einem privaten Fenster gehen sie beim Schliessen verloren. Wichtige Fälle deshalb exportieren.</li>
        <li>Texterkennung und Zuordnung können sich irren. Beträge, Berechnung und Text vor der Verwendung prüfen.</li>
      </ul>
    </div>
    <form method="dialog" class="modal-backdrop"><button tabindex="-1" aria-label="Anleitung schliessen">Schliessen</button></form>
  </dialog>
</template>
<style scoped>
.anleitung { outline: none; }
.anleitung h3 { margin: 1.5em 0 0.4em; font-weight: 600; font-size: 1.05em; }
.anleitung p { margin: 0 0 0.6em; }
.anleitung ol, .anleitung ul { padding-left: 1.4em; }
.anleitung ol { list-style: decimal; }
.anleitung ul { list-style: disc; }
.anleitung li { margin-bottom: 0.4em; }
.anleitung b { font-weight: 600; }
.anleitung table { width: 100%; margin: 0.4em 0 0.8em; }
.anleitung tr { border-top: 1px solid var(--color-base-300); }
.anleitung th, .anleitung td { padding: 0.45em 0; text-align: left; vertical-align: top; }
.anleitung th { width: 32%; padding-right: 1em; font-weight: 500; }
</style>
