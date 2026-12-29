# Public portfolio deployment

The repository's Render blueprint deploys the **public portfolio only**, not a real shop. Use the free Render web-service plan and a dedicated Fashion Collections Atlas project/cluster. A fresh, empty versioned database within its existing dedicated Fashion cluster is supported; never connect to another project’s cluster or to the previous release database. Select the same region for both when available.

1. Choose an unused versioned namespace, e.g. `fashion_collections_portfolio_2026_v2` (37 ASCII bytes). Atlas Free limits database names to 38 bytes; the backend enforces this ceiling before connecting. Do not manually pre-create its collections. Verify its absence in the dedicated Fashion project before creating when possible; the app independently refuses any pre-existing unclassified collections. Then create a new Atlas database user with only `readWrite` on that name; restrict it to the intended Fashion cluster. Preserve all previous databases untouched.
2. In the dedicated Fashion Atlas project allow only the exact outbound IP ranges listed for your new Render service (no 0.0.0.0/0). Set `PORTFOLIO_DB_NAME` to the chosen name and the standard connection string as the secret `MONGODB_URI` in Render, including the exact same database path (e.g. `mongodb+srv://USER:ENCODED_PASSWORD@FASHION_HOST/fashion_collections_portfolio_2026_v2?authSource=admin&retryWrites=true&w=majority`). The backend refuses missing, legacy, invalid or mismatched names before connection. Before Mongoose can initialize models, a raw database-scoped connection inspects collection metadata only and refuses any unmarked existing namespace (even empty pre-created collections); it initializes a versioned marker on a new empty namespace. Ordinary restarts require the recognized marker. It then pins Mongoose to the new name, rechecks the marker and refuses non-fixture products during seeding. On startup refusal, choose another unused versioned namespace and adjust the scoped role and URI together—never drop, reset, migrate or overwrite old data. Neither DB name validation nor a demo toggle substitutes for inspecting and restricting the Atlas role and the correct host.
3. Deploy the GitHub repo via the Render Blueprint. The generated JWT secret is separate from any other project.
4. Verify `/api/health` and `/api/config` return ready and portfolioDemo=true. Run `node scripts/public-portfolio-smoke.cjs https://<your-app>.onrender.com`.

The live portfolio uses illustrative images and isolated synthetic sessions/orders only. The public sign-up route assigns a random shopper ID and stores a salted password hash; shoppers should use a fresh password, never personal details or reused credentials. Registered accounts/orders expire after seven days, guests/orders after two hours. Real-account routes remain disabled. No actual payment or delivery occurs, and no shared admin is exposed. Hosting free tiers can suspend idle services and have quota limits. This is an interviewer demo, not a production capacity certification.

---

# Real-store/private deployment notes

You need accounts on: **GitHub** (code), **MongoDB Atlas** (database), **Render** (hosting). Optional: **Razorpay** (online payments), **Cloudinary** (product photo upload), **Google Cloud** (Google login).

## 1. Database — MongoDB Atlas
1. Create a free **M0** cluster → *Database Access*: add a database user scoped to this app’s database → *Network Access*: allow only your application host’s outbound addresses and your own IP if you need local access.
2. *Connect → Drivers* → copy the connection string, put your password in it and add a database name:
   `mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/fashioncollections`

## 2. Host — Render
1. Create a separate private web service (do not use the public portfolio blueprint), set PORTFOLIO_DEMO=false, and connect a separate real-store database.
2. Fill the environment variables it asks for:
   - `MONGODB_URI` — from step 1
   - `CLIENT_URL` — your site URL, e.g. `https://fashion-collections.onrender.com` (add your own domain later, comma separated)
   - `STORE_PHONE`, `STORE_WHATSAPP` (country code, digits only: `919876543210`), `STORE_EMAIL`, `STORE_ADDRESS`, `STORE_INSTAGRAM`
