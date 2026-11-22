# Mayfaire sites: SEO audit and first traffic test

Audited November 18, 2026 (US Eastern). This is a live public-site audit and a private content draft. No DNS, website publication, account settings, ad spend or social posting was performed.

## What was checked

Read the three custom domains and the working Shopify storefront: homepages, robots.txt, sitemaps, HTTP-to-HTTPS behavior, missing-page responses, page titles/descriptions/canonicals/social tags, initial headings and structured data. Read the Shopify product/collection/page sitemaps and eight representative product pages. Inspected the three working homepages in isolated Chrome at 1440px desktop and 390px phone widths. Browser checks used an empty profile and performed no checkout or account actions.

This does not establish Google index coverage, rankings, Core Web Vitals, sales attribution or Merchant Center approval. Search Console, analytics and Merchant Center account reports were not available. Instagram's public profile and several official help pages could not be read because of access/rate limits; no public-profile assessment or account-specific diagnosis is claimed.

## Findings, in order of importance

| Site | Live finding | Practical next change |
| --- | --- | --- |
| mayfairefinds.store | The hostname does not resolve. HTTP and HTTPS requests fail before reaching a website. | Connect the domain to the intended existing Shopify store using Shopify's current domain instructions and the exact DNS targets it supplies; verify certificate and preferred-domain redirects. Until then, use the working myshopify.com links. |
| mayfairefire.store | Good homepage foundation: descriptive title/description, canonical, sharing metadata, Organization/WebSite/WebPage JSON-LD, readable initial story, working robots/sitemap, HTTPS and real 404s. Ten creations load on both browser widths. | Give individual creations real crawlable product URLs or clear links to their existing Shopify product pages. Its sitemap currently contains only the homepage and rendered homepage has zero /products/ links; product selection is an interactive view. This limits product-level discovery on the Fire domain. |
| panel-base.site | Live title is “Base / Workspace”; generic description; no homepage canonical, social-preview metadata or JSON-LD; sitemap.xml returns 404. It has a working readable product pitch and secure, fitting desktop/phone pages. | Use a specific product title/description, canonical and real sharing image. Add a small sitemap covering useful public landing/docs pages. Suggested title: “Panel Base — Editable Website & Dashboard Starter”. Lead with the actual downloadable kit and working examples. Verify purchase/delivery readiness before promoting purchase-focused campaigns. |
| mayfairefinds.myshopify.com | Works securely. Product sitemap lists 115 products plus homepage. All eight sampled products return 200 with canonical links, a single h1 and Product JSON-LD. | Improve the storefront's brand/category presentation and click-through copy rather than rebuilding its basic crawling infrastructure. |

### Shopify storefront details

- Homepage title combines “MayFaire Finds” and “MayFaire Fire”; its visible brand/h1 is MayFaire Fire. The homepage description is “Handmade, vintage, antique, and other cool jewelry and fidgets.” Decide which shop identity should lead, while keeping handmade Fire pieces recognizably grouped.
- Homepage navigation mainly exposes Home, Catalog and Contact. The collection sitemap lists two collections: frontpage and mayfaire-fire. Helpful product categories could include brooches/pins, earrings, rings, bracelets, necklaces and hand-knotted malas. Group by actual inventory; do not create empty keyword pages.
- The homepage has no og:image in its returned HTML. Set an intentional shop sharing image and verify the actual preview after publication.
- Sampled product descriptions often run to roughly 300 characters and end mid-word in the meta description. Some lead with detailed testing/correction language. Keep necessary uncertainty and condition information in the product page, but write concise, natural search summaries that describe the piece, size/style and material uncertainty clearly.
- Do not upgrade unverified costume jewelry to precious metals or named stones for keywords. Handmade provenance, knotting, silk, construction, dimensions and visible design are stronger factual descriptions where supported.
- Existing product URLs sometimes retain earlier material wording even when the current title is corrected. URL changes are not the first priority; preserve existing links unless a redirect-managed change is justified.

### Technical positives and limits

All three working homepages are secure contexts at desktop and phone widths with no document-width overflow. Fire and Base return real 404s for the deliberately missing URL. Shopify does too. HTTP requests reach the matching HTTPS sites. Fire's structured data is about its brand/homepage, not Product offers; sampled Shopify pages supply the Product markup. Structured data presence was checked, but this is not a Google Rich Results eligibility certificate.

The report is based on public HTTP and rendered observations, not an arbitrary SEO score. Full private HTTP/browser/sitemap evidence is under `.local/seo-audit-2026-11-18/`.

## Traffic plan: start with the people who already know you

At roughly 130 followers on @slippytricks, begin with a small test. Treat the existing account as a way to introduce your work and send interested people to the right shop. Keep your personality and existing interests; add a clear maker/shop line and a working link rather than abruptly making every post an advertisement. Public profile access was unavailable, so this recommendation is based on your account description, not inspection of its audience.

For the first two weeks, aim to learn which subject brings relevant visits and questions. Suggested initial target: 10 interested site visits and a few real conversations; this is a test target, not a forecast. Record visits, product views, inquiries, sign-ups and orders where available, alongside reach/saves/shares. Follower count alone does not establish buying interest.

