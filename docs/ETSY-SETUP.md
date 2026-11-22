# Etsy application setup and hosting handoff

Checked against Etsy's official documentation on 2026-11-16. Etsy is a connector for Merchants Square; see [MARKETPLACE-ARCHITECTURE.md](MARKETPLACE-ARCHITECTURE.md). Routing policy exists locally, but an Etsy adapter, OAuth connection and durable multi-marketplace worker are not implemented yet. Registering an app alone does not make publication work.

## Register the application

1. Sign in with your Etsy account at [Register an app](https://www.etsy.com/developers/register).
2. Use **Merchants Square** as the application name. Suggested description: “Inventory and listing management for sellers. Sellers review and approve products before publication; connected marketplaces synchronize listing availability.” This describes intended functionality, not current production availability.
3. Etsy's current guidance starts developers building seller tools with a Personal App, with Commercial Access available later for broader use by other sellers. Follow the actual registration form and approval status; do not claim commercial access before Etsy grants it.
4. Keep the generated API keystring and shared secret in private server configuration. Do not paste them into chat, browser code, Git, ordinary preferences or public hosting variables.
5. A shop connection subsequently requires seller authorization. App credentials alone are not authorization to read or change a shop.

Sources: [Etsy registration guidance](https://help.etsy.com/hc/en-us/articles/41918478450967-How-to-Register-a-Seller-App-with-Etsy-s-API), [quick start](https://developers.etsy.com/documentation/tutorials/quickstart/), [authentication](https://developers.etsy.com/documentation/essentials/authentication/).

## Public address and callback

The owner does not have a public URL yet and reported installing/connecting the Cloudflare plugin after the current task began. Cloudflare tools were not exposed in that running session, so no account state, resource, subscription or deployment was verified or changed.

Cloudflare can supply a `workers.dev` address without buying a custom domain. A deployed address is a prerequisite for finalizing the connector's reachable callback; it does not itself implement OAuth. Do not register an invented hostname, a nonexistent callback or the local preview as the working production integration. The callback route is still to be implemented and must exactly match the URL registered with Etsy. The server must enforce PKCE, browser/actor/workspace binding, single-use expiring state, token renewal and encrypted workspace credentials using the existing connection ownership boundary.

Sources: [Cloudflare dashboard setup](https://developers.cloudflare.com/workers/get-started/dashboard/), [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/), [Etsy authentication](https://developers.etsy.com/documentation/essentials/authentication/).

## Hosting next steps

- Start a new task in this project so the newly installed plugin's tools can be available. Verify its actual account connection and capabilities before using it. [Plugin session guidance](https://learn.chatgpt.com/docs/plugins).
- Read current [STATUS.md](STATUS.md) and [MARKETPLACE-ARCHITECTURE.md](MARKETPLACE-ARCHITECTURE.md); preserve the existing database, accounts and Shopify handlers.
- Inspect the connected Cloudflare account and prepare the smallest suitable deployment adapter. The current Node host uses encrypted disk session files; Worker temporary files are request-local and nonpersistent. Do not simply publish `dist/` and claim the authenticated backend works. A compatible durable session adapter and authorization policy are required for full app hosting. [Workers filesystem limits](https://developers.cloudflare.com/workers/runtime-apis/nodejs/fs/).
- Keep central transitions/job records transactional in the existing backend; treat a Cloudflare queue as execution/delivery, with recovery for expired messages. No paid plan or resource has been selected. Review the concrete deployment and cost before activation.
- Implement Etsy OAuth/connection storage and real listing preflight. Handmade classification does not determine every Etsy field: taxonomy, accurate maker/production information, shipping/processing profiles and required attributes must be supplied and validated. [Listing tutorial](https://developers.etsy.com/documentation/tutorials/listings/).
- Implement durable per-destination publication and recovery before enabling Shopify + Etsy fan-out. Validate real shop permissions and required fields without a publication first. Test publication only under explicit merchant approval and report actual confirmation.

Suggested next-task prompt: “Continue the marketplace implementation in this project. Read docs/STATUS.md and docs/ETSY-SETUP.md, inspect the connected Cloudflare plugin, and prepare hosting and Etsy OAuth without changing existing inventory or enabling paid services.”
