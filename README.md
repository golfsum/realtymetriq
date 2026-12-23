## Native visitor measurement (staged until Firebase backend deployment)

Deploy updated Firebase functions first; verify the /branded/r route rejects an unknown QR with the expected message and that invalid website visits return 400, then release the Vercel routes. The custom-domain QR redirect and visitor POST are routed directly to Cloud Functions because classic Firebase Hosting strips non-session cookies. Older Firebase QR URLs continue counting redirects without daily visitor estimates. Website totals are separate from campaign totals and only count successful public agent/property page loads and the public homepage. Daily cookies contain only a UTC date, not a user identifier; no IPs, precise locations or fingerprints are written to analytics records. Opt-out signals suppress tracking. Estimates may overcount devices that clear or reject cookies; sums are browser/campaign-days, not distinct people. Public counters are capped per day; bots or spoofed requests can still distort estimates. No Stripe or vendor changes.

## Current deployment architecture

RealtyMetriq.com is hosted on Vercel with same-origin, non-cached rewrites for /api/studio/, /api/public/, and /r/ to the existing Firebase Hosting project. Firebase remains the trusted authentication, database, and functions backend; existing printed Firebase QR links still work, and new links use the custom domain. The dashboard uses real daily scan, device and engagement aggregates, not unique people or location estimates. Stripe and 4over are intentionally disabled until setup and testing.

# RealtyMetriq — Real Estate Marketing Studio

## Current implementation (supersedes older prototype notes below)

- The active studio no longer seeds sample QR counts or accepts local demo subscriptions/orders. Marketing previews remain explicitly illustrative. Static QR codes and template editing work locally.
- Firebase Functions implement verified-account workspace snapshot save/load (5 MiB, template designs/listings/brand only, optimistic version check). Guest work stays separate from account memory. Original uploaded print artwork remains local in IndexedDB, and is not included in account snapshots. Save to account is explicit; do not close before saving.
- QR campaigns have random public redirect IDs, destination editing, product/variant/listing/placement labels, 7/30/90-day counts, device categories, PNG and CSV export. Server checks active entitlements and writes aggregate QR/admin counts. No unique visitor or geographic location estimates are fabricated. Redirects continue after expiry, but counting pauses. The 20,000 aggregate daily cap is not a request/billing cap.
- Stripe Checkout and the customer portal are implemented for TEST MODE ONLY, with signature-verified webhooks that fetch current subscription state. Neither real charges nor production subscription access are enabled. Do not deploy this sandbox configuration to a public production environment.
- Print checkout remains intentionally unavailable pending verified 4over API access, actual pricing, delivery costs, tax, preflight and production file output. Manual shipment records are separate from purchase orders.

### Public property pages and agent contact cards

- Open Studio → My listings → Public property pages & agent card (or `/publish.html`). Verified users may create one agent profile and up to 50 property pages. Existing studio listing details can be copied into a new page for review. Publish explicitly; unpublished agent profiles hide their property pages. Public responses contain only allowlisted professional/public listing fields, not Firebase UID or account email unless explicitly entered as the public business email.
- Pages support agent contact vCard downloads with a stable agent UID, optional property note and link, professional contact buttons, up to five external HTTPS listing links, and one uploaded/compressed property image and headshot. Property details and URLs are manually entered, not scraped from Zillow or MLS. Device import controls whether a contact is added or merged.
- Buyers can save distinct property and agent IDs on their device, optionally merge or explicitly replace the private authenticated account collection. Account sync is user-initiated, not automatic. A public page is never a brokerage or MLS listing syndication service.
- Free users can publish direct static links and QR codes. Existing paid campaign URLs are backward compatible; choose a published agent card, property page, or an external URL. Paid analytics include page-view, contact-download, property-save, listing-click, call, text and email click events for first-party pages, CSV export, and admin aggregates; a direct external URL only measures scans. These are unverified request counts, not contacts saved, unique visitors, or completed calls. Engagement requests are capped per event per campaign per day but this is not an abuse or billing limit; add production abuse protections before launch.
- No production deployment was performed. Run emulator integration tests for publication/owner isolation, public response privacy, paid gating, redirects and collection sync, followed by mobile device tests of vCard import. Pro billing still depends on the previous Firebase and Stripe deployment gates. Lead inquiry forms, automatic MLS data import and multiple agent profiles per account are not included.

