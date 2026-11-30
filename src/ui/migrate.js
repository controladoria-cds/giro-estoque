// Traz os dados do endereço antigo (bwernerdev.github.io) para o novo. O navegador separa os
// dados por endereço: o antigo abre numa janela (migrar.html) e manda tudo por postMessage.
// Só aparece no endereço novo.
const OLD = 'https://bwernerdev.github.io';
const NEW = 'https://controladoria-cds.github.io';
const DB_NAME = 'giro-estoque';
const STORE = 'importacao';

function writeStore(dados) {
  return new Promise((resolve) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onerror = () => resolve(0);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction(STORE, 'readwrite');
      const entries = Object.entries(dados);
      entries.forEach(([k, v]) => tx.objectStore(STORE).put(v, k));
      tx.oncomplete = () => { db.close(); resolve(entries.length); };
      tx.onabort = () => { db.close(); resolve(0); };
    };
  });
}

export function setupMigrate(button) {
  if (!button || globalThis.location?.origin !== NEW) return;
  button.hidden = false;
  button.addEventListener('click', () => {
    if (!confirm('Trazer os dados do endereço antigo? Isso substitui o que já está salvo aqui.')) return;
    const win = window.open(`${OLD}/giro-estoque/migrar.html`, 'migrar-giro', 'width=420,height=320');
    if (!win) { alert('O navegador bloqueou a janela. Libere pop-ups para este site e tente de novo.'); return; }
    const timer = setTimeout(() => {
      window.removeEventListener('message', listen);
      alert('Não recebi os dados do endereço antigo. Tente de novo.');
    }, 15000);
    async function listen(ev) {
      if (ev.origin !== OLD || ev.source !== win) return;
      const d = ev.data;
      if (!d || d.tipo !== 'giro-estoque:dados' || typeof d.banco !== 'object' || typeof d.local !== 'object') return;
      clearTimeout(timer);
      window.removeEventListener('message', listen);
      const n = await writeStore(d.banco || {});
      let m = 0;
      for (const [k, v] of Object.entries(d.local || {})) {
        try { localStorage.setItem(k, String(v)); m++; } catch { /* modo privado */ }
      }
      try { win.close(); } catch { /* já fechada */ }
      alert(n + m ? 'Pronto: dados trazidos. A página vai recarregar.' : 'O endereço antigo não tinha dados para trazer.');
      if (n + m) location.reload();
    }
    window.addEventListener('message', listen);
  });
}
