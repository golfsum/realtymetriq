# RealtyMetriq — Real Estate Marketing Studio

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

The dedicated `realtymetriq` Firebase Spark project is provisioned with the web application, email/password authentication, authorized production domain, and Firestore in US multi-region production mode. The Account dialog uses the public web SDK configuration, supports account creation, sign-in, verification, password reset, and sign-out. Sessions are browser-session scoped. No admin credentials are committed. The existing studio remains an explicitly labeled device-only demo; authentication does not make local storage account-private. Firestore access is denied until secure user-scoped data rules and synchronization are implemented. Google sign-in requires a public support email; Cloud Storage, Functions, Stripe, print fulfillment and public tracking remain pending. Test authentication end-to-end on the authorized deployed domain before launch.