3. Deploy. Open `https://<your-app>.onrender.com/api/health` — it should say the API is running.
4. Create your admin login. In Render → your service → **Shell**:
   `npm run create-admin -- you@gmail.com "StrongPassword" "Owner Name"`
5. Open the site → log in → **/admin** → add your real products. (Optional: `npm run seed` first to see demo products, then delete them.)

> For a portfolio demo, use a separate demo database, sample products and Cash on Delivery. Leave live payment credentials unset and do not expose a shared admin account. Some hosting plans suspend idle services; test the exact public URL before sharing it.

## 3. Online payments — Razorpay
1. Sign up at razorpay.com, complete KYC (needed for live money). Start with **Test mode** keys (`rzp_test_…`).
2. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in Render → redeploy. The "Pay online" option appears automatically.
3. Webhook (so payments are confirmed even if a customer closes the tab): Razorpay Dashboard → *Settings → Webhooks → Add*:
   URL `https://<your-site>/api/payment/webhook`, events `payment.captured` and `order.paid`, choose a secret and set the same value as `RAZORPAY_WEBHOOK_SECRET`.
4. Test with Razorpay's test UPI/cards, then switch the two keys to `rzp_live_…`.

## 4. Product photo upload (optional)
Create a free Cloudinary account and set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. The admin product form then lets you upload photos from your phone. Without it you can still paste image links.

## 5. Google login (optional)
Google Cloud Console → *APIs & Services → Credentials → OAuth client ID (Web)* → add your site URL under *Authorised JavaScript origins* → set `GOOGLE_CLIENT_ID` in Render.

## 6. Your own domain
Render → *Settings → Custom Domains*, add the DNS records it shows, then add the domain to `CLIENT_URL`.

## Day-to-day for the owner
- **New order** → Admin → Orders → open it → *Confirm* → pack → set courier + tracking number → *Shipped* → later *Delivered*. COD orders become "paid" when marked delivered.
- **Stock** → Admin → Products → edit the stock number inline. Sold-out items show "Sold out" automatically.
- **Prices, delivery charge, COD limit** → change in Render environment variables (no code).

## Before taking real money — checklist
- [ ] Razorpay live keys + webhook set
- [ ] Real products, photos and prices added
- [ ] `STORE_*` details filled in (they appear on Contact, Footer, Policies)
- [ ] Read the Terms / Privacy / Shipping & Returns pages and adjust wording to your shop's real policy (they are sensible defaults, not legal advice)
- [ ] Placed a test COD order and a test online order end to end

### Shopper password recovery and optional Google sign-in
The isolated shopper signup returns a one-time, randomly generated password recovery code; only its digest is stored. Save it securely along with the shopper ID. Existing local shoppers can create or replace a code after re-entering their current password. Password reset consumes the current code atomically, issues a replacement and revokes old sessions. Expired accounts cannot be recovered. No email is collected or sent.
Google OAuth is disabled unless ALL independent credentials are configured on the isolated service:
- `PORTFOLIO_GOOGLE_CLIENT_ID` for the separate OAuth web client
- `PORTFOLIO_GOOGLE_CLIENT_SECRET` (server environment only)
- `PORTFOLIO_GOOGLE_IDENTITY_KEY` stable, random at least 32 bytes; keep separate from JWT and OAuth credentials
- `PORTFOLIO_GOOGLE_REDIRECT_URI` exactly `https://fashion-collections-portfolio.onrender.com/api/auth/shopper/google/callback` (register exact URI in Google Cloud and ensure the origin is in CLIENT_URL/RENDER_EXTERNAL_URL).
Only `openid` is requested. The code flow uses PKCE, state and nonce; server verifies the ID token. Only a server-keyed digest of the stable subject is retained; no Google email/profile/provider token is stored. No real checkout or contact integrations are enabled. Google OAuth requires an independently authorized and configured provider client; local tests mock the provider, not evidence of a live Google login. The Google option is not rendered unless configured.
