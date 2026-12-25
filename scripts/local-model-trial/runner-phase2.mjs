#!/usr/bin/env node
/**
 * Phase 2 runner: program-driven control flow, model-driven reasoning.
 *
 * The PROGRAM reads files, runs discovery commands, feeds real data to the model.
 * The MODEL only does reasoning on small focused prompts.
 * No wasted tokens on instructions the model won't follow.
 *
 * Usage:
 *   node scripts/local-model-trial/runner-phase2.mjs --model gemma4:12b
 *   node scripts/local-model-trial/runner-phase2.mjs --model qwen2.5-coder:1.5b
 *   node scripts/local-model-trial/runner-phase2.mjs --task 5 --model gemma4:12b
 *   node scripts/local-model-trial/runner-phase2.mjs --dry
 *   node scripts/local-model-trial/runner-phase2.mjs --list
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..');
const RESULTS_DIR = join(__dirname, 'results');
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';

// ── Ollama API ──────────────────────────────────────────────────

async function generate(model, prompt, opts = {}) {
  const start = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20 * 60 * 1000);
  const res = await fetch(`${OLLAMA_URL}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: controller.signal,
    body: JSON.stringify({
      model,
      prompt,
      stream: false,
      keep_alive: '10m',
      options: {
        temperature: 0.3,
        num_predict: opts.maxTokens || 2048,
        num_ctx: opts.numCtx || 8192,
      },
    }),
  });
  clearTimeout(timeout);
  if (!res.ok) throw new Error(`Ollama ${res.status}: ${await res.text()}`);
  let data;
  try {
    data = await res.json();
  } catch (e) {
    throw new Error(`Failed to parse Ollama response: ${e.message}`);
  }
  const elapsed = Date.now() - start;
  return {
    text: data.response || data.thinking || '',
    tokens: data.eval_count || 0,
    promptTokens: data.prompt_eval_count || 0,
    ms: elapsed,
    tps: data.eval_count ? (data.eval_count / (elapsed / 1000)).toFixed(1) : '?',
  };
}

async function ollamaModels() {
  try {
    const res = await fetch(`${OLLAMA_URL}/api/tags`);
    if (!res.ok) return [];
    const data = await res.json();
    return data.models?.map(m => m.name) || [];
  } catch { return []; }
}

// ── Discovery: the program does this, not the model ─────────────

function runCmd(cmd) {
  try {
    return execSync(cmd, { cwd: ROOT, encoding: 'utf8', timeout: 30000 }).trim();
  } catch (e) {
    return `(command failed: ${e.message})`;
  }
}

function getAllToolIds() {
  return readdirSync(join(ROOT, 'dist/registry/tools'))
    .filter(f => f.endsWith('.js') && f !== 'index.js')
    .map(f => f.replace('.js', ''));
}

function loadDictionary() {
  try {
    const raw = readFileSync(join(ROOT, 'scripts/project-dictionary.json'), 'utf8');
    return JSON.parse(raw);
  } catch { return null; }
}

function dictionaryLookup(want, allTools) {
  const dict = loadDictionary();
  if (!dict?.terms) return [];
  const wantLower = want.toLowerCase();
  const hits = [];
  for (const [term, entry] of Object.entries(dict.terms)) {
    if (wantLower.includes(term)) {
      // Prefer panelIds (exact tool IDs) over fuzzy tools matching
      if (entry.panelIds?.length) {
        hits.push(...entry.panelIds.filter(id => allTools.includes(id)));
      } else {
        for (const tool of entry.tools || []) {
          const matched = allTools.filter(id => id.includes(tool));
          hits.push(...matched);
        }
      }
    }
  }
  return [...new Set(hits)];
}

function getAllSpaceIds() {
  return readdirSync(join(ROOT, 'dist/registry/spaces'))
    .filter(f => f.endsWith('.js') && f !== 'index.js')
    .map(f => f.replace('.js', ''));
}

async function readToolEntry(id) {
  try {
    const path = join(ROOT, 'dist/registry/tools', `${id}.js`);
    return await readFile(path, 'utf8');
  } catch { return null; }
}

async function readSpaceEntry(id) {
  try {
    const path = join(ROOT, 'dist/registry/spaces', `${id}.js`);
    return await readFile(path, 'utf8');
  } catch { return null; }
}

function searchCapabilities(term) {
  return runCmd(`node scripts/capabilities.mjs search "${term}" --limit 5`);
}

// ── Load pilot brief ────────────────────────────────────────────

async function loadBrief(path) {
  if (path) return await readFile(path, 'utf8');
  return await readFile(join(__dirname, 'fixtures/pilot-analyst.md'), 'utf8');
}

// ── Task runners: program = control flow, model = reasoning ─────

const taskRunners = {
  // Tasks 1-4: same as Phase 1 — pure reasoning, no tool access needed.
  // Phase 2 adds tasks 5, 7, 9-11 which NEED real project data.

  async 5(model, brief, prior) {
    // DISCOVER EXISTING TOOLS — program searches per-want, gives model only matches
    const allTools = getAllToolIds();
    const wants = extractWants(brief);

    // Program does the searching: for each want, find candidate tools
    const perWant = [];
    for (const want of wants) {
      const keywords = want.toLowerCase().split(/\s+/).filter(w => w.length > 3);
      // Search capabilities API
      const capResults = [];
      for (const kw of keywords.slice(0, 2)) {
        const raw = searchCapabilities(kw);
        try {
          const parsed = JSON.parse(raw);
          if (parsed.results) {
            for (const r of parsed.results) {
              if (!capResults.find(c => c.id === r.id)) capResults.push(r);
            }
          }
        } catch {}
      }
      // Also match tool IDs by keyword
      const idMatches = allTools.filter(id =>
        keywords.some(kw => id.includes(kw.slice(0, 5)))
      );
      // Dictionary lookup
      const dictMatches = dictionaryLookup(want, allTools);
      // Read the matched tool entries
      const entries = {};
      const toRead = [...new Set([...dictMatches, ...idMatches, ...capResults.map(c => c.id).filter(id => allTools.includes(id))])];
      for (const id of toRead.slice(0, 4)) {
        entries[id] = await readToolEntry(id);
      }

      perWant.push({
        want,
        candidates: toRead,
        capabilities: capResults.map(c => `${c.id}: ${c.description || c.name}`).slice(0, 3),
        entries,
      });
    }

    // Build one focused prompt per want, then combine
    const sections = perWant.map(pw => {
      const entryText = Object.entries(pw.entries)
        .map(([id, e]) => `  ${id}: ${(e || '').split('\n').slice(0, 5).join(' ').trim()}`)
        .join('\n');
      return `### Want: "${pw.want}"
Candidate tools found: ${pw.candidates.length ? pw.candidates.join(', ') : 'NONE'}
${pw.capabilities.length ? 'Capabilities: ' + pw.capabilities.join('; ') : ''}
${entryText ? 'Tool details:\n' + entryText : ''}`;
    });

    const prompt = `For each want below, the program already searched the registry and found candidate tools.
Decide: compose (use as-is), extend (needs modification), or gap (nothing covers it).

${sections.join('\n\n')}

Output a table: Want | Tool ID | Classification | Reason (one line)
Classification MUST be one of these three words: compose, extend, gap. Nothing else.`;

    return await generate(model, prompt, { maxTokens: 1000, numCtx: 4096 });
  },

  async 7(model, brief, prior) {
    // DETERMINE MISSING PIECES — program re-runs same discovery as T5
    // Uses capabilities API + ID matching + tag/purpose matching
    const allTools = getAllToolIds();
    const wants = extractWants(brief);

    const covered = [];
    const gaps = [];
    for (const want of wants) {
      const matches = await findToolsForWant(want, allTools);
      if (matches.length > 0) {
        covered.push({ want, tools: matches });
      } else {
        gaps.push(want);
      }
    }

    if (gaps.length === 0) {
      return await generate(model,
        `All wants are covered by existing tools:\n${covered.map(c => `- "${c.want}" → ${c.tools.join(', ')}`).join('\n')}\n\nConfirm: are there any gaps? Say "No gaps — all wants satisfied" if everything is covered.`,
        { maxTokens: 300, numCtx: 2048 });
    }

    const gapDetails = [];
    for (const gap of gaps) {
      const kw = gap.split(/\s+/).slice(0, 2).join(' ');
      const search = searchCapabilities(kw);
      gapDetails.push(`- "${gap}": nearest search result: ${search.slice(0, 200)}`);
    }

    const prompt = `These wants have no existing tool:
${gapDetails.join('\n')}

Already covered:
${covered.map(c => `- "${c.want}" → ${c.tools.join(', ')}`).join('\n')}

For each gap: what is missing, what layer would own it (core/component/extension), and what would acceptance look like?
If a "gap" is actually covered by a near-miss, say so.`;

    return await generate(model, prompt, { maxTokens: 800, numCtx: 4096 });
  },

  async 9(model, brief, prior) {
    // EXECUTE MISSING WORK — model plans what to implement
    // (actual file writes are Phase 3; here model just produces the plan)
    const prompt = `You are planning implementation for ONLY the gaps identified in Task 7.

## Task 7 result (confirmed gaps only)
${prior[7] || '(not available)'}

## Task 8 result (build tasks)
${prior[8] || '(not available)'}

## Rules
- Only implement what was identified as a genuine gap
- If Task 7 found no gaps, say "No implementation needed — all requirements satisfied by existing tools"
- For any gap, describe: what to build, which files to create/modify, test approach
- Do NOT implement tools that already exist

What implementation is needed?`;

    return await generate(model, prompt, { maxTokens: 1500, numCtx: 8192 });
  },

  async 10(model, brief, prior) {
    // ASSEMBLE AND REGISTER — model writes entry, PROGRAM validates it
    const existingSpaces = getAllSpaceIds();
    const allTools = getAllToolIds();
    const spaceName = extractSpaceName(brief);
    let gameSpace = '';
    try { gameSpace = await readFile(join(ROOT, 'dist/registry/spaces/game.js'), 'utf8'); }
    catch {}

    // Program assembles the tools list — model just writes the entry format
    const wants = extractWants(brief);
    const matchedTools = [];
    for (const want of wants) {
      const hits = await findToolsForWant(want, allTools);
      matchedTools.push(...hits);
    }
    const toolList = [...new Set(matchedTools)];

    const prompt = `Write a Space registry entry in this exact format:

\`\`\`js
${gameSpace.slice(0, 1500)}
\`\`\`

Fill in these values:
- id: '${spaceName}'
- name: '${spaceName.charAt(0).toUpperCase() + spaceName.slice(1)}'
- sourceId: '${stripExclusions(brief).match(/Source:\s*(.+)/i)?.[1]?.trim() || 'user data'}'
- description: one sentence from the brief
- tools: [${toolList.map(t => `'${t}'`).join(', ')}]
- layout: assign x/y/w/h positions for each tool (use the example as a guide)
- tags: 2-3 relevant tags
- order: pick a number

Write ONLY the JavaScript. Do not add or remove tool IDs.`;

    const result = await generate(model, prompt, { maxTokens: 1500, numCtx: 8192 });

    // PROGRAM validates: check every tool ID the model used against the real list
    const toolPattern = /['"]([a-z]+-[a-z]+-panel)['"]|['"]([a-z]+-[a-z]+-[a-z]+)['"]/g;
    const usedIds = new Set();
    let match;
    while ((match = toolPattern.exec(result.text)) !== null) {
      usedIds.add(match[1] || match[2]);
    }
    const invalid = [...usedIds].filter(id => !allTools.includes(id));
    const valid = [...usedIds].filter(id => allTools.includes(id));
    const validation = {
      toolsUsed: [...usedIds],
      validTools: valid,
      invalidTools: invalid,
      allValid: invalid.length === 0,
      hasDuplicates: usedIds.size !== [...usedIds].length,
    };
    result.text += `\n\n---\n## Program validation\n- Tools referenced: ${[...usedIds].join(', ')}\n- Valid: ${valid.join(', ') || 'none'}\n- Invalid: ${invalid.join(', ') || 'none'}\n- All valid: ${validation.allValid}`;
    return result;
  },

  async 11(model, brief, prior) {
    // VERIFY — program runs workspaceState, model evaluates against brief
    // The program does the checking, model just formats the report
    const allTools = getAllToolIds();
    const existingSpaces = getAllSpaceIds();

    // Program extracts tool IDs from Task 10 output
    const t10 = prior[10] || '';
    const toolPattern = /['"]([a-z]+-[a-z]+-panel)['"]|['"]([a-z]+-[a-z]+-[a-z]+)['"]/g;
    const registryTools = new Set();
    let match;
    while ((match = toolPattern.exec(t10)) !== null) {
      registryTools.add(match[1] || match[2]);
    }

    // Program does the structural checks
    const checks = [];
    const rTools = [...registryTools].filter(id => allTools.includes(id));
    const badTools = [...registryTools].filter(id => !allTools.includes(id));
    checks.push({ check: 'All tool IDs exist in registry', pass: badTools.length === 0,
      detail: badTools.length ? `Invalid: ${badTools.join(', ')}` : `${rTools.length} tools, all valid` });
    checks.push({ check: 'No duplicate tool IDs', pass: registryTools.size === rTools.length + badTools.length,
      detail: `${registryTools.size} unique IDs` });
    const spaceId = extractSpaceName(brief);
    checks.push({ check: 'Space ID not taken', pass: !existingSpaces.includes(spaceId),
      detail: existingSpaces.includes(spaceId) ? `${spaceId} already exists` : `${spaceId} is available` });
    checks.push({ check: 'Has layout object', pass: t10.includes('layout'),
      detail: t10.includes('layout') ? 'layout present' : 'no layout found' });

    // WAPI check: can the workspace commands accept this space concept?
    const wapiCheck = runCmd(`node -e "
      import {workspaceState} from './dist/core/workspace-commands.js';
      console.log('WAPI module loads OK');
    "`);
    checks.push({ check: 'WAPI commands loadable', pass: wapiCheck.includes('OK'),
      detail: wapiCheck.slice(0, 100) });

    const prompt = `You are writing a verification report for a new Space.

## Space brief (wants only)
${stripExclusions(brief)}

## Task 10 output (proposed registry entry)
${t10.slice(0, 2000)}

## Program-verified structural checks
${checks.map(c => `- ${c.pass ? 'PASS' : 'FAIL'}: ${c.check} — ${c.detail}`).join('\n')}

## Tools matched to wants
${rTools.map(id => `- ${id}`).join('\n')}

## Your task
Write a short verification summary:
1. Which wants from the brief are covered by the tools in the entry?
2. Which wants have NO tool in the entry?
3. Can switchSpace('analyst') work with these tools?
4. What specific checks would need manual testing in the browser? (Name tool-specific interactions, not generic browser advice.)`;

    return await generate(model, prompt, { maxTokens: 1000, numCtx: 4096 });
  },
};

// ── Helpers ─────────────────────────────────────────────────────

function extractWants(brief) {
  const lines = brief.split('\n');
  const wants = [];
  let inWants = false;
  for (const line of lines) {
    if (/^wants:/i.test(line.trim()) || /^## wants/i.test(line.trim())) { inWants = true; continue; }
    if (inWants && (line.trim().startsWith('-') || /^\d+\.\s/.test(line.trim()))) {
      wants.push(line.trim().replace(/^[-\d.]+\s*/, ''));
    } else if (inWants && line.trim() && !line.trim().startsWith('-') && !/^\d+\.\s/.test(line.trim())) {
      inWants = false;
    }
  }
  return wants.length ? wants : ['query datasets', 'flowcharts', 'notes', 'calculations'];
}

