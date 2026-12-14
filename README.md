# Fashion Collections MERN - v4 Fix

This version fixes Razorpay 500 errors and adds Google login/signup support.

## What changed in v4

- Payment route no longer returns a confusing 500 when Razorpay keys are placeholders.
- Razorpay backend validates `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` before creating orders.
- Better Razorpay error messages are returned to the frontend.
- Added Google login/signup endpoint: `POST /api/auth/google`.
- Added Google button on the auth page.
- User model now supports local users and Google users.
- Local login still works.

## Run backend

```powershell
cd C:\Users\dc\Downloads\Fashion_Collections_MERN\backend
npm install
npm run dev
```

## Run frontend

Open a second terminal:

```powershell
cd C:\Users\dc\Downloads\Fashion_Collections_MERN\frontend
npm install
npm run dev
```

Open: `http://localhost:3000`

## Razorpay setup

In `backend/.env`, replace placeholders with real Razorpay TEST MODE keys:

```env
RAZORPAY_KEY_ID=rzp_test_your_key_id_here
RAZORPAY_KEY_SECRET=your_razorpay_test_secret_here
```

Then restart backend.

If these values are still placeholders, checkout will show a clear message instead of crashing with 500.

## Google login setup

Create a Google OAuth Web Client ID in Google Cloud Console.

Use these authorized JavaScript origins for local testing:

```text
http://localhost:3000
http://localhost:5173
```

Then add the same client ID in both files:

`backend/.env`

```env
GOOGLE_CLIENT_ID=your_google_client_id_here.apps.googleusercontent.com
```

`frontend/.env`

```env
VITE_GOOGLE_CLIENT_ID=your_google_client_id_here.apps.googleusercontent.com
```

Restart both backend and frontend after changing `.env` files.

## Product seeding

Products should seed automatically when DB is empty. You can also manually run:

```powershell
cd backend
npm run seed:reset
```

Or open:

```text
http://localhost:5000/api/products/seed/sample
```
