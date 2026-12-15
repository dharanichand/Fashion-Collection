# Fashion Collections — Rolled Gold Jewellery Store

A complete online jewellery shop (MongoDB, Express, React, Node) built for a small business:

- **Storefront** — categories, search, product pages, cart, wishlist, Google / email login
- **Checkout** — online payment (Razorpay: UPI, cards, net banking) **and Cash on Delivery**
- **Owner admin panel** at `/admin` (works on a phone) — add products with photos, manage stock, see and update orders (confirmed → shipped with tracking → delivered), dashboard with sales and low-stock alerts
- **Secure by default** — prices and delivery charge are always calculated on the server, stock cannot go negative, payments are signature-verified and also confirmed by webhook, rate-limited logins, input validation
- **WhatsApp everywhere** — floating chat button, "ask about this product", order confirmation on WhatsApp
- All shop details (name, phone, address, delivery charge, free-delivery limit, COD rules) come from one `.env` file — no code changes needed

## Run on your computer

Needs Node 18+ and MongoDB (local, or a free [MongoDB Atlas](https://www.mongodb.com/atlas) URL).

```bash
git clone <this repo> && cd <repo>
npm install                       # root helper (concurrently)
npm run install-all               # backend + frontend packages
cp backend/.env.example backend/.env    # then edit backend/.env (Windows: copy)
npm run seed                      # optional: demo products
npm run create-admin -- you@gmail.com "YourStrongPassword" "Owner Name"
npm run dev                       # site: http://localhost:3000   API: http://localhost:5000
```

Log in with the admin account, then open **/admin** (or Account menu → Admin Panel).

## Put it online

See **[DEPLOYMENT.md](DEPLOYMENT.md)** — free hosting on Render + MongoDB Atlas, step by step, including Razorpay live mode and your own domain.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Backend + frontend with auto-reload |
| `npm run build` / `npm start` | Production build / start (backend also serves the website) |
| `npm test` | Backend tests (pricing, security rules, validation) |
| `npm run seed` / `seed:reset` (in `backend`) | Add demo products / replace all products (asks for confirmation) |
| `npm run create-admin -- email password name` | Create an admin, or promote an existing account |

## Project layout

```
backend/   Express API  (routes/, models/, lib/ = order & payment logic, tests/)
frontend/  React + Vite (pages/, pages/admin/, context/)
render.yaml  one-click Render deploy      .github/workflows/ci.yml  build + tests on every push
```

## Configuration

Every setting is documented in [`backend/.env.example`](backend/.env.example). Never commit `.env` — it is git-ignored.
