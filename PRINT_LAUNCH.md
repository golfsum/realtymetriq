# Print supplier launch gate

Status: supplier credentials / trade approval and reseller paperwork pending. No customer checkout or production order automation should be activated until this checklist is satisfied. Do not use invented API endpoints, base prices, ship dates or tax settings.

- Obtain 4over trade account approval and official API documentation and sandbox credentials. Store credentials only in Firebase secret storage, not the repository, browser code or logs.
- Obtain official product IDs and variations for yard panels, stake signs, flyers and business cards. Confirm stock, size, sides, finishing, hardware, minimum quantity, bleed, color requirements, proofing and artwork delivery constraints.
- Validate each variation against an authoritative supplier quote including shipping, fees and availability. Set quote expiration and record the original supplier quote ID. Confirm gross margin with current costs.
- Confirm TPT and applicable sales/use-tax handling with the relevant tax authority or tax professional. Do not enable paid orders based on guessed rates.
- Test sandbox artwork upload and proof approval, order placement idempotency, invalid artwork, stock changes, address errors, shipment status, tracking links, cancellation and failure recovery. Test duplicate and out-of-order events. Never use real customer data in sandbox.
- Reconcile paid Stripe events to one internal order; never create duplicate orders on retry. Reject price and quantity tampering. Only submit when customer proof and payment are confirmed. Keep checkout disabled until verified end-to-end.
- Show accepted/pending/failed/tracking states separately. Record supplier order and shipment IDs. Provide manual recovery in the admin dashboard. Never mark delivered from a guessed date.
- Order a real, authorized physical sample before public launch; check print, QR scanability, color, packaging and delivery costs.
- Keep a fallback manual quote workflow with no charge until a supplier quote is confirmed.
