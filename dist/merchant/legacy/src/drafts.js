let database;
const openDatabase = () => database ||= new Promise((resolve, reject) => {
  const request = indexedDB.open('mayfaire-lite', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('drafts');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(new Error('Local photo storage is unavailable. Allow site storage and try again.'));
});
export async function readDraft(key) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('drafts', 'readonly'); const request = tx.objectStore('drafts').get(key);
    tx.oncomplete = () => resolve(request.result); tx.onerror = () => reject(tx.error);
  });
}
export async function writeDraft(key, draft) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('drafts', 'readwrite'); tx.objectStore('drafts').put(draft, key);
    tx.oncomplete = resolve; tx.onerror = tx.onabort = () => reject(new Error('Could not save this current item on your computer. Keep this window open; your current photos are still on screen.'));
  });
}
export function newDraft(defaults = {}) {
  return { id: crypto.randomUUID(), name: '', itemType: defaults.itemType || 'auto', itemTypeLabel: defaults.itemTypeLabel || '', typeDetails: defaults.itemType ? { [defaults.itemType]: { ...defaults.typePreset } } : {}, cost: defaults.cost || '', quantity: defaults.quantity || '1', weight: '', size: '', magnet: '', bin: defaults.bin || '', notes: '', photos: [], frozen: false };
}