### QR-first deployment

- The default Firebase configuration deploys the authenticated studio API, public property API and QR redirects only. Stripe sandbox source remains in `functions/billing.js` but is not exported or routed; checkout returns an explicit unavailable response.
- An existing verified admin allowlist member can enable a 24-hour, self-only QR test from QR Analytics. Test entitlements are separate server-written documents, never a client-set paid plan; normal customers remain gated.
- Public/static QR and campaign print links use the permanent `realtymetriq.web.app` hostname until a custom domain is deliberately configured. Avoid printing temporary preview channel URLs.
- The original artwork upload remains local only. Cloud snapshots are for editable templates/listings/brand, not original print files.

### Deployment gates
1. Complete Firebase Blaze billing and authorize Firebase CLI against project realtymetriq. Install Functions dependencies using Node 22; run the Firebase Emulator Suite and test authenticated workspace isolation, redirects, QR counters/admin, shipment rules, and billing before deployment. Local static build and unit/smoke tests do not cover the live Firebase/Stripe systems.
2. For a private staging environment configure Firebase Secret Manager STRIPE_TEST_SECRET_KEY and STRIPE_TEST_WEBHOOK_SECRET and the STRIPE_TEST_PRO_PRICE_ID parameter; create a test recurring price and portal configuration in Stripe; set the signed test webhook endpoint to the staging host /api/stripe/webhook. Billing return URLs in functions/billing.js must be changed to the actual staging hostname before testing. Test all subscription lifecycle events. Never commit secrets.
3. Set up hosting and domain HTTPS, deploy functions and Firestore rules only after review, add production payment configuration with verified prices and live webhooks, test on staging, and implement production artwork storage and export. Use separate staging and production Firebase projects. Never use test entitlements to unlock production service.

The following sections document the earlier prototype and are retained for historical context.


A responsive, portable HTML/CSS/JavaScript prototype for real-estate marketing. All hosting-independent assets are in `dist/`; there are no required external services, package dependencies or API keys.

## Run locally
Requires Node.js 18+.
`npm run dev` starts a local server at http://127.0.0.1:3000. `npm run build` checks the application JavaScript. Alternatively serve the dist directory with any static web server.

## GitHub & Vercel
1. Clone this repository: https://github.com/golfsum/realtymetriq.
2. Import that repository in Vercel. Use the Other framework preset; the included vercel.json specifies the build command and dist output directory.
3. Deploy, then add realtymetriq.com in the Vercel project's Domains settings and follow its DNS directions.
4. This application uses hash routes, so opening dashboard URLs directly needs no server-side rewrite. No ChatGPT Sites-specific configuration or credentials are required in this export.

## Working prototype features
- Responsive marketing site with original art and 16 editable templates (eight sign layouts, four flyers and four business cards).
- Design editor: brand-first hanging sign layouts, optional headline, agent headshot, colors, fonts, alignment, headline sizing, optional bottom banner, uploaded logo/photo, address and listing price, contact details, static QR generation and QR PNG export.
- Upload complete front/back PDF, PNG and JPG artwork (25 MB per side) with local IndexedDB persistence, unchanged files, and print specifications. PDF originals can be opened from the proof; no automatic preflight.
- Print configuration: size, finish/material, sides, hardware where applicable, custom quantity, indicative pricing and local demo orders.
- Studio navigation: listing creation/editing, brand kit, saved designs and print orders.
- Free versus paid demo plans; individual tracked QR IDs for every design, listing/product/design filters, duplicate design variants, named placements, scan comparisons, scans per 100 planned prints, local scan simulation and CSV export.
- Draft metadata stays in localStorage and original artwork in IndexedDB in the current browser. Demo activation does not charge anyone.

