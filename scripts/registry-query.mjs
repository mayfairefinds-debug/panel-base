// Registry query CLI. Same pattern as capabilities.mjs.
// Usage: node scripts/registry-query.mjs <command> [args] [--flags]
import {pathToFileURL} from 'node:url';
import {queryTools,querySpaces,toolDetail,spaceDetail} from '../dist/registry/query.js';

const help = `Usage:
  node scripts/registry-query.mjs tools [--search "query"] [--tags tag1,tag2] [--space id] [--limit N]
  node scripts/registry-query.mjs spaces [--search "query"] [--tags tag1,tag2] [--tool id] [--limit N]
  node scripts/registry-query.mjs tool <id>
  node scripts/registry-query.mjs space <id>
  node scripts/registry-query.mjs --help`;

function parseFlags(args) {
  const flags = {};
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i], value = args[i + 1];
    if (!key.startsWith('--') || value === undefined) throw Error('Invalid flag: ' + key);
    flags[key.slice(2)] = value;
  }
  return flags;
}

export function registryCommand(args) {
  if (!args.length || (args.length === 1 && args[0] === '--help')) return {help};
  const [command, ...rest] = args;

  if (command === 'tool') {
    if (!rest[0] || rest[0].startsWith('--')) throw Error('tool requires an ID.\n' + help);
    const result = toolDetail(rest[0]);
    if (!result) throw Error('Unknown tool: ' + rest[0]);
    return result;
  }

  if (command === 'space') {
    if (!rest[0] || rest[0].startsWith('--')) throw Error('space requires an ID.\n' + help);
    const result = spaceDetail(rest[0]);
    if (!result) throw Error('Unknown space: ' + rest[0]);
    return result;
  }

  if (command === 'tools') {
    const flags = parseFlags(rest);
    const opts = {};
    if (flags.search) opts.search = flags.search;
    if (flags.tags) opts.tags = flags.tags.split(',');
    if (flags.space) opts.space = flags.space;
    if (flags.limit) opts.limit = Number(flags.limit);
    return queryTools(opts);
  }

  if (command === 'spaces') {
    const flags = parseFlags(rest);
    const opts = {};
    if (flags.search) opts.search = flags.search;
    if (flags.tags) opts.tags = flags.tags.split(',');
    if (flags.tool) opts.tool = flags.tool;
    if (flags.limit) opts.limit = Number(flags.limit);
    return querySpaces(opts);
  }

  throw Error('Unknown command: ' + command + '\n' + help);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = registryCommand(process.argv.slice(2));
    console.log(result.help ?? JSON.stringify(result, null, 2));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
