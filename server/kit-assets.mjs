/** Shared public kit assets; neither application's startup/backend belongs here. */
const directories=new Set(['core','platform','atoms','display','charts','components','effects','presets','registry','tools']);
const files=new Set(['tokens.css','library.css','favicon.svg','components.js','atoms.js','checklist.js','extensions.js','extension-demos.js','library-demos.js','library-data.js','workspace-bench.js']);
export const isKitAsset=path=>directories.has(path.split('/')[1])||files.has(path.slice(1));
