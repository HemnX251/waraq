// Small data goes in localStorage; imported book files go in IndexedDB.
export const load = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem('waraq:' + key)) ?? fallback; } catch { return fallback; }
};
export const save = (key, value) => {
  try { localStorage.setItem('waraq:' + key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
};

const open = () => new Promise((ok, fail) => {
  const r = indexedDB.open('waraq', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result);
  r.onerror = () => fail(r.error);
});
async function run(mode, action) {
  const db = await open();
  return new Promise((ok, fail) => {
    const tx = db.transaction('files', mode);
    const req = action(tx.objectStore('files'));
    tx.oncomplete = () => { db.close(); ok(req.result); };
    tx.onerror = tx.onabort = () => { db.close(); fail(tx.error); };
  });
}
export const files = {
  put: (f) => run('readwrite', (s) => s.put(f)),
  get: (id) => run('readonly', (s) => s.get(id)),
  all: () => run('readonly', (s) => s.getAll()),
  remove: (id) => run('readwrite', (s) => s.delete(id))
};
