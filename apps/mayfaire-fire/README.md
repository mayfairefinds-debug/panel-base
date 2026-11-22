# MayFaire Fire

Original public shop built with the shared Panel Base kit and the existing Shopify store. It is separate from the Base program and Merchant's Square.

Run `npm run start:mayfaire` from the repository root, then open http://127.0.0.1:4176. The preview remains local. `npm run prepare:mayfaire` prepares the verified static website ZIP/Cloudflare bundle; `npm run verify:mayfaire` checks the extracted ZIP in desktop and phone browsers.

Composition: `dist/mayfaire-fire.html` and `dist/mayfaire-fire/`. Data: the public `mayfaire-fire` Shopify collection, never the entire resale catalog or private Merchant inventory. The anonymous bag is memory-only and contains distinct physical pieces, one of each. Shopify owns final stock checks, shipping/tax and payment. No checkout/card form is embedded here.

The initial collection contains the existing unpublished Panel Base software product. The owner's actual handmade products/photos still need to be added there; the current public empty state is intentional. Software delivery is a separate unfinished integration. Original homepage copy came from the owner's Downloads brand-story file. Full contract, setup, collection identity and deployment boundary: [MAYFAIRE-FIRE.md](../../docs/MAYFAIRE-FIRE.md).
