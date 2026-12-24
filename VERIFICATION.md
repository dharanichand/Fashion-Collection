# Fashion Collections Atelier: verification notes

## What changed

- **Storefront:** custom editorial homepage, responsive catalogue, original generated demo photography, locally hosted fonts, accessible product links and shopping controls, keyboard-accessible search, visible focus, reduced-motion support, and meaningful loading, empty, and retry states.
- **Delivery:** a narrow mobile hero image and route-level code splitting reduce initial transfers. The final production build reports roughly 91 kB of gzip-compressed initial JavaScript, excluding route chunks loaded later.
- **Catalogue:** indexed browsing, stable cursor pairs, bounded continuation windows, one-item lookahead, lightweight listing fields, and no collection count on the cursor path. Search uses indexed text and exact SKU lookup. The numbered API remains available for existing callers.
- **Regression checks:** an included GitHub Actions workflow builds the storefront and runs catalogue/API checks when the repository is pushed. It has not been run in a hosted GitHub repository.

## Functional verification

- Production Vite build completed.
- Eight catalogue regression checks and seven selected API/pricing checks passed.
- MongoDB 7.0.24 correctly walked every result for all four supported sorts, including ties and missing ratings, against a separate 240-record synthetic fixture.
- Real local API smoke checks covered browse, cursor continuation, SKU lookup, account creation, Cash on Delivery checkout, inventory decrement, shopper history, and admin order lookup.
- Chromium layout testing used desktop 1440 × 1000 and mobile 390 × 844. The captured screenshots are from the real built app with a disposable MongoDB fixture and locally hosted imagery.

## Repeat the checks

Run the commands in the [README](README.md). The API test can only target loopback and the demo uses its own temporary database and fictional users. The optional browser script uses Python Playwright: install Playwright and its Chromium browser, start the demo, then run `python3 scripts/portfolio-browser-smoke.py`. Set `FASHION_CHROMIUM_PATH` only if you supply a Chromium binary. The script does not require a Razorpay account and blocks non-local browser requests.

## Scope

This is a portfolio release, not a production load certification. Test your production workload and own data distribution separately. Results vary for broad text search, selective filters, cold caches, concurrent traffic and database provisioning. Live payments, external identity providers, production deployment, and multi-region traffic were not tested. Cursor pages are not a database snapshot; catalogue edits can change the items a later page contains.

## Large-catalogue benchmark

The included benchmark reproduces a deep-page comparison with 100,000 synthetic records. The revised query path passed real database correctness checks. A final 100,000-row timing/result was not available at packaging, so no throughput or latency claim is made for this build.

## Public deployment preparation (24 December 2026)

A real-interviewer review identified an empty catalogue on production startup, mislabelled/external product images, excessive PNG campaign payloads, non-functional third-party login controls, and misleading shipping/payment/confirmation wording. The portfolio edition now seeds 38 sample SKUs across all 12 categories, including 15 original local WebP design images and accurately labelled size variants. No fabricated review counts are used in the live catalogue. The hero PNG was replaced with a 141 KiB desktop WebP and 47 KiB mobile WebP; the bangle campaign is 166 KiB rather than 2.6 MiB.

All 19 local backend tests passed. A production-mode build with a dedicated disposable MongoDB 7.0.24 database passed the public smoke script: every one of the 15 local catalogue image URLs returned HTTP 200, cursor continuation produced 38 unique SKUs, all 12 categories had valid products, SKU search and ordered price sort worked, demo sessions were isolated, real signup/profile edits/reviews/payment attempts were rejected, checkout repriced from the DB, sample delivery data replaced submitted extra fields, cross-account order read/cancel were denied, sample cancellation worked and shared inventory remained unchanged. The revised frontend built successfully (~91 kB gzip initial JS). The public deployment never collects real contact data or triggers payments or actual delivery; private/local store-mode tests still exercise inventory deduction and admin access.
