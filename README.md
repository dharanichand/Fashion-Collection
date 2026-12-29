# Fashion Collections Atelier

**[Open Fashion Collections Atelier](https://fashion-collections-portfolio.onrender.com/)** (free hosting may cold-start).

Maintainer: **Dharani Chand Ayinavolu**. Portfolio release with AI-assisted refinement and generated illustrative jewellery imagery.

A full-stack jewellery storefront and store-management dashboard built with React, Express, Node.js and MongoDB.

- **Shopper:** browse and filter products, save favourites, add items to the cart, and track orders.
- **Store owner:** use the admin dashboard to manage products, inventory and order status, and to spot low-stock items.
- **Backend:** calculates prices and shipping from the product catalogue rather than trusting totals sent by the browser. Cash on Delivery works without a payment provider; online checkout is an optional Razorpay integration.

[Desktop preview](docs/previews/Portfolio-Desktop-Home.png) · [Phone preview](docs/previews/Portfolio-Mobile-Home.png) · [Catalogue preview](docs/previews/Portfolio-Desktop-Catalogue.png) · [Mobile checkout](docs/previews/Portfolio-Mobile-Checkout.png)

## Run locally

Use **Node.js 22.12 or newer**, npm and a running MongoDB replica set (e.g. Atlas or a local single-node replica set). Use a disposable local database for the demo, not a store's production database.

```sh
npm ci
npm ci --prefix backend
npm ci --prefix frontend
cp backend/.env.example backend/.env
```

Set `MONGODB_URI` in `backend/.env` to a local sandbox database such as `mongodb://127.0.0.1:27017/fashion_collections_demo`. Set `JWT_SECRET` to a fresh random secret. Leave optional provider credentials blank and keep Cash on Delivery enabled. On Windows PowerShell, use `Copy-Item backend/.env.example backend/.env` for the copy step.

```sh
npm run dev
```

Open [localhost:3000](http://localhost:3000). On its first development start, the backend seeds demo products if the catalogue is empty. The API listens on port 5000 by default. Frontend requests to `/api` are proxied to Express by Vite.

## Explore the storefront

Choose any product, try the search and browse filters, and add it to the cart. Sign up with a new, unrelated password and save the server-assigned shopper ID, sign in again with that ID, or continue as a guest. Registered shopper accounts and their orders expire in seven days, guests and their orders in two hours, and authentication sessions in two hours. Place a simulated COD order, read your own order history and cancel it. The public app never requests contact information or payment details: passwords are hashed, sign-in attempts are bounded, account identities are isolated, sample stock is not depleted, and public reviews and admin writes are disabled. Real personal-information account creation and Google authentication remain blocked in public mode. The catalogue includes 38 sample SKUs across 12 categories and 15 locally hosted design images, including explicit size variants.

The admin/store-owner, inventory deduction, regular account and optional payment flows remain available in a separate private local setup with `PORTFOLIO_DEMO=false`. Public shared admin passwords are intentionally not provided.

## Two-minute private/local demo

1. Open Shop, filter the jewellery catalogue, and add an in-stock product to the cart.
2. Register a throwaway account. Check out with Cash on Delivery and fictitious shipping details, then find the order under your account.
3. To show the owner side, create a **separate** local demo admin using the command below. Open `/admin` to show inventory and order status. Use this command only against the disposable demo database.

```sh
npm run create-admin -- owner@example.test "<unique-demo-password>" "Demo Owner"
```

Never share an admin login publicly. For a public demo, share a short recording of the admin workflow instead.

## Checks

```sh
npm test
npm run build --prefix frontend
```

The backend test suite covers API responses, catalogue pagination and filters, basic access rules and price calculations without a live database. The frontend build checks that Vite can compile the app. Neither replaces a real MongoDB checkout smoke test.

## Before accepting real orders (not for the portfolio)

- Replace the logo files in `frontend/public/` and the illustrative jewellery images with your own approved brand assets.
- Add real products and photos through `/admin` (or replace the demo catalogue and reseed); remove the demo products before opening the store publicly.
- Set the store name, contact details, WhatsApp number, MongoDB URI, JWT secret, CORS origin and optional Cloudinary/Razorpay values in your deployment environment. Never commit a `.env` file.
- Verify one Cash on Delivery order and, if enabled, one Razorpay payment using your production domain before announcing the shop.

## Layout

- `frontend/src/pages/`: storefront, account and admin pages.
- `backend/routes/` and `backend/models/`: API endpoints and MongoDB models.
- `backend/lib/orders.js`: server-side cart pricing and shipping rules.
- `backend/tests/`: backend tests. See [DEPLOYMENT.md](DEPLOYMENT.md) for hosting notes.

Keep local environment files, credentials and installed dependencies out of source control. Example setting names are in [backend/.env.example](backend/.env.example) and [frontend/.env.example](frontend/.env.example).

## Portfolio edition

The storefront uses a custom jade-and-parchment visual system, original generated demonstration photography, locally hosted Cormorant Garamond and Jost, a responsive catalogue, and reduced-motion styles. Secondary screens such as checkout, account, product details and admin are loaded only when needed. Demo photography is illustrative, not a promise about real inventory.

The shop requests at most 24 products at a time. The cursor API uses a stable sort value plus product ID, fetches one extra product to detect the end of a page, and does not count the collection on every request. Indexes support the default newest sort and common category/price/rating views. Numbered pagination remains available to existing clients. Search matches indexed words and exact product codes; arbitrary partial-word matching is not part of the cursor path.

### Verify locally

Build the frontend first. The scripts below use a disposable loopback MongoDB instance, not your configured product database. MongoDB Memory Server downloads a matching MongoDB binary the first time it runs. The verification here used MongoDB 7.0.24.

```sh
npm run build --prefix frontend
MONGOMS_VERSION=7.0.24 node scripts/portfolio-demo.cjs
# In a second terminal:
node scripts/portfolio-api-smoke.cjs
```

To rerun the 100,000-record benchmark on your machine:

```sh
MONGOMS_VERSION=7.0.24 PORTFOLIO_DEMO_ROWS=99992 PORTFOLIO_BENCHMARK=1 node scripts/portfolio-demo.cjs
```

[Verification notes](VERIFICATION.md) describe the tested paths, benchmark method, and limits. A 24 December 2026 local benchmark on 100,000 synthetic records confirmed identical deep-page results while examining 27 index keys via the cursor versus 90,024 via offset pagination ([raw result](docs/benchmark-2026-12-24.json)). Production capacity depends on the data, infrastructure and workload; this is not a live-traffic certification.

On PowerShell, set demo variables with `$env:MONGOMS_VERSION = '7.0.24'`, `$env:PORTFOLIO_DEMO_ROWS = '99992'` and `$env:PORTFOLIO_BENCHMARK = '1'` before running the same Node script. Stop the standard demo before starting the benchmark on its default port.

### Test the public portfolio mode
Use the production frontend build and a disposable MongoDB instance. Set `PORTFOLIO_DEMO=true`, `NODE_ENV=production`, an explicit new `PORTFOLIO_DB_NAME` (e.g. `fashion_collections_portfolio_2026_v2`), `MONGODB_URI` with that exact database path, and a random `JWT_SECRET` before running the backend. The backend fails before connecting if the name is missing, legacy, invalid, mismatched or exceeds the Atlas Free database-name limit of 38 bytes. Before Mongoose initializes anything, metadata-only preflight refuses unmarked existing collections and creates a namespace marker only in a fresh empty database; restarts verify that marker. Portfolio mode rejects non-fixture products and blocks real checkout, signup, login, user-profile updates and review creation. Use an isolated database user scoped to this database only; never reuse an old demo or real-shop database or secrets. Leave `PORTFOLIO_DB_NAME` unset for private mode.

```sh
node scripts/public-portfolio-smoke.cjs http://127.0.0.1:5182
```

This test first verifies the target is explicitly in portfolio mode and then exercises all categories, fixture photos, pagination, search, guest authentication, pseudonymous registration and returning sign-in, validated simulated checkout, cross-account data isolation, protected admin access, cancellation and stock stability.

The local production-build responsive suite checks desktop (1440 × 1000), mobile (390 × 844) and narrow mobile (320 × 720) with no horizontal overflow or browser exceptions, including pagination, search, product photos, sample checkout and cancellation.

```sh
# Python Playwright and Chromium must be installed.
FASHION_TEST_URL=http://127.0.0.1:5182 python scripts/public-portfolio-browser.py
```

The public Render deployment was independently tested end-to-end. The local real-store stock path uses conditional decrements and compensates partial failure; it is not claimed as a distributed transaction or production-load guarantee.

## Safety hardening
Real-store stock reservation and cancellation require a MongoDB replica set. Public synthetic demo checkout remains non-depleting. Checkout uses a stable client key, confirmed amount, transactional stock reservation, and captures payment only after provider verification. Ambiguous gateway requests and refunds require operator reconciliation; never manually repeat a provider action blindly. Payment capture and refunds are not certified by local tests. Configure payment.captured, order.paid and refund.processed webhooks. Pending orders remain visible to store staff; expired or ambiguous provider sessions need manual reconciliation before inventory release. Existing databases must be checked for duplicate SKUs/provider IDs before creating unique indexes. Run the disposable transaction test with `MONGOMS_VERSION=7.0.24 node --test backend/tests/order-transaction.integration.cjs`.


### Operational checks
Only synthetic local data belongs in these tests. Start the local demo with a disposable MongoDB replica set for real-store stock tests. Run `node scripts/concurrent-catalogue-smoke.cjs http://127.0.0.1:5180` for a bounded mixed-reader smoke test; report p50/p95/p99 and error count separately from the historical 100,000-row newest-sort benchmark. It is not a capacity claim. Inventory reservation, restoration and admin adjustments append movement records from this version onward; the initial imported stock is not historical ledger evidence. Production logs contain request identifiers, coarse route families, timing and status, without request bodies or query terms. Filter HTTP 5xx responses and compare latency trends before a rollout; keep a known-good commit for rollback. Admin summaries use bounded 30-day windows and paid revenue only, with IST daily cutoffs. Health reports Mongo connection readiness. Audit provider reconciliation manually after ambiguous checkout/refund, and verify backup restore, actual gateway sandbox tests and alerts before commerce use.
