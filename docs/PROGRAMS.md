# Programs sharing one kit

Inherits [PANELBASE.md](../PANELBASE.md) and [ARCHITECTURE.md](ARCHITECTURE.md). This contract adds system-specific behavior within that scope; it does not redefine universal rules or authorize new work.

Mayfaire Fire is an additional public storefront composition on this same kit. `npm run start:mayfaire` serves it independently on 4176 through `apps/mayfaire-fire/serve.mjs`. Its page/provider adapter imports no private Merchant app or backend; its public asset boundary also excludes Base root demo pages. `start:all` retains its existing Base/Merchant behavior. See [MAYFAIRE-FIRE.md](MAYFAIRE-FIRE.md) for the shop and deployment contract.

Trigger: start Panel Base or Merchant’s Square. Each program gets its own entry/server/application composition. Shared panel/control behavior comes from one implementation; Merchant’s backend and business data are owned by Merchant.

| Responsibility | Owner |
|---|---|
| Panels, docking, sizing, grouping, collections, native controls and function-area placeholder | Panel Base kit |
| Generic metadata validation and device preference adapters | Panel Base kit; host supplies scope/repository |
| Meaning of inventory items, intake fields, sending to GPT, approval/publication, store connections and Shows | Merchant’s Square |
| Auth, RLS, encrypted sessions, credentials and authoritative writes | Merchant’s Square backend/provider adapters |
| Actual functions placed in the User functions area | Consuming program |

`apps/panel-base/serve.mjs` starts Base on 4174. `apps/merchant-corner/serve.mjs` starts Merchant’s Square on its existing 4173 origin. Root `serve.mjs` is a compatibility entry for Base alone. `npm run start:all` supervises both processes and shuts down its peer on exit/failure. `BASE_PORT` and `MERCHANT_PORT` configure them independently. The historical Merchant directory name does not rename its account, project or application data.

The generic host in `server/static-host.mjs` owns MIME, no-store responses, bounded paths and explicit routing/asset adapters. Base serves only its own program/kit assets and optional local recognition. It cannot serve Merchant config, browser modules, auth endpoints or private server files. Merchant serves its own entry (including the legacy `/merchant.html` URL), API and shared kit; Base application pages/startup are not its entry. Existing server-side Auth, membership, CSP, cookie/origin checks and encrypted-session context remain unchanged.

The source tree is retained to avoid duplicating or rewriting original modules. Both programs read `dist/components/workspace.js` and the other kit files from the same location. Updating that implementation reaches both programs on refresh; backend/host-entry changes require restarting the corresponding server. Separate exported deployments would require distributing the changed kit assets; no remote auto-update service is introduced here.

`npm run package:base` now produces the [standalone Base browser distribution](DISTRIBUTION.md): a complete starter ZIP and an upload-only public website ZIP with the original kit/examples. It selects Base assets only and includes no Merchant application/service or saved state. This is an independent static installation with optional local preview, not an installation of Merchant's backend or a general hosted page editor. Publishing, source edits and manual updates remain operator actions.

The owner's public Base program runs at https://panel-base.site. [Publishing](PUBLISHING.md) is explicit from the verified local release; `publish:status` distinguishes working versus published hashes, while saving local source never updates production. Hosted browser storage belongs to that domain's origin, separate from localhost.

Browser origin is part of local storage and browser-key identity. Merchant keeps port 4173 and its existing session/intake/layout state. Base now uses its own 4174 origin. Older Base-only local preferences/notes remain on the old origin and are not silently copied with account/browser-key data. Base can be run explicitly on its former port when recovering/exporting older Base data after stopping the Merchant preview; no local records were deleted or migrated by this change.

Dependency checks follow Base/kit imports transitively and reject Merchant application/backend dependencies. HTTP checks verify separate entries, blocked cross-program assets/routes, CSP, anonymous session behavior and identical shared implementation bytes. The Chrome runner routes Base pages to `BASE_URL` (4174) and Merchant pages to `MERCHANT_URL` (4173); fixtures stay with their owning application. The optional broad Base runner no longer requires Merchant to run.

General grouping and the function placeholder are implemented. Merchant shared item context and separate Cameras/Input/Queue/Item viewer panels are now implemented; the function builder remains deferred. See PANEL-GROUPS.md and STATUS.md.

Game Developer is a configuration of the existing Base program. The explicit Base asset allowlist includes its root `game-*.js` modules; these are application-owned, not shared kit or Merchant assets. The normal standalone packager selects the same allowlist and validates its dependency closure. See [World Development implementation](WORLD-DEVELOPMENT-IMPLEMENTATION.md).
