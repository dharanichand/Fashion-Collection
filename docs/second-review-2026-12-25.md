# Independent second review remediation

Baseline c0a7ad3 (remote a591d689). Local candidate only: no actual orders, payment-provider credentials, external payments or live writes.

- Browser cookie identifies the authorized account. A protected cookie request must additionally carry the displayed account ID and is rejected if stale or missing; the profile read is the narrowly scoped synchronization path. Client resynchronizes on boot, tab-focus, cross-tab events and account-change response; it remounts page state and clears old attempts so addresses and carts cannot silently cross accounts. Explicit bearer clients remain independently authenticated.
- Cancelled/refund-pending/paid states drive customer result and notification text. A cancelled replay does not clear the cart. Customer DTO allows only intended fields and public status timestamps; no payment IDs, signatures, checkout fingerprint, private notes or internal stock flag.
- Essential model indexes are awaited before serving requests. Production index migration must be preflighted on backup. Product mutation uses revision CAS plus stock checks; repeated COD paid marking preserves timestamp. Google-only local password linking fails closed until fresh identity verification is provided. Admin image URLs are limited to local catalogue fixtures or approved Cloudinary HTTPS delivery.
- Signed provider callbacks persist minimal identifiers and bounded attempts before resolution. Unmatched events stay pending, early refunds are provider-verified by payment ID, amount, currency and recorded refund ID or receipt, and expired leases are recoverable. Unknown/invalid or exhausted cases are marked manual review; no retry of an ambiguous refund initiation. Tests inject a fake provider only. No real gateway certification, abandoned reservation expiry, operator reconciliation UI, financial accounting or distributed workload guarantees.
- Remaining production tasks from the first audit remain in remediation-2026-12-25.md, including actual sandbox gateway testing, regulated privacy lifecycle, email/password recovery/MFA, synthetic dataset capacity limitations, real returns/refunds, backups/alerts, and independent accessibility testing.

## Local verification of this revision

- Backend unit/API tests: 22 passed.
- Real disposable MongoDB 7.0.24 replica-set integration: 8 passed. Includes shared-cookie wrong-account/missing-account rejection, stale admin revision, safe image paths, mock capture-before-local-link and refund-before-provider-response ordering, idempotent COD paid timestamp, and Google-only password change denial.
- Vite production build passed; initial JS 294.73 kB/97.47 kB gzip.
- Public demo API smoke: 18 checks passed, 38 products, 15 images, 12 categories, no actual payment, no shared stock change.
- Real Chromium, two tabs in one context: stale account mutation rejected, displayed account synchronized, old checkout attempt cleared, independent cart state retained, and zero orders submitted in this scenario.
- Real Chromium responsive replay: desktop 1440x1000, mobile 390x844 including simulated guest checkout and cancellation, narrow 320x720; no horizontal overflow or browser exceptions.

All tests used a disposable loopback database and fake gateway only. Hosted CI, live deployment and actual Razorpay sandbox are not certified by these checks.
