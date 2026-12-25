# Local Model Trial — Space Planning Workflow Acceptance

Tests whether small free local models can independently execute the Space planning
workflow documented in [CONFIGURATION-DEVELOPMENT.md](../../docs/CONFIGURATION-DEVELOPMENT.md).

## What this tests

The workflow has 11 tasks. Each task takes defined input and produces inspectable output.
This harness tests each task independently before attempting a full run, so we can identify
exactly where small models break down.

```
Planning:  T1 Capture → T2 Workflows → T3 Research → T4 Compare scope
Discovery: T5 Discover existing tools
Design:    T6 Plan display → T7 Missing pieces
Build:     T8 Prepare tasks → T9 Execute → T10 Assemble
Verify:    T11 Verify workflow
```

Tasks 1–4, 6, 8 are **prompt-only** (pure reasoning — no file/shell access needed).
Tasks 5, 7, 9–11 are **tool-dependent** (need file reading and shell commands).

## Your models

| Model | Runner | Size | Notes |
|---|---|---|---|
| qwen2.5-coder:1.5b | Ollama | 986 MB | Smallest; primary acceptance target |
| gemma3:1b | Ollama | 806 MB | Smallest; 8K context limit |
| phi4-mini | Ollama | 2.5 GB | Microsoft's small model |
| qwen2.5-coder:3b | Ollama | 1.9 GB | Mid-range small |
| ministral-3:3b | Ollama | 3.0 GB | Mistral's small model |
| gemma4:12b | Ollama | 8.0 GB | Reference (too large for acceptance, useful as baseline) |

## Setup

1. **Ollama must be running:**
   ```bash
   ollama serve
   ```
   (If you see "address already in use", it's already running.)

2. **Verify models are pulled:**
   ```bash
   ollama list
   ```
   You should see all 6 models. To pull any missing one:
   ```bash
   ollama pull qwen2.5-coder:1.5b
   ```

3. **No other setup needed.** The runner uses Ollama's HTTP API directly.

## Running tests

### Phase 1: prompt-only tasks (start here)

Run all prompt-only tasks across all models:
```bash
node scripts/local-model-trial/runner.mjs
```

This runs tasks 1–4, 6, 8 (the ones that don't need tool access) across every
installed model. Takes roughly 5–15 minutes depending on your hardware.

### Single task, single model (debugging)

```bash
node scripts/local-model-trial/runner.mjs --task 1 --model qwen2.5-coder:1.5b
```

### See what would run without calling Ollama

```bash
node scripts/local-model-trial/runner.mjs --dry
```

### List all tasks

```bash
node scripts/local-model-trial/runner.mjs --list
```

### Use a custom Space brief (for the real acceptance trial)

```bash
node scripts/local-model-trial/runner.mjs --brief path/to/your-brief.md
```

The built-in pilot brief is a "Research Station" Space (dataset explorer + flowchart +
notebook + inspector). For the real acceptance trial, you'll write an unseen brief.

### Tool-dependent tasks (Phase 2)

Tasks 5, 7, 9–11 need the model to read files and run shell commands. For Phase 1,
the runner feeds them golden reference input from prior tasks so you can still test
the reasoning. For true agentic testing, use opencode or a similar tool runner
that gives the local model file/shell access.

## Reading results

After a run, check:

1. **Terminal output** — shows pass/fail per task per model with timing
2. **`results/matrix.md`** — full comparison matrix with scores and model outputs
3. **`results/task-N_model.json`** — individual run data for detailed inspection

### Scoring

Each task has 3–4 automated heuristic checks. These catch obvious structural issues:
- **pass** — heuristic matched (output has expected structure/keywords)
- **check** — heuristic didn't match (needs your review — may still be correct)
- **manual** — cannot be automated (e.g., "did it invent scope?")

A score of 75%+ means the structure is right; you still review the content.
A score below 50% means the model struggled with the task format.

**The auto-score is a filter, not a verdict.** A model that scores 100% on heuristics
but produces nonsense content fails. A model that scores 60% but produces correct
content with slightly different formatting passes. Your review is the real gate.

## Three-phase plan

| Phase | What | Runner | Tests |
|---|---|---|---|
| **1. Prompt-only** | Tasks 1–4, 6, 8 | This script (Ollama API) | Does the model produce correct structured output from task descriptions? |
| **2. Tool-dependent** | Tasks 5, 7, 9–11 | opencode + Ollama | Can the model use file reading and shell commands to discover and assemble? |
| **3. Full end-to-end** | Tasks 1–11 sequential | opencode + Ollama | Can the model complete the whole workflow cold, starting at SPINE.md? |

Phase 1 identifies which models can reason about the tasks.
Phase 2 identifies which models can use tools to execute.
Phase 3 is the actual acceptance trial.

Start with Phase 1. If no model passes Phase 1, Phase 2 and 3 won't work.

## What you need to do

1. **Run Phase 1** — `node scripts/local-model-trial/runner.mjs`
2. **Review `results/matrix.md`** — check the auto-scores and read model outputs
3. **Mark manual checks** — for each `manual` evaluation, write pass/fail in the JSON
4. **Pick your pilot brief** — for the real trial, write a small Space brief the models
   haven't seen (not "Research Station" — that's the practice brief)
5. **Decide on Phase 2 runner** — opencode, aider, or another local tool that gives
   models file/shell access via Ollama

## File structure

```
scripts/local-model-trial/
├── runner.mjs            # Main test runner
├── README.md             # This file
├── fixtures/             # Golden reference outputs per task
│   ├── task-1-golden.md
│   ├── task-2-golden.md
│   ├── task-3-golden.md
│   ├── task-4-golden.md
│   ├── task-5-golden.md
│   ├── task-6-golden.md
│   └── task-7-golden.md
└── results/              # Generated per run
    ├── matrix.md         # Comparison matrix
    └── task-N_model.json # Individual run data
```
