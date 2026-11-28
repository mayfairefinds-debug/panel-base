// Run from an independently controlled, reviewed checkout. Never import candidate code.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {capabilityCatalog} from '../dist/capability-catalog.js'; // trusted inventory only
import {entryCandidate,entryChanges} from './check-architecture.mjs'; // reviewed checkout only
const root=fileURLToPath(new URL('../',import.meta.url));
const baselinePath='tests/architecture-baseline.json';
const protectedPath=p=>p===baselinePath||p==='AGENTS.md'||p==='package.json'||p==='docs/ARCHITECTURE.md'||p==='docs/USE-CASE-DEVELOPMENT.md'||p==='docs/SYSTEMS.md'||p==='docs/LAYERED-KIT.md'||p==='docs/ATOM-CAPABILITIES.md'||p==='docs/VERIFICATION.md'||p==='PANELBASE.md'||p.startsWith('.github/')||p.startsWith('scripts/check-')||p==='scripts/check.mjs'||p==='scripts/review-architecture.mjs'||p==='scripts/capabilities.mjs'||p.startsWith('scripts/package-')||p==='server/kit-assets.mjs'||p==='server/static-host.mjs'||p==='serve.mjs'||p.startsWith('deployment/')||/^apps\/[^/]+\/serve\.mjs$/.test(p)||/^tests\/(?:architecture-baseline|architecture-review|capabilities-cli|layers|programs|distribution|embed|capability-explorer)\.test\.mjs$/.test(p)||/^dist\/(?:checklist|extensions|capability-catalog)\.js$/.test(p)||/^dist\/(?:embed\/manifest|core\/feature-contract|core\/atom-capabilities|components\/composition)\.js$/.test(p);
export function reviewPolicy(previous,next,changed){
 const review=changed.filter(protectedPath).sort(), violations=[];
 if(!Array.isArray(previous.paths)||!Array.isArray(next.paths)||!Array.isArray(previous.identities)||!Array.isArray(next.identities))throw Error('Invalid baseline');
 const old=new Set(previous.paths);
 for(const p of next.paths)if(!old.has(p))violations.push('Expanded entry baseline: '+p);
 if(previous.version!==next.version||previous.sourceCommit!==next.sourceCommit)violations.push('Baseline provenance changed');
 if(!isDeepStrictEqual(previous.identities,next.identities))violations.push('Frozen identity evidence changed');
 return {review,violations};
}
// New reusable source and registry edits need review evidence, not automatic approval.
export function reuseTargets(added,changed){
 return [...new Set([...added.filter(p=>/^dist\/(?:core|platform|atoms|display|charts|components|effects|presets)\/.+\.(?:js|css)$/.test(p)),...changed.filter(p=>/^dist\/(?:checklist|extensions)\.js$/.test(p))])].sort();
}
export function reuseIssues(targets,evidence,{trusted,candidate,knownIds,baseFiles,candidateFiles}){
 if(!targets.length)return [];
 if(!evidence||evidence.trusted!==trusted||evidence.candidate!==candidate||!Array.isArray(evidence.decisions)||evidence.decisions.length>128)return ['Missing or revision-mismatched reuse evidence'];
 const ids=new Set(knownIds),before=new Set(baseFiles),after=new Set(candidateFiles),covered=new Set(),issues=[];
 const nonblank=x=>typeof x==='string'&&x.trim().length>0&&x.length<=4000;
 for(const d of evidence.decisions){
  if(!d||!Array.isArray(d.paths)||!d.paths.length||!d.paths.every(p=>targets.includes(p))||!['compose','extend','new'].includes(d.classification)||!nonblank(d.requirement)||!nonblank(d.query)||!nonblank(d.rationale)||!Array.isArray(d.consideredIds)||!d.consideredIds.every(id=>ids.has(id))||!Array.isArray(d.inspectedPaths)||!d.inspectedPaths.length||!d.inspectedPaths.every(p=>before.has(p))||!Array.isArray(d.testPaths)||!d.testPaths.length||!d.testPaths.every(p=>after.has(p)&&/^tests\/.+\.test\.mjs$/.test(p))){
   issues.push('Invalid reuse decision');continue;
  }
  if(d.classification!=='new'&&!d.consideredIds.length){issues.push('Composition or extension requires existing capability IDs');continue;}
  if(d.classification==='new'&&!nonblank(d.gap)){issues.push('New capability requires explicit gap rationale');continue;}
  for(const p of d.paths){if(covered.has(p))issues.push('Duplicate reuse coverage: '+p);covered.add(p);}
 }
 for(const p of targets)if(!covered.has(p))issues.push('Missing reuse decision: '+p);
 return issues;
}
// Conservative review of new mount/registration/admission syntax in changed lines.
// Not a parser: false positives need review; computed calls can evade it.
export function mountCandidates(diff){
 const result=new Set();let path='';
 for(const line of diff.split('\n')){
  if(line.startsWith('+++ ')){path=line.startsWith('+++ b/')?line.slice(6):'';continue;}
  if(!path||!/^dist\/.*\.js$|^apps\/.*\.mjs$|^server\/.*\.mjs$/.test(path)||!line.startsWith('+'))continue;
  if(/\bcustomElements\s*\.\s*define\s*\(|\bcreateStaticHost\s*\(|\b(?:createServer|mountFeatureWorkspace)\s*\(|\bnew\s+(?:PanelWorkspace|FeatureHost)\s*\(|\b(?:document\.body|document\.documentElement)\s*\.\s*(?:append|appendChild|replaceChildren)\s*\(/.test(line.slice(1)))result.add(path);
 }
 return [...result].sort();
}
export function assertTrustedCheckout(trusted,head,status){
 if(head!==trusted)throw Error('Reviewer checkout HEAD must equal trusted revision');
 if(status.trim())throw Error('Reviewer checkout must be clean; keep evidence outside it');
}
export function committedTreeEntries(raw){
 return raw.split('\0').filter(Boolean).map(record=>{
  const match=/^([0-7]{6}) (blob|tree|commit) ([a-f0-9]{40})\t([\s\S]+)$/.exec(record);
  if(!match)throw Error('Malformed Git tree record');
  return {mode:match[1],type:match[2],path:match[4]};
 });
}
export function reviewCommits(trusted,candidate,{cwd=root,evidence}={}){
 for(const sha of [trusted,candidate])if(!/^[a-f0-9]{40}$/.test(sha))throw Error('Provide two exact lowercase commit SHAs');
 const runGit=(directory,...args)=>execFileSync('git',['--no-replace-objects',...args],{cwd:directory,encoding:'utf8',maxBuffer:16*1024*1024});
 const git=(...args)=>runGit(cwd,...args);
 assertTrustedCheckout(trusted,runGit(root,'rev-parse','HEAD').trim(),runGit(root,'status','--porcelain=v1','--untracked-files=all','--ignore-submodules=none'));
 for(const sha of [trusted,candidate])if(git('cat-file','-t',sha).trim()!=='commit')throw Error('Not a commit: '+sha);
 git('merge-base','--is-ancestor',trusted,candidate);
 const read=sha=>JSON.parse(git('show',sha+':'+baselinePath));
 const previous=read(trusted),next=read(candidate);
 const changed=git('diff','--no-ext-diff','--no-textconv','--no-renames','--name-only','-z',trusted,candidate,'--').split('\0').filter(Boolean);
 // This check reads Git objects only, never imports or executes candidate modules.
 const tree=committedTreeEntries(git('ls-tree','-r','-z',candidate));
 const files=tree.map(entry=>entry.path);
 const report=reviewPolicy(previous,next,changed);
 const mounts=mountCandidates(git('diff','--no-ext-diff','--no-textconv','--no-renames','--unified=0',trusted,candidate,'--','dist','apps','server'));
 report.review=[...new Set([...report.review,...mounts])].sort();
 for(const entry of tree)if(entryCandidate(entry.path)&&(entry.type!=='blob'||!['100644','100755'].includes(entry.mode)))report.violations.push('Nonregular committed entry candidate: '+entry.path);
 const roots=entryChanges(files,next.paths);
 for(const p of roots.added)report.violations.push('Unlisted entry candidate: '+p);
 for(const p of roots.removed)report.violations.push('Missing listed entry candidate: '+p);
 const baseFiles=git('ls-tree','-r','--name-only','-z',trusted).split('\0').filter(Boolean);
 const prior=new Set(baseFiles);
 const targets=reuseTargets(files.filter(p=>!prior.has(p)),changed);
 const reuse=reuseIssues(targets,evidence,{trusted,candidate,knownIds:capabilityCatalog().map(e=>e.id),baseFiles,candidateFiles:files});
 // Even a structurally valid receipt is a human review item, not proof of necessity.
 return {trusted,candidate,...report,mountCandidates:mounts,reuseTargets:targets,reuseIssues:reuse};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(![4,5].includes(process.argv.length))throw Error('Usage: node scripts/review-architecture.mjs TRUSTED_SHA CANDIDATE_SHA [REUSE_EVIDENCE_JSON]');
 const result=reviewCommits(process.argv[2],process.argv[3],{evidence:process.argv[4]?JSON.parse(readFileSync(process.argv[4],'utf8')):undefined});
 console.log(JSON.stringify(result,null,2));
 if(result.violations.length||result.review.length||result.reuseTargets.length||result.reuseIssues.length)process.exitCode=1;
}
