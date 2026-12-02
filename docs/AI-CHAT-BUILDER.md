# AI Chat Builder — offline conversational learning

Owner direction 2026-12-01. Work ID AIC. Branch `ai-chat-builder` starts at `93b79809592a3bcc7f19261643aa0a32b436aec5`. Inherits [PANELBASE](../PANELBASE.md), [AGENTS](../AGENTS.md), [panel-tool standard](PANEL-TOOL-DEVELOPMENT.md), [feature contract](FEATURE-CONTRACT.md), [Notes](NOTE-WIDGET.md), [distribution](DISTRIBUTION.md). This is a small Panel-Base use case, not another architecture.

## Purpose and owner decisions
A personal conversational AI to discuss projects, ideas, life and other subjects; not a task-executing agent. Learn how to communicate naturally through conversation, allow explicit teaching/correction but do not require it. Minimal preset personality; allow curiosity, uncertainty and disagreement rather than automatic agreement. Owner wants broad conversational freedom, not shell access or arbitrary OS permissions. The pretrained model retains inherent tendencies; no consciousness claim.

First delivery: installable Android APK, fully offline after initial model import, on Moto G Play 2026 (ARM64 Dimensity 6300, 4 GB RAM, 64 GB storage). No root, bootloader unlock, account, external inference or PC connection required. Use existing Panel-Base UI, command-prompt-style chat content, asset tree where suitable, editable memory/understanding, easy model and app updates. Keep branch isolated; no consolidated promotion, deployment, changes to WD admission or generic AI infrastructure.

## Required behavior
- Ordinary panel housing; compact transcript, text entry, Send/Enter, multiline, scroll, mobile keyboard, generation/error/cancel state. Chat is inert text, not a shell. Independent mount, explicit source and inference adapter, cleanup.
- Persist actual user/assistant experience separately from derived understanding and self/communication profile. Learn automatically from completed conversations; explicit corrections override conflicting inferences; distinguish facts, guesses and exploratory ideas. Provide inspect/edit/revert, evidence references and history. Preserve owner edits against stale AI changes.
- Bounded working context: minimal prompt, relevant learned context and recent turns. Full history retained separately. Reflection reads experience, proposes bounded revisions; validate before committing. Generated text is data, not privileged commands or arbitrary file paths.
- Easy phone access to history, understanding, self, reflection, model import/selection, settings and backup/restore. Reuse Notes/asset tools if compatible. Model and app updates preserve memory. No fake responses or hidden network fallback.
- Real local model inference, one model loaded at a time, sequential chat/reflection initially. Actual APK installation and airplane-mode testing required.

## Reuse and ownership
Inspected base source: dist/components/panels.js (BasePanel); dist/components/workspace.js and dist/feature-host-demo.js (PanelWorkspace/trusted feature mount); dist/atoms/inputs.js (button/input/field/file picker); dist/core/notes.js (DataChannel, versioned Notebook); dist/game-workspace.js (independent tools with injected source/disposal). These are source inspection only, not new verification. Discover actual asset tree, Notes UI/storage, transcript controls, configuration registration and packaging via SYSTEMS and canonical catalog/CLI; document canonical IDs, callers/tests and revision-bound reuse evidence. Asset compatibility is unverified; do not create a parallel asset framework due to WD gaps. Compose first, extend second, add only evidenced gaps. No new panel class, registry, design system or enforcement bypass.

Host owns authoritative local persistence, model access, inference lifecycle and permissions; Panel-Base owns housing/context/layout. Configuration supplies chat-first arrangement with existing optional tools. Logical data: append-only experience with IDs/timestamps; versioned understanding and self; reflection receipts/evidence; model metadata/settings. Suggested names experience.jsonl, understanding.md, self.md, not mandatory physical formats. Existing storage contracts determine representation. Backup excludes weights by default or distinguishes them; validate imports. No synchronization required.

