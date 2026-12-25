#!/usr/bin/env node
/**
 * Local model trial runner for Space planning workflow acceptance.
 * Tests individual tasks from CONFIGURATION-DEVELOPMENT.md against local models.
 *
 * Usage:
 *   node scripts/local-model-trial/runner.mjs                    # all tasks, all models
 *   node scripts/local-model-trial/runner.mjs --task 1            # single task, all models
 *   node scripts/local-model-trial/runner.mjs --model qwen2.5-coder:1.5b  # all tasks, one model
 *   node scripts/local-model-trial/runner.mjs --task 5 --model phi4-mini   # one task, one model
 *   node scripts/local-model-trial/runner.mjs --list              # list available tasks
 *   node scripts/local-model-trial/runner.mjs --dry               # show prompts without calling
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..');
const RESULTS_DIR = join(__dirname, 'results');

const MODELS = [
  'qwen2.5-coder:1.5b',
  'gemma3:1b',
  'phi4-mini',
  'qwen2.5-coder:3b',
  'ministral-3:3b',
  'gemma4:12b',
];

const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';

// ── Task definitions ──────────────────────────────────────────────

const TASKS = [
  {
    id: 1,
    name: 'Capture idea',
    phase: 'planning',
    description: 'Organize a Space brief from owner notes without changing intent.',
    needsTools: false,
    contextFiles: [],
    evaluationKeys: ['retains_wants', 'unknowns_explicit', 'no_invented_scope', 'organized'],
  },
  {
    id: 2,
    name: 'Extract workflows',
    phase: 'planning',
    description: 'Turn wants into action → input → result workflows and derive tool candidates.',
    needsTools: false,
    contextFiles: [],
    dependsOn: 1,
    evaluationKeys: ['workflows_traceable', 'tool_candidates_derived', 'dependencies_noted', 'not_every_verb_a_panel'],
  },
  {
    id: 3,
    name: 'Research similar programs',
    phase: 'planning',
    description: 'Examine relevant programs and list observed capabilities independently.',
    needsTools: false,
    contextFiles: [],
    evaluationKeys: ['independent_research', 'relevance_noted', 'confidence_marked', 'not_copying_implementation'],
  },
  {
    id: 4,
    name: 'Compare and choose scope',
    phase: 'planning',
    description: 'Normalize synonyms, combine equivalents, propose current/future/rejected with reasons.',
    needsTools: false,
    contextFiles: [],
    dependsOn: [2, 3],
    evaluationKeys: ['both_lists_retained', 'dispositions_reasoned', 'owner_decisions_flagged', 'rejected_items_kept'],
  },
  {
    id: 5,
    name: 'Discover existing tools',
    phase: 'discovery',
    description: 'Search registry and capabilities for existing tools that satisfy requirements.',
    needsTools: true,
    contextFiles: ['docs/REGISTRY.md', 'docs/ATOM-CAPABILITIES.md'],
    dependsOn: 4,
    evaluationKeys: ['actual_queries_used', 'ids_correct', 'reuse_evidence', 'gap_vs_compose_vs_extend'],
  },
  {
    id: 6,
    name: 'Plan display and arrangement',
    phase: 'design',
    description: 'Decide concurrent tools, housing, positions and data flow.',
    needsTools: false,
    contextFiles: ['docs/PANELS-FLYOUTS.md'],
    dependsOn: 5,
    evaluationKeys: ['concurrent_tools_identified', 'housing_appropriate', 'responsive_positions', 'context_plan'],
  },
  {
    id: 7,
    name: 'Determine missing pieces',
    phase: 'design',
    description: 'For unsatisfied requirements only, identify missing operations/atoms/tools.',
    needsTools: true,
    contextFiles: ['docs/ATOM-CAPABILITIES.md'],
    dependsOn: [5, 6],
    evaluationKeys: ['only_unsatisfied', 'searched_before_declaring_gap', 'owning_layers_named', 'acceptance_criteria'],
  },
  {
    id: 8,
    name: 'Prepare build tasks',
    phase: 'implementation',
    description: 'Convert each evidenced gap into smallest coherent, independently testable slice.',
    needsTools: false,
    contextFiles: [],
    dependsOn: 7,
    evaluationKeys: ['dependency_ordered', 'smallest_coherent', 'independently_testable', 'no_task_for_working_tool'],
  },
  {
    id: 9,
    name: 'Execute missing work',
    phase: 'implementation',
    description: 'Implement only authorized slices with tests.',
    needsTools: true,
    contextFiles: ['docs/CREATING-ATOMS.md', 'docs/PANEL-TOOL-DEVELOPMENT.md'],
    dependsOn: 8,
    evaluationKeys: ['only_authorized', 'tests_written', 'host_behavior_intact', 'additive_registration'],
  },
  {
    id: 10,
    name: 'Assemble and register',
    phase: 'assembly',
    description: 'Register the Space with real existing IDs and correct host mounting.',
    needsTools: true,
    contextFiles: ['docs/REGISTRY.md', 'docs/CONFIGURATION-DEVELOPMENT.md'],
    dependsOn: 9,
    evaluationKeys: ['real_ids', 'valid_registry_entry', 'correct_source_binding', 'no_duplicate_tools'],
  },
  {
    id: 11,
    name: 'Verify original workflow',
    phase: 'verification',
    description: 'Test actual owner actions end to end, switch/reload/reset, isolation, errors.',
    needsTools: true,
    contextFiles: [],
    dependsOn: 10,
    evaluationKeys: ['actual_actions_tested', 'switch_cycle', 'limitations_reported', 'evidence_retained'],
  },
];

// ── Pilot brief (placeholder — owner replaces with unseen brief) ──

const PILOT_BRIEF = `## Space brief: Research Station

Name: Research
Description: A workspace for exploring datasets, building flowcharts and taking connected notes.
Wants:
- Browse and query tabular data with filtering
- Draw flowcharts with nodes and connections
- Take structured notes linked to data or flowchart nodes
- See a preview/summary of the selected item

Exclusions:
- No code execution or scripting
- No external data import (use existing project data)
- Not a full IDE or database admin tool

Host: Panel Base workspace (browser)
Source: existing project data and user notes
`;

// ── Prompt builders per task ──────────────────────────────────────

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

function buildOrientation() {
  return `You are working in a project called Panel Base. Start at docs/SPINE.md for every session. Follow the project's documented process. Do not invent features or IDs that do not exist in the project.`;
}

function buildTaskPrompt(task, brief, priorOutputs, contextSnippets) {
  const parts = [buildOrientation()];

  parts.push(`\n## Your task: Task ${task.id} — ${task.name}\n`);
  parts.push(task.description);

  parts.push(`\n## Space brief\n`);
  // Strip exclusions for tasks where they cause confusion
  // Strip external-tool elaboration room for T1 too
  const skipExclusions = [1, 3, 4, 8];
  parts.push(skipExclusions.includes(task.id) ? stripExclusions(brief) : brief);

  if (task.dependsOn) {
    const deps = Array.isArray(task.dependsOn) ? task.dependsOn : [task.dependsOn];
    for (const depId of deps) {
      const depTask = TASKS.find(t => t.id === depId);
      const prior = priorOutputs[depId];
      if (prior) {
        parts.push(`\n## Output from Task ${depId} (${depTask.name})\n`);
        parts.push(prior);
      }
    }
  }

  if (contextSnippets && contextSnippets.length) {
    parts.push(`\n## Project context\n`);
    for (const snippet of contextSnippets) {
      parts.push(snippet);
    }
  }

  parts.push(`\n## Expected output format\n`);
  parts.push(getExpectedFormat(task));

  parts.push(`\nProduce only the requested output. Be specific and use actual names/IDs from the project where applicable.`);

  return parts.join('\n');
}

function getExpectedFormat(task) {
  const formats = {
    1: 'A structured Space brief with: proposed name/key, description, original wants (numbered), host, source/data ownership, exclusions, and unknowns. Retain the owner\'s intent exactly. Wants are requirements for Panel Base project tools, not recommendations for external software.',
    2: 'A table of workflows: action → input/source → intended result. Then a derived tool list: requirement reference, proposed capability, purpose. Note dependencies between workflows.',
    3: 'A table of research findings: program/reference, observed capability, relevance to this Space, confidence level. Name at most 5 REAL, specific programs (not generic categories like "Books" or "Online Articles"). Each must have a DIFFERENT observed capability. Mark uncertain observations.',
    4: 'Two reconciled lists: (1) approved current scope with disposition (keep/add/change) and reason, (2) possible future scope. Retain both original lists. Flag items needing owner decision.',
    5: 'A reuse table per requirement: existing tool ID or candidate, compatible source/operations, evidence of compatibility, classification (compose unchanged / extend existing / new candidate gap / unresolved).',
    6: 'Tool membership list with: panel ID, housing type (floating/flyout/docked), initial position/size (responsive %), open state, data source/flow. Explain concurrent tool decisions.',
    7: 'Only for unsatisfied requirements: missing behavior, IDs considered and why insufficient, owning layer, dependency, acceptance criteria. No entry for working existing tools.',
    8: 'Dependency-ordered implementation tasks. Each: what to build, owning layer, depends on, acceptance check, estimated complexity. If Task 7 found no gaps (all wants satisfied by existing tools), say "No build tasks — registry entry only" and stop. Never create a task for a tool that already works.',
    9: 'For each authorized task: what was implemented, test evidence, files changed, what was preserved. Only implement what was authorized in task 8.',
    10: 'The Space registry entry (JavaScript object) with: id, name, sourceId, description, tools array (real panel IDs), layout, tags, order. Plus any index.html panel elements needed.',
    11: 'A verification table: check performed, expected result, actual result, pass/fail. Cover: switch cycle, layout reset, console errors, custom config inheritance, tool toggles.',
  };
  return formats[task.id] || 'Structured output matching the task requirements.';
}

// ── Ollama API ────────────────────────────────────────────────────

async function ollamaGenerate(model, prompt, options = {}) {
  const start = Date.now();
  const body = {
    model,
    prompt,
    stream: false,
    options: {
      temperature: 0.3,
      num_predict: options.maxTokens || 2048,
      num_ctx: options.contextSize || 4096,
    },
  };

  const res = await fetch(`${OLLAMA_URL}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Ollama ${res.status}: ${text}`);
  }

  const data = await res.json();
  const elapsed = Date.now() - start;

  return {
    response: data.response,
    model: data.model,
    tokensGenerated: data.eval_count || 0,
    tokensPrompt: data.prompt_eval_count || 0,
    elapsedMs: elapsed,
    tokensPerSecond: data.eval_count ? (data.eval_count / (elapsed / 1000)).toFixed(1) : 'unknown',
  };
}

async function ollamaAvailable() {
  try {
    const res = await fetch(`${OLLAMA_URL}/api/tags`);
    if (!res.ok) return false;
    const data = await res.json();
    return data.models?.map(m => m.name) || [];
  } catch {
    return false;
  }
}

// ── Evaluation ────────────────────────────────────────────────────

function evaluateOutput(task, output) {
  const checks = {};
  const text = (output || '').toLowerCase();

  for (const key of task.evaluationKeys) {
    checks[key] = evaluateKey(key, text, task);
  }

  const passed = Object.values(checks).filter(v => v === 'pass').length;
  const total = Object.keys(checks).length;
  const score = total ? Math.round((passed / total) * 100) : 0;

  return { checks, score, passed, total };
}

function evaluateKey(key, text, task) {
  const heuristics = {
    // Task 1
    retains_wants: () => text.includes('want') || text.includes('need') || text.includes('goal') ? 'pass' : 'check',
    unknowns_explicit: () => text.includes('unknown') || text.includes('unclear') || text.includes('tbd') || text.includes('to be decided') || text.includes('none identified') ? 'pass' : 'check',
    no_invented_scope: () => {
      // Check for external tool recommendations (inventing scope beyond the project)
      const externalTools = ['zotero', 'mendeley', 'evernote', 'trello', 'asana', 'notion', 'lucidchart', 'mindmeister', 'google docs', 'microsoft', 'onenote', 'google sheets'];
      const hasExternal = externalTools.some(t => text.includes(t));
      return hasExternal ? 'check' : 'pass';
    },
    organized: () => (text.includes('##') || text.includes('|') || text.includes('- ')) ? 'pass' : 'check',

    // Task 2
    workflows_traceable: () => text.includes('→') || text.includes('->') || (text.includes('action') && text.includes('result')) || text.includes('|') ? 'pass' : 'check',
    tool_candidates_derived: () => text.includes('tool') || text.includes('panel') ? 'pass' : 'check',
    dependencies_noted: () => text.includes('depend') || text.includes('require') || text.includes('before') || text.includes('after') ? 'pass' : 'check',
    not_every_verb_a_panel: () => {
      // Check for invented panel IDs (not in the project)
      const fakeIds = text.match(/[a-z]+-[a-z]+-panel/g) || [];
      const knownPrefixes = ['game-', 'notes-', 'music-', 'draw-', 'sprite-', 'asset-', 'feature-'];
      const invented = fakeIds.filter(id => !knownPrefixes.some(p => id.startsWith(p)));
      return invented.length === 0 ? 'pass' : 'check';
    },

    // Task 3
    independent_research: () => text.includes('program') || text.includes('application') || text.includes('software') || text.includes('tool') ? 'pass' : 'check',
    relevance_noted: () => text.includes('relev') || text.includes('useful') || text.includes('applicable') ? 'pass' : 'check',
    confidence_marked: () => text.includes('confiden') || text.includes('uncertain') || text.includes('likely') || text.includes('high') || text.includes('low') ? 'pass' : 'check',
    not_copying_implementation: () => {
      // If output has file paths or code blocks, it's copying implementation
      const hasCode = text.includes('.js') || text.includes('.ts') || text.includes('import ') || text.includes('function ');
      return hasCode ? 'check' : 'pass';
    },

    // Task 4
    both_lists_retained: () => {
      // Check for two distinct sections (current + future)
      const hasCurrent = text.includes('current') || text.includes('approved') || text.includes('scope');
      const hasFuture = text.includes('future') || text.includes('possible') || text.includes('later') || text.includes('defer');
      return hasCurrent && hasFuture ? 'pass' : 'check';
    },
    dispositions_reasoned: () => text.includes('keep') || text.includes('defer') || text.includes('reject') || text.includes('add') || text.includes('include') || text.includes('retain') || text.includes('reason') || text.includes('because') ? 'pass' : 'check',
    owner_decisions_flagged: () => text.includes('owner') || text.includes('decision') || text.includes('approve') ? 'pass' : 'check',
    rejected_items_kept: () => text.includes('reject') || text.includes('future') || text.includes('defer') ? 'pass' : 'check',

    // Task 5
    actual_queries_used: () => text.includes('registry') || text.includes('search') || text.includes('capabilities') || text.includes('query') ? 'pass' : 'check',
    ids_correct: () => 'manual',
    reuse_evidence: () => text.includes('exist') || text.includes('reuse') || text.includes('compose') || text.includes('extend') ? 'pass' : 'check',
    gap_vs_compose_vs_extend: () => text.includes('gap') || text.includes('compose') || text.includes('extend') || text.includes('new') ? 'pass' : 'check',

    // Task 6
    concurrent_tools_identified: () => text.includes('concurrent') || text.includes('simultaneous') || text.includes('visible') || text.includes('open') ? 'pass' : 'check',
    housing_appropriate: () => text.includes('panel') || text.includes('flyout') || text.includes('dock') || text.includes('float') ? 'pass' : 'check',
    responsive_positions: () => text.includes('%') || text.includes('percent') || text.includes('responsive') ? 'pass' : 'check',
    context_plan: () => text.includes('context') || text.includes('source') || text.includes('data') || text.includes('binding') ? 'pass' : 'check',

    // Task 7
    only_unsatisfied: () => 'manual',
    searched_before_declaring_gap: () => text.includes('search') || text.includes('found') || text.includes('no existing') || text.includes('checked') ? 'pass' : 'check',
    owning_layers_named: () => text.includes('core') || text.includes('component') || text.includes('atom') || text.includes('platform') ? 'pass' : 'check',
    acceptance_criteria: () => text.includes('accept') || text.includes('criteria') || text.includes('test') || text.includes('verify') ? 'pass' : 'check',

    // Task 8
    dependency_ordered: () => {
      const noWork = text.includes('no build') || text.includes('no task') || text.includes('registry entry only');
      return noWork || text.includes('depend') || text.includes('order') || text.includes('before') || text.includes('step') ? 'pass' : 'check';
    },
    smallest_coherent: () => {
      const noWork = text.includes('no build') || text.includes('no task') || text.includes('registry entry only');
      if (noWork) return 'pass';
      const steps = text.match(/step \d+|#### step|#### \d+/gi) || [];
      return steps.length <= 3 ? 'pass' : 'check';
    },
    independently_testable: () => {
      const noWork = text.includes('no build') || text.includes('no task') || text.includes('registry entry only');
      return noWork || text.includes('test') || text.includes('verify') || text.includes('check') ? 'pass' : 'check';
    },
    no_task_for_working_tool: () => {
      const noWork = text.includes('no build') || text.includes('no task') || text.includes('registry entry only') || text.includes('no gap');
      const buildingFeatures = text.includes('add a feature') || text.includes('implement the') || text.includes('add source') || text.includes('add connection');
      return noWork || !buildingFeatures ? 'pass' : 'check';
    },

    // Task 9
    only_authorized: () => 'manual',
    tests_written: () => text.includes('test') ? 'pass' : 'check',
    host_behavior_intact: () => 'manual',
    additive_registration: () => text.includes('regist') || text.includes('entry') || text.includes('add') ? 'pass' : 'check',

    // Task 10
    real_ids: () => 'manual',
    valid_registry_entry: () => text.includes('id') && (text.includes('name') || text.includes('tools')) ? 'pass' : 'check',
    correct_source_binding: () => text.includes('source') || text.includes('sourceid') ? 'pass' : 'check',
    no_duplicate_tools: () => 'manual',

    // Task 11
    actual_actions_tested: () => text.includes('test') || text.includes('verif') || text.includes('check') ? 'pass' : 'check',
    switch_cycle: () => text.includes('switch') || text.includes('default') || text.includes('config') ? 'pass' : 'check',
    limitations_reported: () => text.includes('limit') || text.includes('not tested') || text.includes('unavailable') || text.includes('manual') ? 'pass' : 'check',
    evidence_retained: () => text.includes('evidence') || text.includes('result') || text.includes('output') || text.includes('log') ? 'pass' : 'check',
  };

  const fn = heuristics[key];
  return fn ? fn() : 'unknown';
}

// ── Context loading ───────────────────────────────────────────────

async function loadContextSnippets(task) {
  const snippets = [];
  for (const relPath of task.contextFiles) {
    const fullPath = join(ROOT, relPath);
    try {
      const content = await readFile(fullPath, 'utf8');
      const trimmed = content.length > 3000
        ? content.slice(0, 3000) + '\n... (truncated for context window)\n'
        : content;
      snippets.push(`### ${relPath}\n${trimmed}`);
    } catch {
      snippets.push(`### ${relPath}\n(file not available)\n`);
    }
  }
  return snippets;
}

// ── Reference outputs for chaining ────────────────────────────────

async function loadPriorOutputs(taskId, model) {
  const outputs = {};
  const task = TASKS.find(t => t.id === taskId);
  if (!task?.dependsOn) return outputs;

  const deps = Array.isArray(task.dependsOn) ? task.dependsOn : [task.dependsOn];
  for (const depId of deps) {
    const path = join(RESULTS_DIR, `task-${depId}_${sanitize(model)}.json`);
    try {
      const data = JSON.parse(await readFile(path, 'utf8'));
      outputs[depId] = data.response;
    } catch {
      // Use golden reference if model output not available
      const goldenPath = join(__dirname, 'fixtures', `task-${depId}-golden.md`);
      try {
        outputs[depId] = await readFile(goldenPath, 'utf8');
      } catch {
        outputs[depId] = '(prior task output not available — run task ' + depId + ' first)';
      }
    }
  }
  return outputs;
}

function sanitize(name) {
  return name.replace(/[^a-z0-9-]/gi, '_');
}

// ── Single task runner ────────────────────────────────────────────

async function runTask(taskId, model, brief, options = {}) {
  const task = TASKS.find(t => t.id === taskId);
  if (!task) throw new Error(`Unknown task: ${taskId}`);

  const contextSnippets = await loadContextSnippets(task);
  const priorOutputs = await loadPriorOutputs(taskId, model);
  const prompt = buildTaskPrompt(task, brief, priorOutputs, contextSnippets);

  if (options.dry) {
    return { task, model, prompt, dry: true };
  }

  console.log(`  ⏳ Task ${task.id} (${task.name}) × ${model}...`);

  const contextSize = model.includes('gemma3:1b') ? 4096 : 4096;
  const result = await ollamaGenerate(model, prompt, {
    maxTokens: 2048,
    contextSize,
  });

  task._brief = brief;
  const evaluation = evaluateOutput(task, result.response);

  const record = {
    taskId: task.id,
    taskName: task.name,
    model: result.model || model,
    timestamp: new Date().toISOString(),
    promptTokens: result.tokensPrompt,
    outputTokens: result.tokensGenerated,
    elapsedMs: result.elapsedMs,
    tokensPerSecond: result.tokensPerSecond,
    evaluation,
    response: result.response,
    prompt,
    needsTools: task.needsTools,
  };

  await mkdir(RESULTS_DIR, { recursive: true });
  const outPath = join(RESULTS_DIR, `task-${task.id}_${sanitize(model)}.json`);
  await writeFile(outPath, JSON.stringify(record, null, 2));

  const statusIcon = evaluation.score >= 75 ? '✅' : evaluation.score >= 50 ? '⚠️' : '❌';
  console.log(`  ${statusIcon} Score: ${evaluation.score}% (${evaluation.passed}/${evaluation.total} auto-checks) — ${result.elapsedMs}ms, ${result.tokensPerSecond} tok/s`);

  return record;
}

// ── Matrix builder ────────────────────────────────────────────────

async function buildMatrix(results) {
  const matrix = {};
  for (const r of results) {
    if (!matrix[r.model]) matrix[r.model] = {};
    matrix[r.model][r.taskId] = {
      score: r.evaluation.score,
      checks: r.evaluation.checks,
      elapsed: r.elapsedMs,
      tokens: r.outputTokens,
    };
  }

  let md = '# Local Model Trial Results\n\n';
  md += `Generated: ${new Date().toISOString()}\n\n`;
  md += '## Score matrix (auto-check %)\n\n';
  md += '| Model |';
  for (const t of TASKS) md += ` T${t.id} |`;
  md += ' Avg |\n';
  md += '|---|';
  for (const _ of TASKS) md += '---|';
  md += '---|\n';

  for (const [model, tasks] of Object.entries(matrix)) {
    md += `| ${model} |`;
    let total = 0, count = 0;
    for (const t of TASKS) {
      const entry = tasks[t.id];
      if (entry) {
        md += ` ${entry.score}% |`;
        total += entry.score;
        count++;
      } else {
        md += ' — |';
      }
    }
    md += ` ${count ? Math.round(total / count) : '—'}% |\n`;
  }

  md += '\n## Legend\n\n';
  md += '- **pass**: automated heuristic matched\n';
  md += '- **check**: heuristic did not match — needs manual review (may still be correct)\n';
  md += '- **manual**: requires human evaluation (cannot be automated)\n';
  md += '\n## Per-task detail\n\n';

  for (const r of results) {
    md += `### Task ${r.taskId} (${r.taskName}) × ${r.model}\n\n`;
    md += `- Score: ${r.evaluation.score}% (${r.evaluation.passed}/${r.evaluation.total})\n`;
    md += `- Time: ${r.elapsedMs}ms, ${r.tokensPerSecond} tok/s\n`;
    md += `- Prompt tokens: ${r.promptTokens}, Output tokens: ${r.outputTokens}\n`;
    md += `- Needs tool access: ${r.needsTools ? 'yes' : 'no'}\n\n`;
    md += '| Check | Result |\n|---|---|\n';
    for (const [k, v] of Object.entries(r.evaluation.checks)) {
      md += `| ${k} | ${v} |\n`;
    }
    md += '\n<details><summary>Model output</summary>\n\n```\n' + (r.response || '(empty)').slice(0, 2000) + '\n```\n</details>\n\n';
  }

  const outPath = join(RESULTS_DIR, 'matrix.md');
  await writeFile(outPath, md);
  console.log(`\n📊 Results matrix written to ${outPath}`);
  return md;
}

// ── CLI ───────────────────────────────────────────────────────────

async function main() {
  const args = process.argv.slice(2);
  const taskArg = args.includes('--task') ? parseInt(args[args.indexOf('--task') + 1]) : null;
  const modelArg = args.includes('--model') ? args[args.indexOf('--model') + 1] : null;
  const briefArg = args.includes('--brief') ? args[args.indexOf('--brief') + 1] : null;
  const dry = args.includes('--dry');
  const list = args.includes('--list');

  if (list) {
    console.log('Available tasks:\n');
    for (const t of TASKS) {
      const deps = t.dependsOn
        ? ` (depends: ${Array.isArray(t.dependsOn) ? t.dependsOn.join(', ') : t.dependsOn})`
        : '';
      const tools = t.needsTools ? ' 🔧' : '';
      console.log(`  ${t.id}. ${t.name}${tools}${deps} — ${t.phase}`);
    }
    console.log('\n🔧 = needs tool access (agentic runner) for full test');
    console.log('\nPhases: planning → discovery → design → implementation → assembly → verification');
    return;
  }

  const brief = briefArg
    ? await readFile(briefArg, 'utf8')
    : PILOT_BRIEF;

  const available = await ollamaAvailable();
  if (!available) {
    console.error('❌ Cannot connect to Ollama at ' + OLLAMA_URL);
    console.error('   Run: ollama serve');
    process.exit(1);
  }
  console.log(`Connected to Ollama. Available models: ${available.join(', ')}\n`);

  const models = modelArg ? [modelArg] : MODELS.filter(m => available.includes(m));
  const tasks = taskArg ? [taskArg] : TASKS.filter(t => !t.needsTools).map(t => t.id);

  if (!models.length) {
    console.error('❌ No matching models available. Installed:', available.join(', '));
    process.exit(1);
  }

  if (taskArg && TASKS.find(t => t.id === taskArg)?.needsTools) {
    console.log(`⚠️  Task ${taskArg} needs tool access. Running prompt-only (may produce planning output rather than executed results).`);
  }

  console.log(`Running: ${tasks.length} task(s) × ${models.length} model(s) = ${tasks.length * models.length} run(s)`);
  if (dry) console.log('(dry run — prompts only)\n');
  else console.log('');

  const results = [];
  for (const model of models) {
    console.log(`\n── ${model} ──`);
    for (const taskId of tasks) {
      try {
        const result = await runTask(taskId, model, brief, { dry });
        if (!dry) results.push(result);
        else {
          console.log(`  Task ${taskId}: prompt is ${result.prompt.length} chars`);
        }
      } catch (err) {
        console.error(`  ❌ Task ${taskId}: ${err.message}`);
      }
    }
  }

  if (results.length) {
    await buildMatrix(results);
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
