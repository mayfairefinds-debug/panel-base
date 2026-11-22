// Original minimal ZIP writer: UTF-8 names, raw deflate, fixed DOS epoch, ZIP32.
import {deflateRawSync} from 'node:zlib';
const table=Uint32Array.from({length:256},(_,value)=>{for(let n=0;n<8;n++)value=value&1?0xedb88320^(value>>>1):value>>>1;return value>>>0;});
const crc32=bytes=>{let crc=0xffffffff;for(const byte of bytes)crc=table[(crc^byte)&255]^(crc>>>8);return(crc^0xffffffff)>>>0;};
export function zipFiles(files){
 const entries=[...files].sort(([a],[b])=>a<b?-1:a>b?1:0);
 if(entries.length>65535)throw Error('Too many files for a ZIP32 package');
 const local=[],central=[];let offset=0;
 for(const [path,body]of entries){
  if(!path||path.split('/').some(part=>!part||part==='.'||part==='..')||path.includes('\\')||path.includes('\0'))throw Error('Invalid ZIP entry');
  const name=Buffer.from(path),bytes=Buffer.from(body),compressed=deflateRawSync(bytes),crc=crc32(bytes);
  if(name.length>65535||bytes.length>0xffffffff||compressed.length>0xffffffff||offset>0xffffffff)throw Error('ZIP32 size limit exceeded');
  const header=Buffer.alloc(30);header.writeUInt32LE(0x04034b50);header.writeUInt16LE(20,4);header.writeUInt16LE(0x800,6);header.writeUInt16LE(8,8);header.writeUInt16LE(33,12);header.writeUInt32LE(crc,14);header.writeUInt32LE(compressed.length,18);header.writeUInt32LE(bytes.length,22);header.writeUInt16LE(name.length,26);
  local.push(header,name,compressed);
  const entry=Buffer.alloc(46);entry.writeUInt32LE(0x02014b50);entry.writeUInt16LE(20,4);entry.writeUInt16LE(20,6);entry.writeUInt16LE(0x800,8);entry.writeUInt16LE(8,10);entry.writeUInt16LE(33,14);entry.writeUInt32LE(crc,16);entry.writeUInt32LE(compressed.length,20);entry.writeUInt32LE(bytes.length,24);entry.writeUInt16LE(name.length,28);entry.writeUInt32LE(offset,42);
  central.push(entry,name);offset+=header.length+name.length+compressed.length;
 }
 const directory=Buffer.concat(central),end=Buffer.alloc(22);
 if(offset+directory.length>0xffffffff)throw Error('ZIP32 size limit exceeded');
 end.writeUInt32LE(0x06054b50);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...local,directory,end]);
}
