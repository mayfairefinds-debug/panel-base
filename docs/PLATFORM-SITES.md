# Panel Base platform, customer sites and exports

Inherits [PANELBASE.md](../PANELBASE.md) and [PROGRAMS.md](PROGRAMS.md). Historical proposal for future platform services; current standalone and embed packaging contracts take precedence for implemented behavior.

The platform services in this proposal were deferred at the user’s request on 2026-11-14. On 2026-11-17 the owner resumed the Panel Base public presentation first: ordinary panels, visible atom demonstrations and a capability assessment. See [the current product/site brief](PRODUCT-DIRECTION.md). This does not activate or implement the export, shared identity, publishing or updater services below.

Status: architecture proposal, 2026-11-14, with the first [standalone Base browser package](DISTRIBUTION.md) implemented on 2026-11-17. The package is a local Base-only starter/static website release, not a customer workspace/data export or backend installer. The shared platform, public-site service, full application installer and update service remain unimplemented. Existing private Merchant data access is unchanged.

See [the researched options and recommendation](PLATFORM-RESEARCH.md) for framework, performance, installer, export and update comparisons.

## Intended experience

Panel Base is the general foundation. Merchant’s Square is an application built on that foundation. Both begin as hosted websites. A person can sign up through either product and use their authorized workspace over time. They can later create a public website and export a complete deployable copy to their own hosting, with either a connection to their hosted data or their own exported data. Customer installations can inherit upstream Base updates by default.

A public website and an authenticated management area can share a domain and design. Their capabilities and data access are separate: visiting the public site does not grant access to its management tools. An owner signing in receives only the workspaces and operations that the server authorizes.

## Portability requirement

User clarification, 2026-11-14: the distribution must be as universal as practical, so people can choose their own tools and copy the exported contents to their hosting. This is a product requirement; the mechanism below remains a proposal until implemented and verified.

The default portable site package is compiled/generated HTML, CSS, JavaScript and assets, already prepared for deployment. This describes the delivery artifact, not a requirement to author every application in handwritten HTML/JavaScript; a supported React or other build pipeline can generate it. A customer must not need npm, a build tool, a proprietary CLI, a platform account or a particular hosting provider merely to upload and serve a public site that uses local public content. The installed engine and public content/assets are included. It must work from a normal web origin, including a subdirectory, using portable relative asset references. Browser module loading, correct content types and HTTPS where browser capabilities require it remain ordinary hosting requirements; opening an HTML file directly from the filesystem is not a universal runtime target.

Deployment experience: export → copy the public package contents to a web directory → select/configure the optional data adapter. Provider-specific setup is isolated and documented. A connected site needs a configured API and supported authentication/origin handling; private management, live connectors and server writes require a suitable trusted backend. A static web directory alone cannot run those server responsibilities.

Core components must not require Cloudflare, Supabase, Node or any other vendor. Applications use documented data/auth/storage/hosting adapter contracts. The current Merchant implementation can retain its Supabase and Node adapters while additional adapters are developed; provider independence is not a claim that these implementations are interchangeable today. Adapters declare supported capabilities rather than pretending every host offers every feature.

Data/media exports use documented, versioned open formats with stable IDs and explicit schema/import instructions. The public deploy directory and a full private workspace backup are separate artifacts. Server files, secrets, session stores, connector tokens and private backups never belong in the public upload directory.

Optional deployment recipes, provider adapters and command-line automation can improve convenience, but copying the public files remains a supported path. Each host/browser capability is verified before it is listed as supported. Initial portability acceptance should cover an ordinary static server, a deployment under a non-root path and a second independent hosting environment.

Automatic updates also have a manual path. Every installation includes its installed engine; checking the original platform is not required for a local-content site to render. Hosts with an authorized updater can install compatible engine releases automatically by default. A plain static upload without an updater cannot replace its own deployed files: its operator downloads/copies an update, or explicitly chooses a managed runtime delivery mode with that dependency clearly stated. Update delivery must never turn a fully independent export into an undisclosed permanent platform dependency. Customer content/theme/extensions stay outside the engine update boundary.

## Proposed ownership

- **Panel Base engine:** reusable components, tokens, layouts and framework capabilities. No customer credentials or business-specific tables inside kit components.
- **Shared platform services:** identity, explicit workspace membership, site registration, publishing, authorized exports and release metadata. Product access remains distinct from workspace membership; signup through one product must not infer ownership elsewhere.
- **Applications:** Merchant’s Square supplies inventory, research, review, shows and provider integrations. Other applications can use the same foundation without importing Merchant-specific code.
- **Customer site:** pages, theme, content, extension code, publication choices, verified domains and the selected data connection. These remain separate from the engine so an upstream update does not overwrite customer work.

