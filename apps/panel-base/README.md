# Panel Base

Panel Base is the reusable panel/workspace program and kit. It runs independently of Merchant’s Square and loads no Merchant configuration, session store, inventory API or business workflow.

Run `npm run start:base` (or `npm start`) from the repository root. Default: http://127.0.0.1:4174. `BASE_PORT` overrides that port. `npm run start:all` starts both programs.

Browser program: `dist/index.html`, `dist/app.js` and the catalog/tool pages. Shared implementation: `dist/core`, `platform`, `atoms`, `display`, `charts`, `components`, `effects`, `presets` and the public kit barrels/tokens. Host: this directory’s `serve.mjs`, using the application-neutral static host and optional local recognition route.

Groups work for arbitrary panels. Membership is independent of position; optional attachment/locking provides spatial behavior. User functions is a placeholder and host-action mounting area. The builder is not implemented. Business applications supply their actual actions.

See [program boundaries](../../docs/PROGRAMS.md), [group/function contract](../../docs/PANEL-GROUPS.md), and [verification](../../docs/VERIFICATION.md). The original 194-entry kit remains intact.
