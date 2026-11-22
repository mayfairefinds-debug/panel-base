import {readdir,readFile,lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';

export const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function filesUnder(root,prefix=''){
 const result=[];
 for(const entry of await readdir(join(root,prefix),{withFileTypes:true})){
  const path=prefix?`${prefix}/${entry.name}`:entry.name;
  if(entry.isSymbolicLink())throw Error(`Symlink is not a release file: ${path}`);
  if(entry.isDirectory())result.push(...await filesUnder(root,path));
  else if(entry.isFile())result.push(path);
  else throw Error(`Unsupported release entry: ${path}`);
 }
 return result.sort();
}
export async function verifyRelease(directory){
 const root=resolve(directory);
 if(!(await lstat(root)).isDirectory())throw Error('Release root must be an ordinary directory');
 const manifestPath=join(root,'manifest.json');
 if(!(await lstat(manifestPath)).isFile()||(await lstat(manifestPath)).isSymbolicLink())throw Error('Manifest must be an ordinary file');
 const manifest=JSON.parse(await readFile(manifestPath,'utf8'));
 if(manifest.schemaVersion!==1||manifest.product!=='Panel Base'||!Array.isArray(manifest.files)||!manifest.files.length)throw Error('Invalid release manifest');
 const paths=manifest.files.map(file=>file.path);
 if(new Set(paths).size!==paths.length||paths.some(path=>typeof path!=='string'||!path||path==='manifest.json'||path.split('/').some(part=>!part||part==='.'||part==='..'||part.startsWith('.'))||path.includes('\\')||path.includes('\0')))throw Error('Invalid manifest paths');
 const actual=(await filesUnder(root)).filter(path=>path!=='manifest.json');
 if(JSON.stringify(actual)!==JSON.stringify([...paths].sort()))throw Error('Release contains missing or unexpected files');
 for(const file of manifest.files){
  const bytes=await readFile(join(root,file.path));
  if(bytes.length!==file.bytes||sha256(bytes)!==file.sha256)throw Error(`Release integrity mismatch: ${file.path}`);
 }
 const identity=sha256(JSON.stringify({version:manifest.version,files:manifest.files}));
 if(identity!==manifest.contentHash)throw Error('Release content identity mismatch');
 return manifest;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{const manifest=await verifyRelease(process.argv[2]||fileURLToPath(new URL('./',import.meta.url)));console.log(`Verified Panel Base ${manifest.version}: ${manifest.files.length} files (${manifest.contentHash.slice(0,12)}).`);}
 catch(error){console.error(error.message);process.exitCode=1;}
}