## Defaults, alternatives and experiments
Assistant proposals, not fixed owner requirements: Qwen2.5-1.5B-Instruct Q4 GGUF, fallback Qwen3-0.6B or other supported small GGUF; initial 2048 context and four CPU threads, adjustable after measurement. Native llama.cpp Android integration with trusted bundled Panel-Base WebView or existing appropriate host. Import weights separately from APK. Pin dependencies/licenses and record real measured RAM/latency. Minimal prompt: converse, remember, develop understanding and communication through experience; permit curiosity, disagreement and uncertainty.

Explored ideas: self-selected name/personality, interests/questions, associations across distant conversations, periodic rereading and self-reorganization of contextual files. These are optional experiments. LoRA/continual weight training, richer retrieval/embeddings, idle reflection, home-PC remote chat, Termux-only prototype are alternatives/deferred; no vector database, second model, Agent-Guild integration, tools, web, MCP or multi-agent system required. Exact model, cadence, storage format, context/retention limits and name remain adjustable.

## Failure, lifecycle and access
Handle no model, corrupt/incompatible model, insufficient RAM/storage, cancellation, inference/import failure, process kill and app background without losing committed experience or owner edits. Preserve input on failure. No unbounded prompt growth. Explicit save/revision checks on owner edits; automatic derived updates only with validation/version history. App-private storage, scoped file picker, no broad storage permissions or exposed network server. Native bridge limited to necessary inference/storage operations, trusted bundled UI only, no arbitrary commands. Release resources on disposal/model change.

## Development sequence and acceptance
All stages planned; no implementation or APK verified yet. Complete coherent MVP rather than stopping after every subtask; continue independent slices if blocked and record exact limitations.

| ID | Slice | Exit evidence |
|---|---|---|
| AIC-01 | Reuse audit/configuration | Map SYSTEMS/catalog/owners, working panel/Notes/assets/context/controls, host packaging gap; revision-bound reuse evidence; chat-first mobile arrangement. |
| AIC-02 | Chat and experience | Independent command-prompt content, injected source/inference, persistent transcript, keyboard/send/cancel/error/instance isolation; browser tests with explicitly labelled deterministic fixture. |
| AIC-03 | Local model and Android host | Pin native dependencies; package trusted existing UI, ARM64 inference, GGUF file import, actual local model response, no required networking. |
| AIC-04 | Learning/editing | Bounded context, automatic reflection after completed turns or configurable batches; existing Notes/assets if compatible; history, validation, correction priority, stale edit protection, revision/revert tests. |
| AIC-05 | Persistence/APK | Backup/restore, app restart/process kill, model swap, update with same signing identity; reproducible signed debug APK, adb install/update instructions, artifact SHA256/source revision. |
| AIC-06 | Verification/handoff | Existing syntax/Node/browser/package checks plus focused native chat/mobile/real offline inference and learning, memory persistence and measured performance; independent review, exact receipts and blockers. |

Phone acceptance: install APK, import model, airplane mode, discuss ordinary ideas and get real replies, teach/correct a preference, reflect, inspect/edit context, restart and verify memory/history, export/restore, swap model or update APK without loss. Fixtures alone do not prove model quality. No SDK/NDK/Gradle available in prior assistant environment; if unavailable at implementation, deliver reproducible build source/instructions and explicitly mark APK unbuilt. Prefer owner's Ubuntu or configured CI. No external publication.

## Codex resume
Read central SPINE, this contract and mapped owners. Fetch ai-chat-builder; inspect actual heads and local changes, use clean worktree. Follow AIC-01 through AIC-06; finish the smallest working phone-testable app, not more planning. Run relevant existing guards without modifying them. Commit implementation and evidence on this branch only; record exact build command, APK path, tests and limitations. Update central spine AIC work row/ledger and STATUS at checkpoint. Preserve original branches and private work. Do not self-admit or merge. Existing world-tools checkpoint remains independent and unaccepted.
