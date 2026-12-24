# Fashion Collections Atelier: verification notes

## What changed

- **Storefront:** custom editorial homepage, responsive catalogue, original generated demo photography, locally hosted fonts, accessible product links and shopping controls, keyboard-accessible search, visible focus, reduced-motion support, and meaningful loading, empty, and retry states.
- **Delivery:** a narrow mobile hero image and route-level code splitting reduce initial transfers. The final production build reports roughly 91 kB of gzip-compressed initial JavaScript, excluding route chunks loaded later.
- **Catalogue:** indexed browsing, stable cursor pairs, bounded continuation windows, one-item lookahead, lightweight listing fields, and no collection count on the cursor path. Search uses indexed text and exact SKU lookup. The numbered API remains available for existing callers.
- **Regression checks:** an included GitHub Actions workflow builds the storefront and runs catalogue/API checks when the repository is pushed. The hosted GitHub Actions run passed for the public portfolio release.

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

The included benchmark reproduces a deep-page comparison with 100,000 synthetic records. The revised query path passed real database correctness checks. A prior packaging run did not include the final 100,000-row result. The 24 December 2026 rerun below provides the measured result.

## Public deployment preparation (24 December 2026)

A real-interviewer review identified an empty catalogue on production startup, mislabelled/external product images, excessive PNG campaign payloads, non-functional third-party login controls, and misleading shipping/payment/confirmation wording. The portfolio edition now seeds 38 sample SKUs across all 12 categories, including 15 original local WebP design images and accurately labelled size variants. No fabricated review counts are used in the live catalogue. The hero PNG was replaced with a 141 KiB desktop WebP and 47 KiB mobile WebP; the bangle campaign is 166 KiB rather than 2.6 MiB.

All 19 local backend tests passed. A production-mode build with a dedicated disposable MongoDB 7.0.24 database passed the public smoke script: every one of the 15 local catalogue image URLs returned HTTP 200, cursor continuation produced 38 unique SKUs, all 12 categories had valid products, SKU search and ordered price sort worked, demo sessions were isolated, real signup/profile edits/reviews/payment attempts were rejected, checkout repriced from the DB, sample delivery data replaced submitted extra fields, cross-account order read/cancel were denied, sample cancellation worked and shared inventory remained unchanged. The revised frontend built successfully (~91 kB gzip initial JS). The public deployment never collects real contact data or triggers payments or actual delivery; private/local store-mode tests still exercise inventory deduction and admin access.

### Dependency review and responsive regression

A current npm dependency audit initially identified production advisories in the MongoDB driver/Mongoose, Google authentication transitive libraries and React Router. The patched release pins Mongoose **9.13.6** (MongoDB driver **7.9.1**), Google Auth Library **10.3.1** and React Router DOM **7.18.8**. The legacy nodemon development dependency was replaced with Node's built-in watch mode. Google Auth Library 10.3.1 also aligns with MongoDB driver’s optional GCP metadata peer range, avoiding the mismatch that an early v11 lockfile produced under hosted npm 10. Full dependency audits (including dev dependencies) report zero advisories for both frontend and backend at the time of verification; this is not a guarantee against future advisories.

Following the upgrade, all **19** backend tests passed, the Vite build succeeded (about **97 kB gzip** initial JS), and both real MongoDB regression paths passed on disposable databases: public guest/session/checkout isolation and private regular registration/login, inventory decrement/restore, admin order lookup and cancellation. The production-build Chromium suite passed at 1440 × 1000, 390 × 844, and 320 × 720; the screenshots in docs/previews/Portfolio-* document these local responsive checks. The live desktop flow separately confirmed homepage imagery, 24-then-14-item pagination, sample order total, order creation, history and cancellation. No actual order, payment or delivery was initiated.

The hosted demo is [https://fashion-collections-atelier.onrender.com/](https://fashion-collections-atelier.onrender.com/). It runs on a free Render service and a separate free Atlas cluster, using an application user restricted to the demo database and exact Render Oregon shared outbound ranges.

### Reproduced 100,000-record synthetic benchmark

MongoDB 7.0.24, Mongoose 9.13.6 and MongoDB Node driver 7.9.1; disposable local dataset of 100,000 synthetic products, newest sort, deep offset 90,000, page size 24, 20 alternating samples. Both queries returned identical ordered product IDs.

| Query path | Median | p95 | Index keys examined | Documents examined |
| --- | ---: | ---: | ---: | ---: |
| Offset | 258.8 ms | 476.2 ms | 90,024 | 90,024 |
| Indexed cursor windows | 5.7 ms | 20.5 ms | 27 | 25 |

The local HTTP cursor request measured 20.4 ms median and 53.9 ms p95. Raw measured results: [benchmark-2026-12-24.json](docs/benchmark-2026-12-24.json). These are synthetic repeated reads in one local environment, not a production throughput, capacity or response-time promise. The public live demo deliberately holds only 38 illustrative SKUs on a free cluster.
