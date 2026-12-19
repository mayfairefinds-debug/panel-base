import {validateNotebook} from '../core/notes.js';
import {BlobRecordRepository,encodeAttachments} from './blob-records.js';

/** Original notebook contract, using the extracted shared transaction owner. */
export class NotebookRepository {
 #records;
 constructor(options={}){this.#records=new BlobRecordRepository({...options,metadataKey:'book',validate:validateNotebook,attachmentIds:book=>book.entries.map(e=>e.source.assetId).filter(Boolean)});}
 async list(){return (await this.#records.list()).map(({record:book,revision})=>({id:book.id,title:book.title,updatedAt:book.updatedAt,revision}));}
 async load(id){const {record:book,...rest}=await this.#records.load(id);return {book,...rest};}
 save(book,assets,options){return this.#records.save(book,assets,options);}
 dispose(){return this.#records.dispose();}
}
export async function notebookBackup(book, assets) {
  const attachments = await encodeAttachments(assets);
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