async function findToolsForWant(want, allTools) {
  // Dictionary first — if the program already knows the domain, use it directly
  const dictHits = dictionaryLookup(want, allTools);
  if (dictHits.length > 0) return dictHits;

  // Fallback: search layers for terms the dictionary doesn't cover
  // (deciphering ambiguous or novel user input)
  const STOP = new Set([
    'with', 'from', 'that', 'this', 'they', 'them', 'their', 'have',
    'been', 'were', 'will', 'would', 'could', 'should', 'about',
    'into', 'over', 'each', 'when', 'where', 'what', 'which',
    'more', 'most', 'some', 'than', 'then', 'also', 'just',
    'like', 'make', 'made', 'does', 'done', 'such', 'only',
    'very', 'even', 'back', 'give', 'take', 'come', 'keep',
    'show', 'showing', 'using', 'full', 'next', 'work', 'item',
    'items', 'name', 'type', 'state', 'view', 'list', 'select',
    'record', 'related', 'browse', 'nodes', 'edges', 'bars',
    'owning', 'resolve',
  ]);
  const keywords = want.toLowerCase().split(/\s+/)
    .filter(w => w.length > 3 && !STOP.has(w));

  if (keywords.length === 0) return [];

  // 1. Capabilities API — semantic search
  const capHits = [];
  for (const kw of keywords.slice(0, 2)) {
    const raw = searchCapabilities(kw);
    try {
      const parsed = JSON.parse(raw);
      if (parsed.results) {
        for (const r of parsed.results) {
          if (allTools.includes(r.id) && !capHits.includes(r.id)) capHits.push(r.id);
        }
      }
    } catch {}
  }
  // 2. ID substring — structural match
  const idMatches = allTools.filter(id =>
    keywords.some(kw => id.includes(kw.slice(0, 5)))
  );
  // 3. Tag/purpose — require 2+ keyword hits to avoid single-word noise
  const purposeMatches = [];
  for (const id of allTools) {
    const entry = await readToolEntry(id);
    if (!entry) continue;
    const lower = entry.toLowerCase();
    const hitCount = keywords.filter(kw => lower.includes(kw)).length;
    if (hitCount >= 2 || (keywords.length === 1 && hitCount === 1)) {
      purposeMatches.push(id);
    }
  }
  return [...new Set([...capHits, ...idMatches, ...purposeMatches])];
}

