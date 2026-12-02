# AIC reuse decision

Inspected base: `202cfde3b69efccc3b2b94d50cd14572c3ac0610` (owner's AIC documentation
checkpoint, based on isolated world-tools candidate). This is application composition
plus a native Android host, not a reusable kit addition. No atom/registry ID, framework,
panel class, enforcement policy or WD runtime changed.

Trigger: the owner opens the APK, imports a model and sends a message. Result: a real
offline response, durable experience and validated derived understanding, with owner
corrections and history retained. Invariants: text is data, no privileged model actions,
one inference at a time, cancellation fences late results, revision-bound saves,
bounded prompts, retained failed input, no hidden fallback or implicit device access.

| Concern | Discovery / inspected source and callers | Decision |
|---|---|---|
| Housing | `search panel --limit 3`, `workspace-panels-3`; `dist/components/{panels,panel-styles,workspace}.js`; `feature-host-demo.js`, `game-workspace.js`; panel-tools/browser tests | Compose unchanged BasePanel/PanelWorkspace. Chat-first native composition supplies six ordinary panels and navigation; panel controls retain their own dock/minimize/close behavior. |
| Controls | `dist/atoms/{ui,inputs}.js`; existing feature demo/Notes callers | Compose native button/input/field/select. Enter/Shift+Enter belongs to this text-chat use case; no atom API change. |
| Memory editor | `search notes --limit 5`, `inspect extension-note-board`, `refs extension-note-board`; `extension-note-board`, `extension-input-information`, `extension-input-settings`; `dist/core/notes.js`, `components/{note-view,note-board,note-widget}.js`; `dist/notes.js`, `tests/notes.test.mjs` | Compose Notebook originals/revisions/drafts and portable createNoteView. No new Markdown editor/version engine. Accept Notes cuts as extra owner notes; owner revisions lock automatic rewriting. Native host owns durable save; IndexedDB NotebookRepository cannot own Android model/files or atomic whole-app backup. |
| Assets | `search asset --limit 3` returned no match; Notes asset Map and `platform/notebooks.js`; WD asset coverage remains open | Do not invent an asset tree or import WD application code. Use scoped Android file picker for weights/backup, existing Notes tree for contextual notes, and actual transcript History. |
| Configuration/context | `docs/FEATURE-CONTRACT.md`, `core/data.js`, feature-host-demo/game-workspace injection; panel-tool/layer contracts | Pass explicit instance session/store/inference to the chat view. Native private local-owner scope has no accounts, shared workspace or synchronization. A chat-first host arrangement is application configuration; it does not replace main workspace configurations or retarget WD contexts. |
| Missing chat/learning | Combined chat/transcript search returned no match; existing personal communication UI owns external handoffs, not conversational inference | Add app-owned `dist/ai-chat/{session,view,host,app}.js`. No reusable catalog claim. Experience is immutable user/assistant records; derived knowledge remains Notebook data. Reflection receipts connect exact experience and resulting Notes revision IDs. |
| Native packaging/inference | `docs/DISTRIBUTION.md`, existing `scripts/package-panel-base.mjs` reference verifier; no Android project in trusted tree | Add bounded original WebView/JNI/SAF/AtomicFile host. llama.cpp is the concrete missing local inference dependency, exact MIT source pin; AGP/SDK/NDK/Gradle are build tooling. Reuse existing package reference verifier and original kit bytes. No web server inside APK. |

New entry `dist/ai-chat.html` remains an admission candidate. The protected reviewer
must continue to report it. A passing syntax/build/browser check does not admit it.
App modules are outside the reusable seven-layer directories, so no new reusable-source
path or catalog edit triggers automated reuseTargets. This receipt still supplies the
manual application/mount rationale. Focused tests: `tests/ai-chat.test.mjs`;
`scripts/ai-chat-browser-check.mjs`; native test
`android/ai-chat/tests/site/panelbase/aichat/NativeSmoke.java`.

Independent semantic review identified and led to fixes for CMake dependency path,
Android API portability, composer draft overwrite, Notes pane/cut compatibility,
native cancellation/admission races, process-scoped model serialization, stale asset
packaging and reflection revision validation. Independent review is not owner-controlled
architecture admission. Phone/device acceptance remains a separate gate.