## Export choices

Offer both a ready-to-upload public website ZIP and a complete Base application installation bundle that installs the editable project on a supported backend runtime. A versioned manifest and setup/import workflow can automate the latter; the installer must verify host capabilities rather than promise that backend features run on static-only hosting. Keep full private data backups separate from the public deploy directory.

| Choice | Deployed site | Authoritative data | Operational dependency |
| --- | --- | --- | --- |
| Connected export | Complete customer site plus the installed Base engine | Customer's existing authorized workspace on the original platform | Live data/auth/provider operations depend on platform services |
| Independent export | Site and engine plus authorized workspace data/media and setup/import instructions for its own backend | Customer's independently provisioned backend after import | Operator manages its own data, credentials, migrations and hosting |

Both exports can subscribe to compatible engine releases. Data hosting and engine updating are separate choices. Exporting data produces a snapshot or a documented migration; it does not imply ongoing bidirectional synchronization between databases.

A deployable copy includes the code necessary for its selected mode. It must not depend on fetching an unversioned engine on every visit to render. Its last installed release remains available locally. A connected installation still needs the platform for live data operations.

## Public and private data

Public pages read a deliberately published projection of a site's content. Do not make private inventory tables or original private storage buckets public to support the website. For Merchant’s Square, purchase costs, private notes, unpublished items, provider credentials and account sessions remain private unless a separately authorized feature explicitly publishes an allowed field.

Server authorization and database RLS enforce workspace ownership. A site ID, custom domain, frontend filter or publishable API key is not authorization. Site registration and verified domains belong to the platform layer, not visual atoms. Anonymous read policies and public media publication need their own allow/deny tests before release.

An owner-authorized full data export may contain that workspace's private business data; it is a private downloadable artifact and must never be placed in the public site's assets. Platform-wide keys, session stores and other customers' data are excluded. Independent installations configure their own server secrets and reconnect providers instead of inheriting the platform's secret material.

## Inherited updates

Recommended default: installations follow a stable release channel for compatible Base engine updates, with a pinned installed version, staged rollout, verification and rollback. Breaking releases require an explicit upgrade. Owners can pin a version or disable automatic updates.

Update bundles contain upstream engine code, not replacement copies of customer pages, content or customization. Data migrations are explicit, versioned and tested against the relevant backend; they are not an accidental side effect of loading a newer frontend. A complete fork that directly edits engine internals needs a separate merge workflow and cannot promise conflict-free automatic upgrades.

A versioned release manifest identifies the engine/artifact, compatibility requirements and migrations. Distribution verifies artifact authenticity/integrity through a defined trust mechanism. Automatic installation occurs through an authorized host/build adapter, not arbitrary remote code execution or a broad hosting token embedded in browser assets. Failed releases retain or roll back to the previous working installation. The exact signing and rollout mechanism remains an implementation decision.

## Hosting and current repository limits

No hosting provider is the default architectural dependency. Cloudflare Workers Static Assets is one possible target for static files plus a Worker API adapter; other hosts can supply equivalent adapters. A static-only export can use a hosted API. The current Merchant host uses Node HTTP and an encrypted local filesystem session repository, which cannot be assumed to run unchanged in a Worker or on static hosting. A Workers deployment needs an appropriate server/session-storage adapter; this is application/platform work outside the reusable kit.

The existing kit already separates engine components, application composition and I/O adapters. Merchant identity/workspace services are currently application-specific. There is no common Panel Base signup, customer site registry, public data projection, deployable customer export or release updater yet.

## Suggested implementation order

1. Define common platform identity/workspace ownership and product access while preserving existing Merchant memberships and data.
2. Define one customer site model and an explicit public publishing contract. Start with a hosted public site backed by that workspace.
3. Define the portable public-file package, open data formats and adapter contracts. Verify a plain static deployment and subdirectory deployment, then add a complete connected export and concrete host/backend adapters.
4. Introduce versioned engine releases, a customization boundary, compatibility checks and rollback; then enable stable automatic updates.
5. Add private workspace data/media export and an independently deployable backend, with tested import and migration procedures.

Before implementing public APIs or stored site behavior, settle the first public content type, who may publish/manage/export sites, whether public pages share their own domain with management or link to the hosted dashboard, and the data-cutover semantics for independent exports. Hosting ownership, distribution licensing, release trust and update opt-out/rollback policy also need explicit contracts. These are open decisions, not inferred permissions.

References checked 2026-11-14: [Cloudflare Workers best practices / Static Assets](https://developers.cloudflare.com/workers/best-practices/workers-best-practices/), [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security), [Supabase securing data](https://supabase.com/docs/guides/database/secure-data).
