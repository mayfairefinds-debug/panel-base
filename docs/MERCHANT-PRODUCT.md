# Merchant’s Square product and prepaid access

## Accepted product

Merchant’s Square is a self-service inventory application sold to other merchants. The operator also uses the same application for their own store. Customers visit the website, create an email/password account, connect their own Shopify store, photograph items, enter known facts, request AI identification/listing preparation, review/edit the result and explicitly send it to their connected store. Panel Base is the reusable interface foundation.

The accepted commercial direction is **prepaid tokens purchased as needed**, not a subscription or an assisted listing service. The operator’s one verified account retains unlimited access. A customer’s workspace owner role must never imply that operator allowance. The original plan proposed the operator’s retail checkout. On 2026-11-16, the owner chose to retain internal tokens over Shopify prepaid app billing; the implementation uses one-time app purchases. Linking a store and owning a personal token wallet remain separate relationships.

Recovered authority: `Right2Inv-Prod/docs/monetization/web-token-plan-2026-11-10.md`, available in the preserved original under `/home/finds/Downloads/old/Right2Inv-Prod` and the earlier project’s `migration/reference/right2inv`. That document explicitly supersedes `launch-plan-2026-11-10.md`. The owner reaffirmed this product on 2026-11-15. These files are reference evidence, not active imports or permission to replay migrations/payment events.

## Merchant Base Android commercial direction — 2026-12-02

The owner confirmed a $0.99 one-time-purchase APK configuration using the reusable Panel-Base Android packaging system and existing Merchant capabilities. Its first commercial differentiator is on-demand Shopify-to-Etsy cross-listing without a recurring transfer subscription. Preserve existing capture, inventory, research, review and publishing capabilities while simplifying the mobile workflow. See [MARKETPLACE-ARCHITECTURE.md](MARKETPLACE-ARCHITECTURE.md#owner-direction--merchant-base-cross-listing-2026-12-02) for the owning technical direction. APK purchase, existing prepaid AI usage and ordinary marketplace fees are distinct; no change to token rules or authorization to charge is implied. Commercial provider approval, cost feasibility and independent merchant verification are open.

## Read-only audit, 2026-11-15

| Area | Current evidence | Remaining distinction |
|---|---|---|
| Accounts and businesses | Email/password signup, persistent host sessions, explicit workspace creation, workspace members and personal-workspace binding exist | Production email/reset and independent-customer acceptance are not established by this audit |
| Merchant stores | Current database has one connected Shopify client-credentials connection and one Whatnot personal-token connection; encrypted workspace-specific connector implementation exists | General public Shopify OAuth, OAuth refresh and uninstall webhooks remain unimplemented; current credential-entry flow is not public-app installation |
| Inventory workflow | Live Merchant’s Corner has one workspace/member and 144 inventory items; capture, input, research, review, catalog and publication implementations exist | Operator use and tests do not establish every new-customer/hardware path |
| AI usage | `ai_usage_events` has token/cost accounting columns; zero active rows at audit time | Provider usage accounting is not a purchased-token wallet or permission to charge |
| Operator allowance | Original MayFaireFireInventory database retains one `right2inv_owner_allowances` row and 76 approval receipts | No active equivalent allowance table was found in Merchant’s Corner; archived evidence must not silently become an entitlement |
| Token payments | Original source contains `backend/shopify-token-billing/index.ts`, `_shared/shopify-token-payment.mjs` and `supabase/migrations/20261110224145_prepaid_token_foundation.sql` | Neither inspected live project has active token-pack/purchase tables; these local files are partial implementation, not live checkout |
| Wallet and spending | No active customer balance, purchase, debit/reservation ledger or paid-job guard found in the current app/database | Must be implemented before selling spendable AI access |
| Base pack UI | Optional disabled preview only, described in MONETIZATION.md | It neither grants access nor implements the Merchant payment flow |

Live checks inspected relation/function metadata and aggregate counts only. No credentials or customer inventory details were retrieved. No database writes, migrations, payment/provider calls, customer creation, allowance changes or deployment occurred.

The original `right2inv_confirm_token_purchase` locks and marks an order-linked purchase paid and returns a `credited` status. Inspection of its SQL shows no spendable balance/ledger mutation. That status must not be treated as proof a complete customer wallet exists.

## Implementation update, 2026-11-16

The owner clarified user-owned tokens at 50 cents each; every token includes one successful rerun, and the next token includes its own rerun. Earned tokens should connect to levels/feedback/help/community, with exact reward policies still to be chosen. Local code now implements the wallet/ledger, same-transaction job accounting, Shopify one-time approval/reconciliation, OAuth/renewal, token-cost display and PKCE password recovery. Migrations and Edge changes remain unapplied/undeployed; purchases and automatic reward grants remain disabled. Read [MERCHANT-BILLING.md](MERCHANT-BILLING.md) for the owning contracts and setup, and [TOKEN-ECONOMICS.md](TOKEN-ECONOMICS.md) for the cost evidence. The audit table above records the live state at its original inspection time.

## Original remaining-work checklist, before implementation

1. Carry the accepted payment/purchase foundation into the current owning application/service layers after reviewing its contracts; do not copy a whole application or replay historical payments.
2. Define the token unit, pack quantities/prices, personal versus workspace wallet ownership, and failed/retried-job/refund rules with the owner before implementing charges. Existing documents leave these decisions open. No subscription or automatic overage policy is authorized.
3. Implement a private server-owned wallet/ledger and atomic job reservation/settlement, including direct research endpoints, duplicate delivery, concurrency and explicit failure release rules. Preserve the verified operator allowance separately from workspace roles.
4. Wire authenticated pack checkout, verified Shopify paid events, purchase history and balance/cost display into Merchant. Payment redirects/client values cannot grant tokens. Keep manual reading/editing free of AI-token charges as the accepted plan describes.
5. Complete the chosen customer store-linking/onboarding path and HTTPS hosting/email/recovery acceptance. Verify an independent merchant’s store alongside the operator’s own store with isolation, reconnect and disconnect behavior.
6. Verify signup → store connection → purchase → AI job → review → publication → relogin, including zero balance, operator allowance, duplicate paid events, concurrent requests and failed jobs. The token unit and 50-cent target were subsequently clarified as described above; pack quantities, refund/reward policies and public deployment remain open. No real checkout is enabled by this audit.

Read WORKSPACE-CONNECTIONS.md, WORKFLOW-MIGRATION.md, INVENTORY.md and PERSISTENT-LOGIN.md for implemented operation contracts. eBay/channel recommendations are a proposed extension and do not replace this core Shopify product.
