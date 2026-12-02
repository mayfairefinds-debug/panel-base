# Panel-Base

Panel-Base is one composable information and interaction system. Users choose what to assemble, how to group it and where it appears. A use case is a configuration of the system, not permission to invent another architecture.

## Universal contract

1. Context supplies explicit sources, identities and authorized operations. Conceptual L0 is a role, not an additional implementation layer.
2. Discover existing capabilities before building. Compose first, extend only when necessary, create only for an evidenced reusable gap. Preserve canonical IDs; no parallel registry, runtime or production entry point without architectural review.
3. Atoms and reusable rules are domain-neutral. Panels house content; flyouts are panel placements, including explicitly scoped nested ownership. Compositions and host configurations express user-selected arrangements and domain meaning.
4. Configurations are first-class data: sources, capabilities, arrangement, surface, host adapters, permissions, persistence and lifecycle. Use the existing distinct composition, feature and public installation contracts; do not invent a universal schema that replaces them.
5. Hosts own authorization, authoritative writes, durable state and synchronization. Preserve source identity, unknown versus zero, explicit Apply and validation, revision checks, accessibility, lifecycle cleanup and content identity. Rendering and passive fitting must not overwrite saved user intent. No implicit network/device access or fabricated permissions.
6. Implementation follows the existing seven-layer dependency order. Context, data flow, visual stacking and import direction are different concepts. Use native host facilities where necessary; shared contracts do not require identical implementation in incompatible runtimes.
7. Humans and AI discover and invoke the same admitted capabilities. Catalog presence, installation, authorization and observed verification are separate facts. Never self-approve a new gap or modify enforcement to pass a check.

## Configuration families

| Family | Current implementation or direction |
|---|---|
| Full workspace / standalone installation | Existing browser workspace and static package; [programs](docs/PROGRAMS.md), [distribution](docs/DISTRIBUTION.md) |
| Website augmentation / embedded panel or flyout | Existing bounded public addon manifest and shared runtime; [embed contract](docs/UNIVERSAL-EMBED.md) |
| Native commerce surface | Existing Shopify theme with native data and actions; [theme contract](docs/SHOPIFY-THEME.md) |
| Domain application | Existing Merchant and Mayfaire compositions using the kit; [program boundaries](docs/PROGRAMS.md) |
| Native desktop/mobile overlay, browser extension, headless service | Proposed configurations, not implemented support claims; [workspace direction](docs/COMPOSABLE-WORKSPACE-DIRECTION.md) |

A family is a configuration target, not a mandatory new application. The existing discovery library, Explorer and CLI share a resolver; SDK/MCP transport is deferred.

## Documentation authority

| Question | Owning source |
|---|---|
| What must always be true? | This root contract |
| How must code depend on other code? | [ARCHITECTURE](docs/ARCHITECTURE.md), [LAYERED-KIT](docs/LAYERED-KIT.md) |
| How do I make a change? | [AGENTS](AGENTS.md), [use-case process](docs/USE-CASE-DEVELOPMENT.md) |
| Where is a behavior implemented and tested? | [SYSTEMS](docs/SYSTEMS.md), then its owning detailed contract |
| What capabilities exist and how do I use them? | [canonical catalog](dist/capability-catalog.js), [discovery](docs/ATOM-CAPABILITIES.md), [KIT-API](docs/KIT-API.md) |
| What is next, and what has actually been verified? | [SPINE](docs/SPINE.md), [STATUS](docs/STATUS.md), [consolidation receipts](docs/SYSTEM-CONSOLIDATION.md) |

Subordinate documents inherit this contract and add only their own responsibilities. A use-case plan or historical receipt cannot override a current contract. Resolve material conflicts explicitly before implementation. The owner approves changes to this hierarchy and independent guardrails; a passing check is not approval. README and START-HERE are navigation, not competing architecture.

For development start at [SPINE](docs/SPINE.md), then apply this universal contract and read only the relevant owning contract, sources and tests. Preserve complete local SPINE/STATUS and private evidence during reconciliation.