1. **Fix the destination first.** Use mayfairefire.store for handmade work, and the functioning Shopify URL for Finds until its custom domain is connected. Verify the linked piece is visible and purchasable. Keep Panel Base promotion directed at people interested in building websites/tools.
2. **Check Google free product listings.** The Shopify store has a Google & YouTube publication, but that does not prove Merchant Center approval or free-listing eligibility. Inspect actual feed status, shipping/returns and any disapprovals. Eligible approved products can appear across Google without a paid campaign.
3. **Publish three useful pieces of content per week as a test.** One making/process Reel, one photo or carousel about a particular piece, one story or post explaining what you are making/finding this week. Film real knotting, silk preparation, texture, clasp/size details or how a piece sits when worn. Existing photos can support the first drafts.
4. **Reuse a few strong product images as Pinterest Pins.** Link each to its specific available product page. Start with five strong images and clear titles; evaluate referred visits before scaling. No need to post the entire catalog everywhere at once.
5. **Give people a reason to return.** The Shopify store already has an email sign-up. Test a simple new-pieces/next-show message for people who choose to subscribe. Use the actual Whatnot show link and date when promoting an auction; do not imply auction starts are ordinary shop prices.
6. **Measure the link.** If the receiving analytics supports campaign parameters, use a link such as `https://mayfairefire.store/?utm_source=instagram&utm_medium=social&utm_campaign=maker_intro`. Confirm campaign reporting before depending on it. Check weekly which posts send useful visits rather than optimizing only for views.

### Two-week content test

| When | Content | Purpose / call to action |
| --- | --- | --- |
| Day 1 | Personal introduction: “I've been making something I want to show you.” One maker/workbench image. | Explain MayFaire Fire and give the working shop link. |
| Day 3 | Reel draft included here, or a close-up of tying three knots. | Show craft. Ask which detail people noticed. |
| Day 5 | Three-photo carousel: full mala, knot close-up, scale/worn view. | Help people understand the object; point to the actual piece. |
| Day 7 | Story question: “Which would you wear?” with two different pieces. | Learn preferences; reply to real responses. |
| Day 9 | Process Reel: silk preparation or choosing beads. | Give a specific reason the work is interesting. |
| Day 11 | Finds post: a distinctive pin/ring and its visible details. | Keep found pieces separate from your handmade claims; link the actual listing. |
| Day 14 | New work or next real Whatnot show reminder. | Give a clear available action, then review visits/questions/orders from the test. |

For Panel Base, use a separate theme: a short screen recording turning a blank page into a working notes/tool/dashboard example, followed by a direct demo link. The jewelry audience may enjoy seeing that you built the shop, but do not assume it is the same audience as software buyers.

## Instagram desktop error: isolate it without guessing

Reported behavior: selected images appear in Instagram's computer-browser composer, but Next shows an error requesting refresh and does not advance. The actual failing request and file were not available, so the cause is unresolved.

Try these in order; a successful Next is enough for the test, and you can discard the draft without publishing:

1. Save one image as a fresh ordinary JPEG; use a single image first, without mixing video or a large carousel. A 1080px-wide sRGB JPEG is a useful normalization test, not a claim that other supported formats cannot work.
2. Sign into Instagram in an incognito/private window and try that same file. Check whether any extensions are explicitly allowed in that window. Success narrows the issue to the normal browser session, cookies or extensions.
3. If it still fails, try the same JPEG in the phone app. Success there points toward the desktop/browser path; failure on both leaves the file/account/network path to investigate.
4. If a clean window works, test the normal browser with ad/privacy/script extensions disabled for instagram.com. Clear only Instagram's site data if needed, then sign in again. This signs you out of that site.
5. If every file fails across devices, inspect the account's own status notices and report the technical problem with its exact error and time. Do not assume an account restriction just from this message.

### Reel draft supplied

`mayfaire-fire-reel-draft.mp4`: 15 seconds, 1080×1920, 9:16, 30 fps, H.264/yuv420p, AAC silent audio, fast-start MP4. It uses three existing public Mayfaire Fire product photos without changing the depicted jewelry. It is a simple photo-sequence draft, not filmed manufacturing footage. No music or generated product imagery was added. Local file decoding/probing succeeds; Instagram acceptance is not yet tested.

For a desktop test, choose the MP4 in Instagram's Create/Post upload flow. A video file is the appropriate starting point for this draft Reel; uploading the separate still photos is a photo/carousel workflow. If the desktop error persists with the MP4, use the same browser/device isolation steps above. In the phone app you can also build a Reel from photos using its creation tools.

Suggested caption to edit into your voice:

> Every knot, by hand. A few of the little details in my MayFaire Fire pieces—silk, beads, copper and a lot of time at the workbench. Which one catches your eye? Find the creations at mayfairefire.store.

Suggested personal-profile line, if it fits your account:

> I make hand-knotted malas & jewelry at MayFaire Fire. See what I'm making ↓

Add the real shop URL using Instagram's profile link control. No account changes or posting were performed.

## References

- [Google: crawlable ecommerce navigation and product links](https://developers.google.com/search/docs/specialty/ecommerce/help-google-understand-your-ecommerce-site-structure)
- [Google: verify a site and request indexing](https://developers.google.com/search/docs/specialty/ecommerce/how-to-launch-an-ecommerce-website)
- [Google: Shopify products and free listings](https://support.google.com/merchants/answer/13692890?hl=en)
- [Google: free listing eligibility and requirements](https://support.google.com/merchants/answer/13889434?hl=en)
- [Instagram: record a Reel](https://help.instagram.com/2720958398006062/) — official page was rate/access limited in this audit; no account-specific behavior was verified.
