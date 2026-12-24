/* Połączenie z Eventorem. Ta strona działa w ramce modułu „Publication Workspace”, a Eventor
   (src/modules/WorkspaceModule.tsx) wystawia window.eventorHost: użytkownika, token i nawigację. */
'use strict';
const HOST = (() => { try { return (window.parent !== window && window.parent.eventorHost) || null; } catch (e) { return null; } })();
// Otwarta osobno strona nie wie, kto jest zalogowany: wracamy do Eventora.
if (!HOST && !new URLSearchParams(location.search).has('demo')) location.replace('/#/workspace');

/** Zapytanie do serwera Eventora w imieniu zalogowanej osoby. */
async function apiFetch(path, opts = {}) {
  const token = HOST ? await HOST.getToken() : '';
  return fetch(path.replace(/^\/api\//, '/api/workspace/'), { ...opts, headers: { ...opts.headers, Authorization: 'Bearer ' + token } });
}

/** Klucz szyfrujący konta: zostaje w tej przeglądarce i nie da się go z niej wyeksportować. */
async function deviceKey(uid, create) {
  const db = await new Promise((ok, fail) => {
    const r = indexedDB.open('pw-keys', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('keys');
    r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
  });
  const fresh = create ? await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) : null;
  try {
    return await new Promise((ok, fail) => {
      const store = db.transaction('keys', 'readwrite').objectStore('keys'), r = store.get(uid);
      r.onerror = () => fail(r.error);
      r.onsuccess = () => {
        if (r.result) return ok(r.result);
        if (!fresh) return fail(new Error('W tej przeglądarce brakuje klucza do zapisanych projektów.'));
        const put = store.put(fresh, uid);
        put.onsuccess = () => ok(fresh); put.onerror = () => fail(put.error);
      };
    });
  } finally { db.close(); }
}

// Przyciski prowadzące do innych modułów Eventora
document.addEventListener('click', e => { const b = e.target.closest?.('[data-host]'); if (b) HOST?.openModule(b.dataset.host); });
