// Formatiert (für Word) und als reiner Text in die Zwischenablage
export async function kopiere({ html, text }) {
  const h = `<div style="font-family:Arial;font-size:11pt">${html}</div>`;
  try {
    await navigator.clipboard.write([new ClipboardItem({
      'text/html': new Blob([h], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }),
    })]);
    return true;
  } catch {
    const setze = (e) => { e.clipboardData.setData('text/html', h); e.clipboardData.setData('text/plain', text); e.preventDefault(); };
    document.addEventListener('copy', setze);
    try { return document.execCommand('copy'); } finally { document.removeEventListener('copy', setze); }
  }
}