## Production readiness checklist
- Replace browser localStorage with authenticated accounts, tenant-isolated database storage, and object storage for asset uploads. Integrate plan entitlements on the server.
- Add payments via Stripe Checkout and verified subscription webhooks; enforce Pro access server-side.
- Implement persistent public QR redirects, privacy-conscious server-side scan aggregation, bot filtering, estimated uniques, and reporting. Tracked demo QR codes use a unique hash route; they resolve and increment counts only in the same browser where the design was saved. Do not print these for real campaigns. They are NOT public dynamic tracking endpoints.
- Integrate a print vendor quoting/order API, high-resolution press-ready design export, bleed/safe margins, order validation, tax/shipping, delivery and fulfillment.
- Replace mock product photography and pricing with vendor-confirmed product specifications, and validate trademark/domain availability and real estate advertising requirements.
- Demo listing photos and marketing imagery are illustrative, not actual listings. Sample analytics are not actual traffic.
- Static QR export encodes a direct URL; no monitoring.

## Files
- dist/index.html – homepage and application shell
- dist/base.css and style.css – layout and visual styling
- dist/data.js – product catalog, editable templates, demo listing/campaign seeds
- dist/editor.js – editing and order workflows
- dist/upload.js – finished artwork upload and local original-file storage
- dist/app.js – dashboard navigation, local persistence, reports, CSV export
- dist/qr.js – bundled MIT-licensed QR generation, see dist/QR-LICENSE.txt
- dist/*.webp – RM monogram logo and generated visual assets
- dev-server.mjs – dependency-free local development server

Design research: Canva real estate template collection (https://www.canva.com/collection/real-estate/), VistaPrint real estate sign templates (https://www.vistaprint.com/signs-posters/real-estate-yard-signs/templates), VistaPrint real estate business card templates (https://www.vistaprint.com/business-cards/standard/templates/construction-real-estate-industry/real-estate-agents). All application templates are original designs informed by broad product conventions, not copied layouts.

## Validation
Run `npm test` for catalog, QR library, simulated analytics, studio rendering and HTTP asset smoke tests. Run `npm run build` for syntax checks. Full interactive browser testing is recommended before going live.

## Firebase foundation

The dedicated `realtymetriq` Firebase Spark project is provisioned with the web application, email/password authentication, authorized production domain, and Firestore in US multi-region production mode. The Account dialog uses the public web SDK configuration, supports account creation, sign-in, verification, password reset, and sign-out. Sessions are browser-session scoped. No admin credentials are committed. The existing studio remains an explicitly labeled device-only demo; authentication does not make local storage account-private. Firestore permits restricted operational telemetry and allowlisted read-only reporting. Design synchronization remains unimplemented. Google sign-in requires a public support email; Cloud Storage, Functions, Stripe, print fulfillment and public tracking remain pending. Test authentication end-to-end on the authorized deployed domain before launch.

## Administration and operational reporting

Open `/admin.html` (or `/admin` on supported hosting). Admin access is independent of customer demo plans. A verified Firebase Auth email must match an enabled document in `adminAllowlist/{email}`, managed exclusively in the Firebase console or a trusted Admin SDK process. Never allow browser role assignment. The designated owner's allowlist entry has been set in the Firebase console. On first use, create an account with that exact authorized email, verify it via the email link, then sign in.

The admin dashboard has Overview, Users, Orders, QR Tracking, Errors, API Usage, targeted refresh, date/search filters and CSV export. Reports query at most 250 recent documents per source and are not lifetime totals. The Users view tracks observed app accounts (first/last seen and verification state), not the complete Auth directory or email list. Refer to the Firebase Authentication console for the authoritative account directory. The client sends only pseudonymous per-account activity, recent browser error category, and sampled account/Firestore API timings and success. No stack traces, raw error contents, request URLs, secrets, or customer emails are recorded in telemetry. Error and API records overwrite per account and are subject to a minimum 15-minute write interval; they are not exhaustive logs, uptime monitoring, or accurate billing counters. The browser timestamps are server-generated, and rule validation prevents client writes to trusted report collections.

Server-only report projections (future Admin SDK functions; no sample transactions or scans):
- `adminOrders/{orderId}`: at (timestamp), product, quantity, status, revenueUsd, costUsd; use payment/fulfillment webhooks and no raw payment data.
- `adminQrDaily/{campaignProductDate}`: at (timestamp), campaign, product (incl. design variant), scans, uniqueScans (daily estimate, not cross-day deduplicated).
- `adminApiDaily/{providerOperationDate}`: at (timestamp), service, operation, requests, failures, avgLatencyMs, costUsd.
- `adminServerErrors/{serviceCodeDate}`: at (timestamp), service, code, severity, count; aggregate sanitized operational errors.

The admin rules were published successfully in Firebase Console. Its simulator denied anonymous and non-allowlisted verified customer reads of an order projection, and allowed a verified allowlisted admin read. Rules are intentionally restrictive: default deny, no client admin role writes, no access to arbitrary documents, per-UID owner checks, strict field sets, immutable first-seen timestamp, fixed event enums, bounded integer values, server timestamps, cooldown, and limited admin queries. Rules still need broader emulator-based adversarial and integration testing before public launch. A malicious authenticated client can misrepresent its own diagnostic samples or create multiple accounts; no revenue, usage billing or scan totals trust this data. Before scaling, enable App Check where appropriate, add authentication anti-abuse, retention and deletion policies, and authoritative server aggregation. Confirm privacy notice before production launch.

Firebase Hosting configuration is included (`firebase.json`, `.firebaserc`); deployment is not done by committing source alone. Run `firebase deploy --only hosting` with authenticated CLI when ready, then configure the custom domain. The free plan remains unchanged. Public QR redirects, verified orders/Stripe, printing APIs, cloud storage and server monitoring must be implemented and deployed separately; no production orders or scans are being collected yet.

## Supplier and margin planning

The administrator's Suppliers & pricing tab compares like-for-like whole-order landed costs, shipping, accessories, payment fees and a configurable contribution margin target. Public advertised sign bundles are dated 2026-12-21 and explicitly labeled estimates, never trusted as live quotes. Incomplete costs are excluded from rankings. An administrator can enter confirmed quotes; they stay in browser memory for the session, not in public source code or customer records. No supplier or order execution is enabled. SinaLite's live API signup page stated new API applications were paused as of the research date; 4over reseller verification is required. Prodigi supports a sandbox.

A local server-side, quote-only Prodigi v4 sandbox helper is available: set PRODIGI_SANDBOX_KEY privately in the environment (never GitHub, browser or chat), then run `npm run quote:sandbox -- VERIFIED_SKU QUANTITY PRINT_AREA_NAMES ATTRIBUTES_JSON`. Obtain exact SKU, print area names and valid attributes from the provider catalog. The helper targets the documented v4 sandbox quote endpoint, not order creation. No test was performed against the real service without its credentials; mocked contract tests are included. A future production API requires a server-side secret store, verified pricing and order specifications, authenticated access and rate limits, Stripe verification and idempotency before fulfillment.

### Shipment tracking (manual fulfillment)
- Customer: **Print orders → Track confirmed shipments** (or footer Track orders). Firebase email verification required; reads only shipment records assigned to that UID. Demo designs do not create a shipment.
- Admin: **Shipping & tracking** from the verified allowlisted dashboard. Search the latest 250 records by customer UID, order ID, supplier reference, carrier, or tracking number; filter by status/attention. Exact order-ID lookup also retrieves authorized older records. Admin can add a manually confirmed order's tracking record and update it; use the observed Firebase UID from Admin → Users. Closed statuses cannot reopen through the web dashboard. A duplicate order ID is rejected. One package per order; no address, private internal notes, payment details or supplier costs in these customer-readable documents. Only put customer-facing messages in the update field.
- Health indicators: overdue after estimated timestamp; exception, missing tracking, no estimate, or last update older than 72 hours requires attention. This is derived from stored operator updates, NOT a live carrier guarantee. Estimate date stored at 23:59:59 UTC. Links go to UPS, FedEx, USPS or DHL when applicable.
- New `shipmentOrders` rules must be reviewed, validated with the Firebase rules emulator/dry-run, and deployed before using the feature. No live supplier or carrier credentials, purchases, webhook sync, automatic emails, or public tracking endpoints. Existing payment/order reports remain server-only. The manual tracking record is not proof of payment.
- Rule review: unauthenticated reads/writes and cross-customer reads are denied; customer list requires UID constraint and a maximum 250 records; only verified allowlisted admins may write; fields and types are bounded and validated on create/update; immutable UID/order creation date, server update time, no extra fields, no deletes, no role updates. Existing reporting rules unchanged. This is static inspection and tests of client behavior, not an emulator security test.
