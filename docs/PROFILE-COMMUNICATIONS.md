# Profile/player shell and communication methods

Inherits [PANELBASE.md](../PANELBASE.md) and [FEATURE-CONTRACT.md](FEATURE-CONTRACT.md). Host-specific rules and dated evidence below do not impose a universal account, service or commerce requirement, or authorize provider operations.

## Scope

The user requested session-only placeholders for the base program, with the account/user treated as a possible player and a separate future social system. The account icon opens a movable Profile panel; the adjacent communication icon opens a movable Communications panel. Both launch controls are atoms inside an ordinary bar panel. Its first-run placement is at the top-right; user layout changes persist through the existing layout repository. Personal profile fields and communication methods do not persist and are not included in workspace snapshots.

This is a profile shell, not authentication. It has no sign-in/password form, logged-in badge, fabricated user identity or server permissions. Skills, levels and Player bag are explicit unconfigured extension areas, separate from commerce inventory. No XP formula, skill catalog, items, rewards or inventory state is invented here. Profile also links to the optional token/pack preview settings (MONETIZATION.md); enabling that preview does not grant tokens, benefits or progression.

`Right2Inv-Prod` was read as a working reference: its distinction between shortcuts and connections, private account data and opt-in progression is useful. Its React application, business skill catalog, award rules, database and account implementation are not imported or migrated. The base implementation is original and provider-neutral.

## Layers and contracts

- `core/personal.js`: validated profile fields, typed communication methods and safe explicit handoff links. No DOM, account, network or persistence.
- `components/profile-editor.js`: native profile form and preview; explicit Apply, Reset, revision/history, stale-draft checks and an optional host commit callback. No storage or application selectors. Host-owned player sections are composed separately.
- `components/communication-methods.js`: native add-method form and removable method list. Email, international phone, WhatsApp, chat app and generic HTTPS service links. Data stays in the widget session; explicit Add/Remove updates it. Host extensions may supply further method types through explicit normalization/link adapters without rewriting the profile or panel.
- `app.js`: mounts widgets, binds launcher state, owns the unconfigured player extension content and shared icon registrations. No profile/contact data is written to the workspace snapshot.
- Panel/workspace: existing move/dock/bar/minimize/close behavior, plus a general end-aligned bar position. No account assumptions in workspace code.

Trigger → result: clicking or keyboard-activating a launcher opens its existing panel. Profile Apply validates and updates the session preview and launcher name; Reset discards a proposal. Adding a method validates the selected kind and adds an external handoff link. Removing it changes only the session list. Closing/moving panels keeps drafts and content nodes mounted. Reload intentionally clears profile/contact values while preserving saved panel positions.

Communication links open only when explicitly activated: mailto opens the user's configured mail application, tel offers their device's dialer, WhatsApp uses its documented `https://wa.me/<international digits>` handoff, and chat/service methods use HTTPS links without embedded credentials. They are shortcuts, not authenticated connections, message delivery, inboxes, phone service or evidence of posting. No network request, microphone permission, message send or call occurs on mount/Add/Remove. New-tab links use noopener/noreferrer. No credentials belong in these fields.

WhatsApp reference: [official click-to-chat guide](https://faq.whatsapp.com/5913398998672934), checked 2026-11-12. Actual integrated messaging, OAuth/provider credentials and AI tool execution will use CONNECTORS.md's server boundary after the separate account/social system is defined. No public profile projection or sharing is enabled now.

## Reusable APIs

`createProfileEditor({value, onApply})` returns a node with `.value`, `.history`, `.update(value)` and `.dispose()`. An optional async `onApply(proposal,{revision,signal})` commits through the host; it must enforce its own server-side concurrency/authorization and return the actual profile value. The default is local session state. Inputs are bounded; supplied text remains text. `.update` is an explicit host source update; a dirty draft then requires Reset before Apply. Disposal aborts a pending callback and prevents late local updates.

`createCommunicationMethods({types, normalize, link})` accepts optional host-defined method types and explicit normalization/link adapters (defaulting to the five built-in shortcut types). Custom handoffs are restricted to HTTPS/mailto/tel without embedded credentials. It returns a node with `.value`, `.history` and `.dispose()`. It emits `communication-change` with the validated session method list. `communicationMethod` and `communicationLink` remain separate from actual provider operations. Methods use stable session IDs; no account ownership is inferred from an address or handle.

Profile/player labels do not establish an authenticated subject. Future host adapters must provide verified identity and enforce private/public projections. Future progression should use explicit, versioned, attributable events and preserve replay/history semantics; that system is deliberately not implemented in these placeholders.

## Bar alignment

`bar-align="end"` reserves a panel at the right of the first bar row. Remaining panels wrap around that reserved area. Drag/drop insertion or keyboard reordering clears the moved panel's alignment preference, so users can place it freely. Alignment is validated and persisted alongside placement/order; Layout explicitly restores authored defaults. This owner supports one end-aligned panel (the last one in bar order if several request it). At narrow widths it remains bounded to the owner.

## Verification

Pure tests validate profile fields and method types/links, address bounds, forbidden schemes/embedded credentials, and end-aligned packing. Browser scenarios cover launcher placement, keyboard opening, explicit Apply/Reset and stale drafts, Add/Remove and link targets without launching external apps, draft/node continuity through placement, session-only reload behavior, and narrow-screen layout. Registry examples exercise the real compositions without account/network activation. No real account, message delivery, call or game progression is claimed.
