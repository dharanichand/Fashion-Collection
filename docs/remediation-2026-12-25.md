# Remediation evidence – December 25, 2026

This is a source-level hardening pass rooted at `b57f1b3`. No live orders, customer information, payment-provider transactions, or external image uploads were created during the work. The portfolio remains synthetic and has the original 38 SKUs, 12 categories, and 15 photographic illustrations. The prior 100,000-row benchmark remains an indexed local read comparison, not a production-load claim.

| Audit finding | Status | Implemented and remaining |
|---|---|---|
| Fash 1 – Checkout stock atomicity | Fixed for tested replica-set workflows | Transactional reservation/order commit and append-only stock movement, fail closed without replica set. Concurrency regression passed. Crash/fault injection over infrastructure still not tested. |
| Fash 2 – Concurrent cancellation | Fixed for tested stock path; partial for gateway | Transactional status/restoration; ledger proves one reserve/one restock. Refund claim is atomic; ambiguous provider requests require reconciliation. |
| Fash 3 – Payment finalization | Partially fixed | Provider fetch requires captured status, matching order ID/amount/currency; atomic order mutation; cancelled/unreserved payment goes to refund-pending; signed refund webhook validates fields. No gateway sandbox or automatic provider reconciliation evidence. |
| Fash 4 – Duplicate/abandoned checkout | Partially fixed | Unique user-scoped checkout UUID, fingerprint, expected total and stable browser attempt; modal lock and visible pending orders. Reservation expiry and provider session reconciliation remain operator tasks. |
| Fash 5 – Admin state/revenue | Fixed for core transition logic; partial reporting | Forward transition validation, paid-online gate, COD recorded separately, cancellation restriction; reports bounded by 30 days/creation date and distinguish paid amount from order count. Full financial accounting and gateway reconciliation remain separate. |
| Fash 6 – Authentication | Partially fixed | Two-hour HttpOnly SameSite session, origin validation, password-change/logout token-version invalidation, HS256 only, CSP and no auto-link by email. Email verification, reset, secure account-linking enrollment and admin MFA need configured identity/mail workflows. |
| Fash 7 – Legacy query bounds | Partially fixed | Bounded depth and per-query deadline, explicit SKU index hint, documented live mutable-sort semantics. Regex fallback remains limited for legacy compatibility; snapshot consistency is not guaranteed. |
| Fash 8 – Admin/report scale | Partially fixed | Bounded positive limits, maximum page depth, 30-day reports, query deadlines, stable tie-break and keyset customer history. Admin list still uses bounded offset; materialized summaries and distributed scale remain unproven. |
| Fash 9 – Review integrity | Partially fixed | Delivered, paid purchase required; active product only; transactional duplicate check; bounded 500 embedded records and latest 30 response. Separate review collection, moderation and full review pagination remain future work. |
| Fash 10 – Data invariants | Fixed for new validated data | Nonempty unique SKU; validated unique design/variant label, size selector and integer stock; random 56-bit order suffix; paise arithmetic with two-decimal precision checks. Pre-existing real databases need duplicate checks/migration before creating indexes. |
| Fash 11 – Stale route / DTO | Fixed | Removed obsolete unmounted handler; customer responses use centralized redaction of internal notes/signatures/checkout metadata. Cross-account and DTO regression passed. |
| Fash 12 – Inventory / uploads | Partially fixed | Transaction-bound movement records for new reservations, restores and admin stock adjustments; compare-and-set stock, archive instead of hard delete; file count/size/type/dimension checks, provider transcoding and cleanup of assets created in failed batch. External Cloudinary flow and uncertain cleanup recovery not tested. |
| Fash 13 – Cart and wishlist | Partially fixed | Account-scoped local state, guest-to-account handover, authoritative server quote/checkout. No cross-device or server-side wishlist/cart storage. |
| Fash 14 – Accessibility/detail | Partially fixed | Native modal/focus management, control labels, quantity cap, abort stale detail requests, related data failure independent, variant links. Three responsive Chromium smoke widths passed; comprehensive WCAG/assistive-technology audit not performed. |
| Fash 15 – Catalogue realism | Fixed for portfolio scope | Existing illustrative images and SKU identities preserved; grouped sizes/labels, explicit fixture labeling, image header validation, 15 image HTTP responses verified on disposable demo. No real catalogue or sales claimed. |
| Fash 16 – Benchmark/testing | Partially fixed | All backend tests and replica-set suite in CI plus Vite build; bounded loopback mixed-reader script and browser smoke. No sustained production test, actual gateway, failure injection, restore or independent full WCAG assessment. |
| Fash 17 – Privacy/operations | Partially fixed | 72-byte bcrypt guard, transient session, isolated synthetic TTL, request IDs and coarse status/timing logs without body/query/account IDs, bounded reports, graceful shutdown and runbook. Formal data export/deletion, retention policy for a real shop, backup recovery verification and operational alerting remain undeployed. |

## Local verification

- Existing and image-header backend regressions: **21 passed**.
- MongoDB **7.0.24** disposable replica set: **4 passed**, covering competing orders, concurrent cancellation/restock, immutable quote failure, stock movement records, account isolation and cookie/CSRF/token revocation.
- Public-mode disposable smoke: **18 checks passed**, all 38 products/15 WebP images/12 categories; temporary session, cross-account isolation, PII stripping, checkout, cancellation and shared stock unchanged.
- Isolated Chromium run: **1440×1000 desktop, 390×844 mobile (guest checkout and cancellation), 320×720 narrow**, no horizontal overflow or browser exceptions.
- Mixed-read workload on a disposable **38-row** instance: 8 concurrent clients, 120 reads, 120 HTTP 200s, no errors, p50 **83.7 ms**, p95 **223.9 ms**, p99 **233.3 ms**, **80.8 requests/s**. This is a one-run local smoke with mixed queries, not a maximum-throughput result.
- Production Vite build passed. No deployment has been modified by this local verification.

## Before accepting real orders

Use a replica set; preflight unique index migrations against a backup, not customer production data during development. Configure a verified payment-provider test account and refund webhooks. Establish manual and eventually automated reconciliation for ambiguous payment creation/refund and abandoned reservations. Verify actual test-mode capture, refunds, provider callbacks and retry races; establish alerting and backup/restore, returns/refund workflow, email verification/MFA/reset and privacy request handling. Keep the portfolio mode enabled until those requirements are complete.
