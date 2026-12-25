// Rechtliche Grundlagen: Bausteine je nach Konstellation. Alle Fundstellen: docs/texte.md.

const GRUNDLAGE = {
  eheschutz: 'Ist die Aufhebung des gemeinsamen Haushalts begründet, legt das Gericht auf Begehren eines Ehegatten die Unterhaltsbeiträge an die Kinder und an den Ehegatten fest (Art. 176 Abs. 1 Ziff. 1 ZGB).',
  vorsorglich: 'Für die Dauer des Scheidungsverfahrens trifft das Gericht die nötigen vorsorglichen Massnahmen. Dabei sind die Bestimmungen über den Schutz der ehelichen Gemeinschaft sinngemäss anwendbar (Art. 276 Abs. 1 ZPO). Zu regeln sind damit auch die Unterhaltsbeiträge an die Kinder und an den Ehegatten (Art. 176 Abs. 1 Ziff. 1 ZGB).',
  scheidung: 'Ist einem Ehegatten nicht zuzumuten, für den ihm gebührenden Unterhalt unter Einschluss einer angemessenen Altersvorsorge selbst aufzukommen, hat ihm der andere einen angemessenen Beitrag zu leisten (Art. 125 Abs. 1 ZGB). Ob, in welcher Höhe und wie lange ein Beitrag geschuldet ist, richtet sich insbesondere nach den Kriterien von Art. 125 Abs. 2 ZGB.',
};

