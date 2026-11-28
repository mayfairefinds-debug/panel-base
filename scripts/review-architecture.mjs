// Run from an independently controlled, reviewed checkout. Never import candidate code.
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {entryChanges} from './check-architecture.mjs'; // reviewed checkout only
const root=fileURLToPath(new URL('../',import.meta.url));
const baselinePath='tests/architecture-baseline.json';
const protectedPath=p=>p===baselinePath||p==='AGENTS.md'||p==='package.json'||p==='docs/ARCHITECTURE.md'||p==='PANELBASE.md'||p.startsWith('.github/')||p.startsWith('scripts/check-')||p==='scripts/check.mjs'||p==='scripts/review-architecture.mjs'||p.startsWith('scripts/package-')||p==='server/kit-assets.mjs'||/^apps\/[^/]+\/serve\.mjs$/.test(p)||/^tests\/(?:architecture-baseline|architecture-review|layers|programs|distribution|embed|capability-explorer)\.test\.mjs$/.test(p)||/^dist\/(?:checklist|extensions|capability-catalog)\.js$/.test(p)||/^dist\/(?:embed\/manifest|core\/feature-contract|core\/atom-capabilities|components\/composition)\.js$/.test(p);
export function reviewPolicy(previous,next,changed){
 const review=changed.filter(protectedPath).sort(), violations=[];
 if(!Array.isArray(previous.paths)||!Array.isArray(next.paths)||!Array.isArray(previous.identities)||!Array.isArray(next.identities))throw Error('Invalid baseline');
 const old=new Set(previous.paths);
 for(const p of next.paths)if(!old.has(p))violations.push('Expanded entry baseline: '+p);
 if(previous.version!==next.version||previous.sourceCommit!==next.sourceCommit)violations.push('Baseline provenance changed');
 if(!isDeepStrictEqual(previous.identities,next.identities))violations.push('Frozen identity evidence changed');
 return {review,violations};
}
export function reviewCommits(trusted,candidate,{cwd=root}={}){
 for(const sha of [trusted,candidate])if(!/^[a-f0-9]{40}$/.test(sha))throw Error('Provide two exact lowercase commit SHAs');
 const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8',maxBuffer:16*1024*1024});
 for(const sha of [trusted,candidate])if(git('cat-file','-t',sha).trim()!=='commit')throw Error('Not a commit: '+sha);
 git('merge-base','--is-ancestor',trusted,candidate);
 const read=sha=>JSON.parse(git('show',sha+':'+baselinePath));
 const previous=read(trusted),next=read(candidate);
 const changed=git('diff','--no-renames','--name-only','-z',trusted,candidate,'--').split('\0').filter(Boolean);
 // This check reads Git objects only, never imports or executes candidate modules.
 const files=git('ls-tree','-r','--name-only','-z',candidate).split('\0').filter(Boolean);
 const report=reviewPolicy(previous,next,changed);
 const roots=entryChanges(files,next.paths);
 for(const p of roots.added)report.violations.push('Unlisted entry candidate: '+p);
 for(const p of roots.removed)report.violations.push('Missing listed entry candidate: '+p);
 return {trusted,candidate,...report};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv.length!==4)throw Error('Usage: node scripts/review-architecture.mjs TRUSTED_SHA CANDIDATE_SHA');
 const result=reviewCommits(process.argv[2],process.argv[3]);
 console.log(JSON.stringify(result,null,2));
 if(result.violations.length||result.review.length)process.exitCode=1;
}
