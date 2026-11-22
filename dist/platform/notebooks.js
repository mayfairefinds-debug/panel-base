import { validateNotebook } from '../core/notes.js';

/** IndexedDB adapter; blobs and notebook references commit in one transaction. */
export class NotebookRepository {
  #database;
  constructor({ name = 'base-notes-v1', indexedDB = globalThis.indexedDB } = {}) {
    this.#database = new Promise((resolve, reject) => {
      if (!indexedDB) { reject(new Error('Local notebook storage is unavailable')); return; }
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => { const db = request.result; db.createObjectStore('books', { keyPath: 'id' }); db.createObjectStore('assets', { keyPath: ['bookId', 'assetId'] }); };
      request.onsuccess = () => { request.result.onversionchange = () => request.result.close(); resolve(request.result); };
      request.onerror = () => reject(request.error); request.onblocked = () => reject(new Error('Notebook storage upgrade is blocked by another tab'));
    });
    this.#database.catch(() => {});
  }
  async list() { const db = await this.#database; return new Promise((resolve, reject) => { const request = db.transaction('books').objectStore('books').getAll(); request.onsuccess = () => resolve(request.result.map(({ book, revision }) => ({ id: book.id, title: book.title, updatedAt: book.updatedAt, revision }))); request.onerror = () => reject(request.error); }); }
  async load(id) {
    const db = await this.#database;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['books', 'assets']), request = tx.objectStore('books').get(id), assets = new Map(); let record;
      request.onsuccess = () => { record = request.result; if (!record) return; const ids = [...new Set(record.book.entries.map(entry => entry.source.assetId).filter(Boolean))]; for (const assetId of ids) { const read = tx.objectStore('assets').get([id, assetId]); read.onsuccess = () => { if (read.result) assets.set(assetId, read.result.blob); }; } };
      tx.oncomplete = () => { try { if (!record) throw new Error('Notebook not found'); for (const entry of record.book.entries) if (entry.source.assetId && !assets.has(entry.source.assetId)) throw new Error('An original attachment is missing; this notebook was not loaded'); resolve({ book: validateNotebook(record.book), revision: record.revision, assets }); } catch (error) { reject(error); } };
      tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || new Error('Notebook read aborted'));
    });
  }
  async save(book, assets, { expectedRevision = 0 } = {}) {
    const snapshot = validateNotebook(book), db = await this.#database;
    for (const entry of snapshot.entries) if (entry.source.assetId && !(assets.get(entry.source.assetId) instanceof Blob)) throw new Error('Original attachment must be present before saving');
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['books', 'assets'], 'readwrite'), store = tx.objectStore('books'), read = store.get(snapshot.id); let failure;
      read.onsuccess = () => {
        if ((read.result?.revision || 0) !== expectedRevision) { failure = new Error('Another tab saved this notebook. Export your current copy before reopening it; no data was overwritten.'); failure.name = 'ConflictError'; tx.abort(); return; }
        store.put({ id: snapshot.id, book: snapshot, revision: expectedRevision + 1 });
        for (const [assetId, blob] of assets) tx.objectStore('assets').put({ bookId: snapshot.id, assetId, blob });
      };
      tx.oncomplete = () => resolve(expectedRevision + 1); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(failure || tx.error || new Error('Notebook save aborted'));
    });
  }
  async dispose() { (await this.#database).close(); }
}
export async function notebookBackup(book, assets) {
  const attachments = [];
  for (const [id, blob] of assets) {
    const bytes = new Uint8Array(await blob.arrayBuffer()); let binary = '';
    for (let i = 0; i < bytes.length; i += 16384) binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
    attachments.push({ id, type: blob.type, base64: btoa(binary) });
  }
  return JSON.stringify({ format: 'base-notebook', version: 1, book, attachments });
}
export function readNotebookBackup(text) {
  if (text.length > 100e6) throw new Error('Notebook backup exceeds 100 MB');
  const value = JSON.parse(text); if (value.format !== 'base-notebook' || value.version !== 1 || !Array.isArray(value.attachments)) throw new Error('Not a Base notebook backup');
  const book = validateNotebook(value.book), assets = new Map();
  for (const item of value.attachments) { if (typeof item.id !== 'string' || assets.has(item.id) || typeof item.base64 !== 'string') throw new Error('Invalid backup attachment'); assets.set(item.id, new Blob([Uint8Array.from(atob(item.base64), char => char.charCodeAt(0))], { type: item.type })); }
  for (const entry of book.entries) if (entry.source.assetId && !assets.has(entry.source.assetId)) throw new Error('Backup is missing an original attachment');
  return { book, assets };
}
