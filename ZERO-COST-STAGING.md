# Fashion Collections — zero-cost local staging rehearsal

This is a **local, synthetic integration rehearsal**, not a public staging store, not a real checkout, not a payment-provider sandbox, and not production approval. It starts the real production-mode Express routes on a random loopback-only port with a fresh, temporary MongoDB replica set. No server or database remains running when the test ends. No cloud account, paid hosting, merchant account, real email or customer data is needed; do not use existing production credentials.

## Run on Windows (PowerShell)

Install Node.js 22.12 or newer and Git. Use a clean directory. Do not add a `.env` file. Internet access is required for the initial npm dependency and MongoDB 7.0.24 binary downloads; subsequent runs can use the local cache.

```powershell
git clone --branch zero-cost-staging-2026-12-29 --single-branch https://github.com/dharanichand/Fashion-Collection.git Fashion-Local-Staging
cd Fashion-Local-Staging
node --version
npm ci --ignore-scripts --prefix backend
node --test backend/tests/staging-rehearsal.integration.cjs
npm test --prefix backend
npm ci --ignore-scripts --prefix frontend
$env:VITE_API_URL='/api'
npm run build --prefix frontend
```

The equivalent Git, npm and Node commands also work in Bash on supported operating systems. A fresh run automatically chooses loopback-only random ports and starts a local replica set; no Atlas URI is necessary. If MongoDB's 7.0.24 download is not available for the machine's platform, obtain the official matching Community Server binary and set `MONGOMS_SYSTEM_BINARY` to its local executable path; do not replace the temporary database with a cloud cluster.

**Verify success:** the rehearsal reports `tests 7`, `pass 7`, `fail 0`; the regular unit tests should pass and the frontend build should finish without errors. Expected 400/409/401/503 responses during the rehearsal are deliberately exercised safety scenarios, not unhandled crashes. Node may display driver deprecation warnings. All test identities, secrets, provider IDs, stock and orders are discarded with the temporary database.

## What the rehearsal verifies

1. Production namespace marker and API health; registration requires a captured one-time code; repeated code request is throttled. Local Google claims create and re-use a fictional provider-backed identity.
2. Server quote, invalid delivery pincode, price mismatch, stock reservation, checkout key replay and cross-account order isolation.
3. Payment HMAC verification, mismatched captured amount refusal, correct captured payment confirmation; unsigned webhook rejection and separate signed replay effects.
4. Paid cancellation, one refund claim, stock reversal exactly once; signed refund completion and repeated events do not repeat effects.
5. A pending provider-capture event is durably reconciled after cancellation and produces a single refund; separate later capture notification does not refund twice.
6. Ambiguous provider-order response leaves inventory reserved and requires reconciliation, rather than creating another provider order.
7. One-time password reset, concurrent consumption rejection, old-session revocation and old-password rejection.

**Real components:** application routing, validation and authorization, MongoDB transactions and indexes, total/amount arithmetic, signing and verification with ephemeral local secrets, durable event state machine.

**Simulated components:** provider order/capture/refund responses and Google ID-token claims; Brevo request acceptance captured in a private in-memory outbox. No real card/UPI flow, provider API call, payment settlement, web-domain OAuth verification, email delivery, carrier fulfilment, public HTTPS browser test, or end-to-end vendor sandbox. Do not advertise these as provider-verified. The production live-key and merchant activation guards have not been relaxed. The test uses a randomly generated *format-only* fixture identifier and replaces the provider factory before importing the server; it blocks nonlocal HTTP/HTTPS and actual mail delivery. Never copy its fixture settings into Render, Atlas, a real deployment or a browser.

Existing canonical resume demo and prior production candidate are unchanged. The branch intentionally contains test and documentation changes only. For later provider integration, use a separate, authorized provider account/namespace, secure secrets, and provider-approved sandbox first; do not disable the production live-key gate.

## Optional interactive storefront practice (separate from the production-route test)

After running the build above, run:

```powershell
node backend/scripts/local-portfolio-preview.cjs
```

Open http://127.0.0.1:4179 on your own computer. Browse the fictional catalogue, create a local shopper ID with a fictional password, open the recovery form, add to cart, and use **order preview**. Ctrl+C stops the local app and discards the database. Do not enter real personal information. This deliberately uses portfolio mode and does **not** turn on the production Razorpay CDN checkout, email transport, real profile claims or Google sign-in. The separate automated rehearsal above exercises those backend integration paths with synthetic providers. The preview launcher is not a script to run on Render, a shared host or a public tunnel.
