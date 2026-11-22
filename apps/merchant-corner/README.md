# Merchant’s Square

Merchant’s Square consumes Panel Base’s shared kit and owns account/workspace authorization, inventory, photos, configurable intake, GPT research, approval/publication, Shopify/Whatnot connectors and Shows. Its Supabase project is Merchant’s Corner; the application’s current name remains Merchant’s Square.

Run `npm run start:merchant` from the repository root. Default: http://127.0.0.1:4173/merchant.html. `/` and `/index.html` also open Merchant. `MERCHANT_PORT` overrides the local port; `MERCHANT_PUBLIC_ORIGIN` retains the existing HTTPS host configuration contract. Use `npm run start:all` to run both programs.

Browser code remains under `dist/merchant`; backend code under `server/merchant` and `supabase`. The entry server lives here. It serves the shared kit directly from the same source tree, not a copied fork, and exposes only its own application entry/API and the required public kit/fixture assets.

The existing user account origin at port 4173, scoped layout/intake storage, encrypted server session files, browser-key proof, provider credentials and database identities are unchanged. No data import, job replay or provider write is needed for this split.

Current User functions content is an explicit Send current input to AI action around the existing intake controller. It is supplied by Merchant, uses the current input draft and existing server checks, and does not run on mount. Panel Base contains no GPT or inventory-specific behavior. The general function builder remains deferred. Cameras, Input inventory, Queue and Item viewer are now separate panels; see ITEM-VIEWER.md. Local prepaid-token/OAuth/recovery implementation and deployment boundaries are documented in ../../docs/MERCHANT-BILLING.md.

Read [the existing workflow](../../docs/WORKFLOW-MIGRATION.md), [inventory](../../docs/INVENTORY.md), [persistent login](../../docs/PERSISTENT-LOGIN.md), [connections](../../docs/WORKSPACE-CONNECTIONS.md), and [current status](../../docs/STATUS.md). Live provider acceptance remains distinct from synthetic tests.