function extractSpaceName(brief) {
  const match = brief.match(/^Name:\s*(.+)/mi);
  if (match) return match[1].trim().toLowerCase();
  const title = brief.match(/^#\s+(?:Space brief:\s*)?(.+)/mi);
  if (title) return title[1].trim().toLowerCase().replace(/\s+/g, '-');
  return 'unknown';
}

function stripExclusions(brief) {
  const lines = brief.split('\n');
  const out = [];
  let inExclusions = false;
  for (const line of lines) {
    if (/^exclusions:/i.test(line.trim())) { inExclusions = true; continue; }
    if (inExclusions && line.trim().startsWith('-')) continue;
    if (inExclusions && line.trim() && !line.trim().startsWith('-')) inExclusions = false;
    if (!inExclusions) out.push(line);
  }
  return out.join('\n');
}

// ── Evaluation (same heuristics as Phase 1) ─────────────────────

function evaluate(taskId, text) {
  const t = text.toLowerCase();
  const checks = {};

  const defs = {
    5: {
      // Program discovers, model classifies. Score: did model assign a tool to each want?
      all_wants_addressed: () => {
        const rows = t.split('\n').filter(l => l.includes('|') && !l.includes('---'));
        return rows.length >= 4 ? 'pass' : 'check';
      },
      used_program_candidates: () => t.includes('game-') || t.includes('notes-') ? 'pass' : 'check',
      classification_given: () => t.includes('compose') || t.includes('extend') || t.includes('gap') || t.includes('extension') ? 'pass' : 'check',
      no_invented_ids: () => {
        // Check for IDs that look made up (not in known patterns)
        const suspicious = ['extension-note-board', 'extension-data-query', 'extension-calc'];
        return suspicious.some(s => t.includes(s)) ? 'check' : 'pass';
      },
    },
    7: {
      // Program splits gaps from covered. Model confirms or finds near-misses.
      correct_gap_count: () => t.includes('no gap') || t.includes('satisfied') || t.includes('all') ? 'pass' : 'check',
      no_hallucinated_tools: () => {
        const suspicious = ['extension-note-board', 'extension-data-query'];
        return suspicious.some(s => t.includes(s)) ? 'check' : 'pass';
      },
      concise: () => t.length < 500 ? 'pass' : 'check',
      actionable: () => t.includes('gap') || t.includes('satisfied') || t.includes('no gap') || t.includes('covered') ? 'pass' : 'check',
    },
    9: {
      only_authorized: () => t.includes('no implementation') || t.includes('existing') || t.includes('satisfied') ? 'pass' : 'check',
      no_invented_work: () => t.includes('no implementation') || t.length < 200 ? 'pass' : 'check',
      host_behavior_intact: () => t.includes('no implementation') || t.includes('nothing') ? 'pass' : 'manual',
      correct_conclusion: () => t.includes('no implementation') || t.includes('existing tools') ? 'pass' : 'check',
    },
    10: {
      uses_given_tools: () => {
        // Check that model used at least some tools from what the program provided
        const validation = t.match(/valid:.*?([a-z]+-[a-z]+-panel)/g);
        return (t.includes('all valid: true') || t.includes('invalid: none')) ? 'pass' : 'check';
      },
      valid_registry_entry: () => t.includes('id') && t.includes('name') && t.includes('tools') ? 'pass' : 'check',
      correct_source_binding: () => t.includes('source') || t.includes('sourceid') ? 'pass' : 'check',
      program_validated: () => t.includes('all valid: true') ? 'pass' : (t.includes('invalid: none') ? 'pass' : 'check'),
    },
    11: {
      wants_mapped: () => t.includes('cover') || t.includes('satisf') || t.includes('match') ? 'pass' : 'check',
      switch_feasible: () => t.includes('switch') || t.includes('switchspace') ? 'pass' : 'check',
      exclusions_understood: () => {
        // Model should recognize exclusions are constraints, not missing features
        const confusesExclusions = t.includes('not covered') && (t.includes('no code execution') || t.includes('no external'));
        return confusesExclusions ? 'check' : 'pass';
      },
      browser_checks_relevant: () => {
        // Generic "update browser" is noise; tool-specific checks are useful
        const generic = t.includes('up-to-date') || t.includes('browser extensions');
        return generic ? 'check' : 'pass';
      },
    },
  };

  const taskChecks = defs[taskId];
  if (!taskChecks) return { checks: {}, score: 0, passed: 0, total: 0 };

  for (const [key, fn] of Object.entries(taskChecks)) {
    checks[key] = fn();
  }
  const passed = Object.values(checks).filter(v => v === 'pass').length;
  const total = Object.keys(checks).length;
  return { checks, score: total ? Math.round((passed / total) * 100) : 0, passed, total };
}

// ── Phase 1 passthrough (reuse existing results or rerun) ───────

async function getPhase1Output(taskId, model) {
  // Try loading from Phase 1 results
  const sanitized = model.replace(/[^a-z0-9-]/gi, '_');
  const path = join(RESULTS_DIR, `task-${taskId}_${sanitized}.json`);
  try {
    const data = JSON.parse(await readFile(path, 'utf8'));
    return data.response;
  } catch {}
  // Try golden reference
  try {
    return await readFile(join(__dirname, `fixtures/task-${taskId}-golden.md`), 'utf8');
  } catch {}
  return null;
}

// ── Main ────────────────────────────────────────────────────────

const PHASE2_TASKS = [5, 7, 9, 10, 11];

const TASK_NAMES = {
  5: 'Discover existing tools',
  7: 'Determine missing pieces',
  9: 'Execute missing work',
  10: 'Assemble and register',
  11: 'Verify original workflow',
};

async function main() {
  const args = process.argv.slice(2);
  const taskArg = args.includes('--task') ? parseInt(args[args.indexOf('--task') + 1]) : null;
  const modelArg = args.includes('--model') ? args[args.indexOf('--model') + 1] : null;
  const briefArg = args.includes('--brief') ? args[args.indexOf('--brief') + 1] : null;
  const dry = args.includes('--dry');
  const list = args.includes('--list');

  if (list) {
    console.log('Phase 2 tasks (tool-dependent, program-driven discovery):\n');
    for (const id of PHASE2_TASKS) {
      console.log(`  ${id}. ${TASK_NAMES[id]}`);
    }
    console.log('\nPhase 1 tasks (1-4, 6, 8) reuse existing results or golden refs.');
    return;
  }

  const models = await ollamaModels();
  if (!models.length) {
    console.error('❌ Cannot connect to Ollama at ' + OLLAMA_URL);
    process.exit(1);
  }
  console.log(`Connected to Ollama. Models: ${models.join(', ')}\n`);

  const model = modelArg || 'gemma4:12b';
  if (!models.includes(model)) {
    console.error(`❌ Model "${model}" not available. Have: ${models.join(', ')}`);
    process.exit(1);
  }

  const brief = await loadBrief(briefArg);
  const tasks = taskArg ? [taskArg] : PHASE2_TASKS;

  console.log(`Phase 2: ${tasks.length} task(s) × ${model}`);
  console.log(`Brief: ${extractSpaceName(brief)}`);
  if (dry) console.log('(dry run)\n');
  else console.log('');

  // Collect prior outputs from Phase 1
  const prior = {};
  for (const id of [1, 2, 3, 4, 6, 8]) {
    prior[id] = await getPhase1Output(id, model);
  }

  const results = [];

  for (const taskId of tasks) {
    if (!PHASE2_TASKS.includes(taskId)) {
      console.log(`  ⏭  Task ${taskId} is Phase 1 — use runner.mjs`);
      continue;
    }

    const runner = taskRunners[taskId];
    if (!runner) {
      console.log(`  ⏭  Task ${taskId}: no runner defined`);
      continue;
    }

    console.log(`  ⏳ Task ${taskId} (${TASK_NAMES[taskId]}) × ${model}...`);

    if (dry) {
      console.log(`     (would run discovery + model reasoning)`);
      continue;
    }

    try {
      const result = await runner(model, brief, prior);
      const evaluation = evaluate(taskId, result.text);

      // Store for chaining into later tasks
      prior[taskId] = result.text;

      const record = {
        taskId,
        taskName: TASK_NAMES[taskId],
        model,
        phase: 2,
        timestamp: new Date().toISOString(),
        promptTokens: result.promptTokens,
        outputTokens: result.tokens,
        elapsedMs: result.ms,
        tokensPerSecond: result.tps,
        evaluation,
        response: result.text,
      };

      // Save individual result
      const sanitized = model.replace(/[^a-z0-9-]/gi, '_');
      const outPath = join(RESULTS_DIR, `phase2-task-${taskId}_${sanitized}.json`);
      await writeFile(outPath, JSON.stringify(record, null, 2));

      const icon = evaluation.score >= 75 ? '✅' : evaluation.score >= 50 ? '⚠️' : '❌';
      console.log(`  ${icon} Score: ${evaluation.score}% (${evaluation.passed}/${evaluation.total}) — ${result.ms}ms, ${result.tps} tok/s`);

      results.push(record);
    } catch (err) {
      console.error(`  ❌ Task ${taskId}: ${err.message}`);
      if (err.cause) console.error(`     Cause: ${err.cause.code || err.cause.message || JSON.stringify(err.cause)}`);
    }
  }

  // Build results summary
  if (results.length) {
    const briefName = extractSpaceName(brief);
    let md = `# Phase 2 Results: ${model} — ${briefName}\n\n`;
    md += `Generated: ${new Date().toISOString()}\n\n`;
    md += `| Task | Score | Time | tok/s |\n|---|---|---|---|\n`;
    for (const r of results) {
      md += `| T${r.taskId} ${r.taskName} | ${r.evaluation.score}% | ${r.elapsedMs}ms | ${r.tokensPerSecond} |\n`;
    }

    md += '\n## Detail\n\n';
    for (const r of results) {
      md += `### Task ${r.taskId} — ${r.taskName}\n\n`;
      md += `Score: ${r.evaluation.score}% (${r.evaluation.passed}/${r.evaluation.total})\n\n`;
      md += '| Check | Result |\n|---|---|\n';
      for (const [k, v] of Object.entries(r.evaluation.checks)) {
        md += `| ${k} | ${v} |\n`;
      }
      md += `\n<details><summary>Output</summary>\n\n\`\`\`\n${r.response.slice(0, 3000)}\n\`\`\`\n</details>\n\n`;
    }

    const outPath = join(RESULTS_DIR, `phase2-${briefName}-matrix.md`);
    await writeFile(outPath, md);
    console.log(`\n📊 Phase 2 results written to ${outPath}`);
  }
}

main().catch(err => { console.error(err); process.exit(1); });
