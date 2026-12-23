# Lead inbox and visitor analytics release

The frontend detects backend capabilities before exposing lead capture and visitor measurement. Pricing remains in early access; no print orders or payments are enabled by this release.

## Activate the backend
1. Verify authorized access to Firebase project `realtymetriq` (Blaze). From a checked-out copy of this release, authenticate Firebase CLI interactively; do not commit credentials.
2. Install function dependencies with `npm --prefix functions ci`. Run `npm run build && npm test`.
3. Deploy the three existing HTTP functions together: `npx firebase-tools deploy --only functions:studioApi,functions:publicPages,functions:qrRedirect --project realtymetriq`. Existing Firestore rules default-deny the new internal collections.
4. Verify /api/public/capabilities returns the new flags through the production domain. Test a published listing, a verified test buyer, a separate agent account, and the authorized admin; confirm only the owner can read the lead. Verify attribution is credited once and opt-out is honored. Remove test data once finished.

## QR browser estimate routing
Existing QR redirect routing is deliberately unchanged. After verifying the updated Firebase function and its legacy route, change the Vercel /r/:path* rewrite to https://us-central1-realtymetriq.cloudfunctions.net/qrRedirect/branded/r/:path* in a separate release. Verify redirect destinations, no-cache headers, same-site day-marker cookie, repeat scan count, and opt-out on the actual branded production domain. The daily browser estimate is not an exact person count; it may be affected by cookie blocking, clearing, and device changes. Historical scans cannot be retrospectively deduplicated.

## Optional email service
Email delivery defaults off. Set up a verified sending domain with Resend, create a sending-only API key, and use `npx firebase-tools functions:secrets:set REALTY_RESEND_KEY --project realtymetriq` (interactive secret input). Set REALTY_MAIL_FROM to a verified sender in the Firebase functions project environment configuration, never commit secrets. Deploy only `functions:leadMailDispatch,functions:weeklyQrReportQueue`. After confirming configuration, set private Firestore document `realtyConfig/mail` field `enabled` to true. Opt in with a verified test agent, verify accepted delivery and retry behavior, then opt out. Email alerts deliberately omit buyer personal details; weekly reports use UTC Monday boundaries. Disable the config flag if delivery needs to be paused. Provider credentials and live delivery are not included or validated by this release.

## Supplier
4over production printing and payment remain gated pending access and validated cost and fulfillment workflows.
