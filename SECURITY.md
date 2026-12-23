# RealtyMetriq security verification and release checklist

Scope: the ND SOFT LLC RealtyMetriq web frontend and Firebase source, including authentication, studio workspaces, public property pages, QR redirects, lead inbox, visitors, orders, early access, and disabled billing. This is a defensive review, not a guarantee against all attacks.

## Remediations
- Browser security headers, no inline JavaScript or event-handler execution: explicit allowlisted studio actions, restricted script and resource origins, no framing or plug-ins, no MIME sniffing, HTTPS enforcement. Inline styling remains necessary for the current design editor.
- Untrusted design quantity escaped, imported workspace data checked, raster-only image URLs and file inputs, legacy public record links sanitized, active SVG and external image requests refused. Uploaded PDFs are download-only.
- Public QR destination validation rejects unsafe schemes, unusual authority syntax, credentials, non-default ports, numeric/private-style addresses and own redirect/API/admin routes. Public external HTTPS redirects are an intentional product feature; this is not a phishing-domain reputation service.
- CSV exports protect against spreadsheet formulas, including leading whitespace; Stripe link handling restricted to the expected HTTPS hosts. Stripe production endpoints are not exported.
- Firebase backend preparatory hardening: strict JSON/body limits, verified token checks, bounded per-instance rate limits, same-site event validation, unpublished targets excluded from events, defensive headers. Direct Firebase HTTPS functions must be deployed separately. The per-instance limiter is not a distributed WAF; public scan and visitor estimates can still be spoofed by automated clients, especially through distributed requests.
- Updated Firebase dependencies and regenerated package lock; local npm advisory scan had zero findings after upgrade. Repeat advisory scans regularly.

## Verification
Run `npm run build && npm test` (includes security-specific regressions). Run `npm --prefix functions audit --omit=dev`. Run the Firestore rules suite with an isolated demo emulator:
1. In a disposable directory, copy `firestore.rules` and `security-tests/firestore.mjs` preserving relative layout.
2. Install compatible Firebase CLI, `firebase`, and `@firebase/rules-unit-testing` in that directory. Use a Java runtime supported by the CLI.
3. Configure a local Firestore emulator in firebase.json, then `npx firebase emulators:exec --project demo-realtymetriq-security --only firestore "node --test security-tests/firestore.mjs"`. The script refuses to execute without FIRESTORE_EMULATOR_HOST.
No live destructive tests, password attempts, real payments, orders, or customer data access are part of this audit.

## Production follow-up (required before launch)
1. Restore Firebase IAM owner/deployer access, verify the active project and deployed Firestore rules. Deploy updated functions using Node 22 and confirm the effective rules and HTTP security headers. Review the prior LEAD_DEPLOYMENT.md for individual function activation and mail secrets. Never commit credentials.
2. Test verified test buyer / agent / administrator accounts on the actual deployed API. Verify cross-account access, token revocation, QR redirection, and real billing/fulfillment only in sandbox. Verify Firebase App Check or platform rate limits, quotas, and budget alerts before public paid launch. Use a WAF/bot control plan if needed; avoid blocking real QR users.
3. Use MFA on Firebase/Google, GitHub, Vercel and Stripe admin accounts, enforce least-privilege IAM and regularly review the admin allowlist. Rotate any secrets already exposed in chat/logs and use Secret Manager; enable monitoring and review dependencies and security settings periodically.
4. Supplier integration is not active. Validate signed webhooks, idempotency, server-side order totals, shipping updates, and sandbox supplier responses before live fulfillment.