// m = Merkmale des Falls aus unterhaltstext.js
export function rechtliches(m) {
  const t = [];
  if (GRUNDLAGE[m.verfahren] && (m.verfahren !== 'scheidung' || m.ehegattenunterhalt)) t.push(GRUNDLAGE[m.verfahren]);
  if (m.minderjaehrige) {
    t.push('Der Unterhaltsbeitrag an das Kind soll dessen Bedürfnissen sowie der Lebensstellung und Leistungsfähigkeit der Eltern entsprechen. Vermögen und Einkünfte des Kindes sind zu berücksichtigen (Art. 285 Abs. 1 ZGB). Der Beitrag dient auch der Gewährleistung der Betreuung durch die Eltern oder Dritte (Art. 285 Abs. 2 ZGB).');
  }
  const weitere = m.ehegattenunterhalt
    ? ` Dieselbe Methode gilt grundsätzlich für den ${m.verfahren === 'scheidung' ? 'nachehelichen Unterhalt (BGE 147 III 293 E. 4.5)' : 'ehelichen Unterhalt (BGE 147 III 301 E. 4.3)'}.` : '';
  t.push(`Der Unterhalt ist nach der zweistufig-konkreten Methode mit Überschussverteilung zu berechnen (BGE 147 III 265 E. 6.6). Zuerst werden die Einkommen und der Bedarf aller Beteiligten ermittelt. Danach werden die vorhandenen Mittel in einer bestimmten Reihenfolge auf die Berechtigten verteilt.${weitere}`);
  t.push('Ausgangspunkt der Bedarfsermittlung sind die Richtlinien für die Berechnung des betreibungsrechtlichen Existenzminimums, im Kanton Luzern die Weisung vom 13. August 2009 (LGVE 2009 I Nr. 42). Für jedes Kind ist zusätzlich ein Anteil an den Wohnkosten einzusetzen, der beim obhutsberechtigten Elternteil abzuziehen ist. Hinzu kommen allfällige Fremdbetreuungskosten. Lassen es die Mittel zu, ist der Bedarf auf das familienrechtliche Existenzminimum zu erweitern. Dazu gehören namentlich die Steuern, eine Kommunikations- und Versicherungspauschale und den Verhältnissen entsprechende Wohnkosten. Reisen und Hobbys sind dagegen aus dem Überschuss zu finanzieren (BGE 147 III 265 E. 7.2).');
  if (m.steueranteil) {
    t.push('Im familienrechtlichen Existenzminimum des Kindes ist ein Anteil an den Steuern des Elternteils einzusetzen, der den Unterhalt empfängt. Er entspricht dem Verhältnis der Einkünfte, die dem Kind zuzurechnen, aber von diesem Elternteil zu versteuern sind, zu dessen gesamten steuerbaren Einkünften. Der Betreuungsunterhalt und das Erwerbseinkommen des Kindes zählen dabei nicht zu den Einkünften des Kindes. Im Bedarf des Elternteils ist nur der Restbetrag einzusetzen (BGE 147 III 457 E. 4.2.3.5).');
  }
  t.push(`Dem Unterhaltspflichtigen ist stets das eigene betreibungsrechtliche Existenzminimum zu belassen. Aus den weiteren Mitteln sind der Reihe nach der Barunterhalt der minderjährigen Kinder, der Betreuungsunterhalt und der (nach)eheliche Unterhalt zu decken, zunächst auf der Grundlage des betreibungsrechtlichen, danach des familienrechtlichen Existenzminimums.${m.volljaehrige ? ' Erst danach folgt der Unterhalt volljähriger Kinder in Ausbildung (Art. 277 Abs. 2 ZGB). Er ist auf das familienrechtliche Existenzminimum beschränkt und von beiden Eltern nach ihrer Leistungsfähigkeit zu tragen.' : ''} Ein verbleibender Überschuss ist in der Regel nach grossen und kleinen Köpfen zu verteilen, wobei auf die Eltern je doppelt so viel entfällt wie auf ein minderjähriges Kind. Von dieser Regel kann aus Gründen des Einzelfalls abgewichen werden (BGE 147 III 265 E. 7.3).`);
  if (m.pflichtigerBasis) {
    t.push('Sind die Eltern nicht miteinander verheiratet und ist wegen der alleinigen Obhut nur ein Elternteil unterhaltspflichtig, findet die Rechnung zwischen ihm und den Kindern statt. Der Überschuss ist nur auf ihn und die Kinder zu verteilen (BGE 149 III 441 E. 2.7).');
  }
  if (m.unverheiratet && m.alternierend) {
    t.push('Bei alternierender Obhut ist auch dann auf den Überschuss der gesamten Familie abzustellen, wenn die Eltern nicht verheiratet sind. Der rechnerische Anteil des nicht unterhaltsberechtigten Elternteils verbleibt dem unterhaltspflichtigen (BGE 152 III 81 E. 5.4).');
  }
  if (m.alleinige) {
    t.push('Steht das Kind unter der alleinigen Obhut eines Elternteils, erbringt dieser seinen Beitrag bereits mit Pflege und Erziehung. Der Geldunterhalt obliegt deshalb grundsätzlich dem anderen Elternteil (BGE 147 III 265 E. 5.5). Davon kann abgewichen werden, wenn der hauptbetreuende Elternteil leistungsfähiger ist (BGE 147 III 265 E. 8.1).');
  }
  if (m.alternierend) {
    t.push('Bei alternierender Obhut tragen die Eltern den Geldunterhalt bei ähnlicher Leistungsfähigkeit umgekehrt proportional zu ihren Betreuungsanteilen und bei hälftiger Betreuung im Verhältnis ihrer Leistungsfähigkeit. Weichen sowohl Betreuung als auch Leistungsfähigkeit voneinander ab, sind beide Kriterien zu verbinden. Das ist keine rein rechnerische Operation, sondern erfordert die Ausübung von Ermessen (BGE 147 III 265 E. 5.5).');
  }
  if (m.betreuungsunterhalt) {
    t.push('Kann der betreuende Elternteil wegen der Kinderbetreuung nicht selbst für seine Lebenshaltungskosten aufkommen, ist Betreuungsunterhalt geschuldet. Er bleibt auch bei guten Verhältnissen auf das familienrechtliche Existenzminimum beschränkt (BGE 147 III 265 E. 7.2). Dem hauptbetreuenden Elternteil ist im Normalfall ab der obligatorischen Einschulung des jüngsten Kindes ein Pensum von 50 %, ab dessen Eintritt in die Sekundarstufe I von 80 % und ab dessen vollendetem 16. Altersjahr von 100 % zuzumuten (BGE 144 III 481 E. 4.7.6).');
  }
  if (m.mangel) {
    t.push('Kann das betreibungsrechtliche Existenzminimum für den Bar- oder Betreuungsunterhalt nicht vollständig gedeckt werden, liegt ein Mankofall vor (BGE 147 III 265 E. 7.2). Im Entscheid ist anzugeben, welcher Betrag zur Deckung des gebührenden Unterhalts jedes Kindes fehlt (Art. 301a lit. c ZPO).');
  }
  return t;
}
