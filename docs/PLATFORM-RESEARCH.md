# Panel Base portability, React, exports and updates: research

Deferred at the user’s request on 2026-11-14. Current priority: faster product entry, responsive inventory, show setup and accurate shared inventory. Keep this design for later; it is not the active implementation plan.

Research date: 2026-11-14. This is a recommendation and source-code review, not an implemented migration, performance benchmark or deployed exporter. Official project documentation and maintainers’ own documentation are the technical sources below. Product examples establish useful patterns; they do not establish performance equivalence with this repository.

## Recommendation

Keep Base’s reusable engine independent of a UI framework. Make React a supported application-authoring option, with typed adapters and real examples. Introduce a production build/export step independently of that choice. Deliver two principal packages: a public website ZIP that can be uploaded to a suitable static host, and a complete application installation bundle for a supported backend runtime. Preserve editable project information separately from generated website output. Treat original-platform data connectivity, independent data ownership and inherited engine updates as three independent choices.

The user's ZIP plus a Base installation idea is valid. The installer is what verifies the host, installs the appropriate runtime/adapter, imports a versioned project and authorized data, and connects optional services. It does not remove the host's need to execute server code or provide durable storage.

## 1. React and portability address different layers

React applications ultimately deliver browser HTML, CSS, JavaScript and assets. Vite documents a production build suitable for static hosting. Source tools can be present in the developer environment or hosted build service without requiring the customer who uploads an already-built site to install them. [Vite production builds](https://vite.dev/guide/build), [static deployment](https://vite.dev/guide/static-deploy).

React's own documentation supports incremental adoption in existing projects. React 19 added support for custom elements, providing a practical path to using Base's existing Web Components from React. [Incremental React adoption](https://react.dev/learn/add-react-to-an-existing-project), [React 19 custom element support](https://react.dev/blog/2024/12/05/react-19).

This does not automatically turn every Base atom into a React component. Many atoms are native DOM factory functions. Those need explicit React adapters or a carefully selected implementation change. Define ownership of child DOM, object properties, custom events, refs and disposal. Avoid mounting two frameworks that both mutate the same subtree. Verify property updates, custom events, focus, slots, strict lifecycle cleanup and panel node identity with actual browser tests.

Suggested first React experiment: a separate example or pilot application that composes an existing Base panel and collection, using the same service contracts and synthetic records as the native application. Compare development clarity, keyboard behavior, update cost, download size and retained state. Adding React for familiar authoring can be a valid decision even if it does not win a speed benchmark; it must not be sold as an automatic database or rendering-speed fix. No React dependency is installed by this research.

## 2. Framework options for this project

| Option | Strength | Cost or limitation | Recommendation |
| --- | --- | --- | --- |
| Current native components plus a production build | Maximum reuse; already separates reusable kit from business services | Imperative application updates still need improvement; AI consumers need clear contracts | Preserve as the engine and performance baseline |
| React + TypeScript application layer, production build with Vite | Familiar authoring and tooling; existing custom elements can remain | Adds dependencies/build workflow and needs adapters for DOM factories | Preferred React pilot; choose app-by-app after evidence |
| Astro public-site renderer with React islands | Generates public content with selectively loaded interaction | Additional integration and export conventions; not a replacement for the authenticated workspace | Strong later option for public sites if content/SEO needs justify it |
| Full Next.js application | Integrated React server features and multiple deployment modes | Static export excludes important server-dependent features; full apps need a compatible server | Viable if requirements justify its server model, not the default universal package |
| Embed an existing visual site builder | Can accelerate page editing | Its project schema, licensing, export limits and update boundary become part of our product | Study patterns first; no builder replacement selected |

Astro documents static page components and separately hydrated interactive islands, including React integrations. Next.js documents both static exports and their limitations: server-dependent capabilities such as request-time cookies and Server Actions are unavailable in static output. This is a deployment capability distinction, not an inherent defect in React. [Astro islands](https://docs.astro.build/en/concepts/islands/), [Next.js static exports](https://nextjs.org/docs/app/guides/static-exports).

Do not introduce React, Astro, Next.js and a builder all at once. The recommended architecture permits different authors/outputs while keeping one tested engine and explicit adapters.

## 3. Patterns already used by other projects

**Webstudio:** separates its Builder from exported projects and documents both static site output and a dynamic JavaScript application. Different exports have different runtime requirements. Borrow the separation and the capability matrix; do not assume a static export contains a complete management backend. [Webstudio self-hosting](https://docs.webstudio.is/university/self-hosting).

**WordPress Playground:** Blueprint bundles package an installation declaration with referenced resources in a ZIP or directory. This is a close precedent for the proposed Base installer plus exported project. Borrow the versioned installation recipe and local resources, without introducing WordPress/PHP as our backend. [Blueprint bundles](https://developer.wordpress.org/playground/blueprints/bundles/).

**GrapesJS:** its maintainers explicitly distinguish editable project JSON from generated HTML/CSS and warn that generated markup alone loses editor information. Base needs a durable project format containing component identities, properties, bindings, actions and layout—not merely a screenshot or DOM dump. [GrapesJS project storage](https://grapesjs.com/docs/modules/Storage.html).

**Docker Compose:** supports packaging a set of application services for a capable server. It is a practical full-application deployment route, with production configuration and persistent volumes managed separately. It is not a ZIP that runs on a static-only host. [Docker production guidance](https://docs.docker.com/compose/how-tos/production/).

These examples support the user's packaging concept. They also show why “export website,” “export editable project” and “install the complete application” should be clearly named capabilities.

## 4. Proposed export and installation contract

Use one versioned project model and export pipeline, with explicit output modes:

1. **Public website ZIP:** generated public pages, selected engine modules, public assets and safe connection configuration. Uploading this artifact must not expose private workspace records. Local published content works without an original-platform account. Dynamic data uses an explicitly configured API.
2. **Application installation bundle:** Base runtime, selected application modules, editable project, runtime requirements, install/check/import commands, migrations and configuration templates. Offer a straightforward Node deployment first and an optional Docker Compose recipe. Include the actual required files or clearly declare any installation downloads and prerequisites; do not call a network-dependent recipe an offline-complete bundle.
3. **Private data backup/export:** an owner-authorized workspace snapshot and its media, kept out of public deploy directories. It may accompany installation through protected/encrypted transfer, but is not an ordinary public website asset.

A proposed installation manifest should name its format version, installed engine version, project version, required capabilities, application modules, backend adapter, data schema version, media checksums and update policy. The schema is still to be specified; arbitrary installation scripts from untrusted projects must not execute simply because they were placed in a ZIP. Extraction must reject traversal/symlink escapes, oversized archives and unauthorized overwrites.

Installer flow: inspect package → verify integrity/authenticity → check host/runtime/capabilities → obtain target configuration through a protected setup flow → connect or provision the declared backend → import authorized data/media → run health/isolation checks → enable the site. Preparation should be resumable and version-aware, with a dry run and backup before replacement.

The installer can automate setup, but it cannot add durable server execution to a host that only serves files. Cloudflare now supports many Node APIs, but its virtual filesystem is not equivalent to the durable local filesystem used by our session store. The current backend therefore still needs an appropriate storage/runtime adapter there. [Cloudflare filesystem documentation](https://developers.cloudflare.com/workers/runtime-apis/nodejs/fs/).

Do not write adapters for every possible database upfront. Define capabilities around actual operations, then implement and verify concrete providers. Supporting a new database includes transactions, schema migrations, identity mapping, photo storage, permissions and relevant failure semantics—not just replacing a connection URL.

## 5. Data ownership and private backends

Keep connected and independent data modes explicit. Connected installations call authorized platform services for one workspace; independent installations import their own workspace and operate their own backend. A snapshot is not bidirectional synchronization. Independently hosted auth needs deliberate account/issuer/session migration rules; platform-wide secrets and active sessions are not portable customer data.

For our current shared Supabase project, a whole-project database dump is not a tenant export. The customer package must include only the authorized workspace, with explicit dependent records, media and mapping rules. Public website output is an even narrower published projection. Do not weaken current RLS to make exports easy.

Supabase documents self-hosting through Docker and treats storage-object migration separately in its backup/restore process. Our existing preservation work likewise distinguishes photo records from file bytes. That distinction belongs in the export format and verifier. [Supabase self-hosting](https://supabase.com/docs/guides/self-hosting/docker), [backup, restore and storage migration](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore).

Current encrypted connector credentials are bound to platform keys and workspace/provider identity. Independent installations should reconnect providers using their own secrets; they must not inherit the original platform's encryption key. A complete management installation also needs a secure session repository, origin handling and an authorized administration surface.

## 6. Inherited updates without overwriting customers

Separate installed engine/application packages from customer project/content/theme/extensions. Version the engine API and data schema. Prefer extension interfaces to edits inside the engine. Direct forks are possible, but cannot promise automatic conflict-free merging.

Recommended default: automatic compatible updates where the owner has enabled a supported updater or build/deploy adapter. Stage the candidate, check compatibility, test, deploy atomically where supported and retain a known-good release. Breaking changes require an explicit upgrade. Keep pin/manual update options.

Two practical update paths:

- Source/build users: versioned dependencies and a tested update pipeline. Renovate demonstrates automated updates gated by required tests; that is a useful model rather than an untested pull of the latest branch. [Renovate automerge](https://docs.renovatebot.com/key-concepts/automerge/).
- Installed-bundle users: an authenticated update distribution mechanism, integrity verification and a host-authorized installer. TUF is an established reference for update metadata authenticity, freshness and downgrade resistance. Verify a mature implementation before selecting one; a checksum fetched beside an attacker-controlled artifact is not sufficient authentication. [The Update Framework](https://theupdateframework.io/docs/overview/).

A plain static upload cannot overwrite its own deployment files. It needs a hosting/deploy integration, a manual replacement, or explicitly selected managed runtime delivery. Loading an unversioned remote script on every visit is not the recommended default: it couples availability and behavior to the upstream service and complicates reproducibility.

Code rollback does not automatically undo database changes or provider side effects. Migrations must be designed/tested for the supported rollout and rollback procedure; a successful UI smoke test is not enough. Connected client/API compatibility also needs a supported version window.

## 7. Performance: what is actually known here

The sluggishness report is credible, but this research did not collect a new live browser trace or rank database versus frontend time. React and native components can both be implemented well or poorly. Changing the framework cannot remove provider/network round trips by itself.

Source inspection found concrete investigation targets:

| Observed code | Consequence to measure | Owning layer / candidate work |
| --- | --- | --- |
| `serve.mjs` sends `Cache-Control: no-store` for all static files | Reloads cannot demonstrate normal production asset-cache behavior | Add a distinct production build/serve policy for hashed public assets; retain private-response no-store policies |
| `components/item-collection.js` disposes and replaces the table/cards on render | Updating one record can recreate unrelated DOM and image resources | Keyed updates, stable mounted identity and measured rendering work |
| `merchant/queue-view.js` periodically reloads visible queue data | Repeated unchanged snapshots can trigger unnecessary redraws | Snapshot/version comparison and targeted updates; retain explicit freshness semantics |
| `merchant/catalog-source.js` awaits both private and Shopify jobs before its ready snapshot | Fast private results can wait behind the slower connector | Publish independent partial results with accurate loading/warning state and safe incomplete-page rules |
| Private thumbnails list metadata, re-read the selected photo, then download its bytes | Multiple requests precede the first visible private image; replacement can repeat them | Measure the waterfall; consider scoped deduplication/caching or a server-owned thumbnail operation without weakening authorization |
| The app mounts several panels and tool modules while some are hidden | Initial DOM/import cost may exceed what the first visible view needs | Measure, then lazy-mount/load where lifecycle and draft-preservation contracts permit |

These are observations and hypotheses, not benchmark results or authorization to weaken data access checks. The earlier real-owner investigation proved private image access and identified a queue refresh/preview bug; that does not establish the cause of every slow interaction.

Measurement sequence:

1. Record cold load, warm load, sign-in restoration, first usable inventory and first visible photo separately.
2. Trace search, sorting, view toggling, dragging panels and editing during background updates on desktop and a constrained/mobile profile.
3. Separate browser main-thread/render work, server routing/Auth/membership checks, database calls, provider calls and storage downloads. Record server timings without logging tokens, private values or raw provider bodies.
4. Reproduce with a fixed local dataset and zero provider latency, then with controlled latency. Compare current and production-built output.
5. Prototype one keyed native view and one React view against the same source contracts if authoring/runtime choice remains open. Check focus, node/resource identity, memory, accessibility and failure handling alongside speed.

Google's published responsiveness guidance targets INP of 200ms or less at the 75th percentile. Use real interactions and representative devices rather than claiming a synthetic test page proves production responsiveness. Chrome's Performance tools distinguish scripting/rendering/network work. [INP guidance](https://web.dev/articles/optimize-inp), [Chrome runtime profiling](https://developer.chrome.com/docs/devtools/performance).

## 8. Making Base useful to developers and AI

A familiar framework helps some authors, but the more durable interface is a documented, typed component/service catalog. Expand the existing kit catalog with machine-readable public properties, events, slots, lifecycle requirements, examples and capability/schema references. Add explicit React adapter examples rather than assuming every DOM factory accepts JSX semantics.

Export editable source/project information along with a reproducible lockfile/build recipe when the user requests an editable application. Keep generated deployment output separate. Give AI tools a small, relevant component/API example and verification commands so they compose the real kit instead of inventing parallel controls or bypassing the backend.

“Contains the tools to build many applications” should mean an extensible catalog and well-defined capabilities, not loading every business module on every public page or pretending every possible integration already exists. The server must enforce whatever capabilities the UI exposes.

## 9. Concrete next steps

1. Establish the performance trace and a production-build comparison. Fix confirmed hotspots independently of a framework migration.
2. Define a minimal, versioned editable-project schema and the public website/application/private-data export boundaries.
3. Build one small React/Vite integration example around existing Base components and services; preserve native entry points. No wholesale rewrite is required to test this option.
4. Implement a public website ZIP and one complete Node-backed installer recipe. Test root/subpath deployment, offline included assets, fresh installation, scope isolation, media integrity and a failed/resumed import.
5. Add a compatible release/update pipeline and test upgrades, preserved customizations, failed health checks and rollback. Add other runtime/backend adapters after the first contract is proven.

Still requiring a product decision before implementation: first public page/content type, publishing/export roles, independent identity/data cutover, first supported server target, licensing/distribution policy and release trust/rollout policy. The research does not silently settle these data and permission contracts.

## Evidence limits

No framework/dependency was installed, original implementation replaced, schema changed, data exported, hosting provisioned, update enabled or live provider write performed. No claim that one framework is universally fastest, that an installer runs on every host, or that arbitrary edits can inherit updates without conflicts is supported by this research. Runtime tests were not rerun for a documentation-only deliverable. Referenced online documentation was checked on the research date; specific versions and licenses must be verified again when selecting dependencies.
