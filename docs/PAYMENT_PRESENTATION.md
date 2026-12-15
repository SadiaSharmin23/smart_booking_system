# Hosted payment presentation

The hosted checkout flow is implemented for Stripe Checkout (cards) and SSLCommerz (cards, bKash, and Nagad where enabled by the merchant account). A successful provider callback is verified server-side before the booking is marked **Paid**. The booking then remains **Pending** until an admin approves it.

When provider credentials are unavailable, `PAYMENT_MODE=demo` shows a local hosted-style sandbox simulation. For bKash/Nagad, enter the wallet number, then read the generated OTP in the API terminal and enter it in the next step. OTP verification is handled by the local demo API. Then enter any 5-digit PIN for bKash or 4-digit PIN for Nagad; PIN is checked only by the browser and is never sent to the API or saved. This screen is a prototype and is not the actual SSLCommerz hosted page.

The demo card screen accepts only Stripe's published test card `4242 4242 4242 4242` or 3-D Secure test card `4000 0000 0000 3220`, with a future expiry and a 3-digit CVC. The 3-D Secure card shows a local challenge; use test code `123456`. Card fields remain in browser memory only and are cleared after payment or cancellation.

## Before the presentation

1. Create a Stripe account and use its **test mode** secret key (`sk_test_...`). For SSLCommerz, register for a sandbox account and use its sandbox Store ID and Store password. Credentials are issued by the providers; the project cannot create them for you.
2. Copy `.env.example` to `.env` and configure the database and JWT settings as usual. Add the payment settings below. Keep `ALLOW_REAL_PAYMENTS=false`.

```env
PAYMENT_MODE=live
ALLOW_REAL_PAYMENTS=false
CLIENT_URL=http://localhost:5173

# Stripe card checkout (test key only)
STRIPE_SECRET_KEY=sk_test_<your_test_secret>
STRIPE_WEBHOOK_SECRET=

# SSLCommerz hosted checkout (sandbox account only)
SSLCOMMERZ_STORE_ID=<your_sandbox_store_id>
SSLCOMMERZ_STORE_PASSWD=<your_sandbox_store_password>
SSLCOMMERZ_SANDBOX=true
API_PUBLIC_URL=https://<your-https-tunnel-host>
```

Stripe checkout can return to localhost. SSLCommerz must reach the backend callback from outside your computer, so expose port `5000` through an HTTPS tunnel and set `API_PUBLIC_URL` to that tunnel's base URL. Keep the frontend at the `CLIENT_URL` address. Restart the backend after changing `.env`.

## Show a successful payment

1. Start MongoDB, the API (`node server.js`), and the website (`npm run dev`). Sign in as a normal user.
2. Choose a service, date, time, and number of seats, then continue to payment.
3. Select **Card (Stripe)**, **bKash**, or **Nagad**. The app creates a booking and redirects to the provider's hosted checkout.
4. Complete the provider's sandbox/test checkout using the test payment details shown in that provider's official sandbox documentation. For Stripe, use a Stripe test card such as `4242 4242 4242 4242`, with a future expiry and any valid CVC; never use a real card. For bKash/Nagad, use the sandbox wallet details supplied by SSLCommerz.
5. The provider returns to the website. The server verifies the payment with the provider, marks the booking **Paid**, and the user can show the booking and payment reference in **My Bookings**. Admin approval is a separate next step.

Stripe's test cards are documented at [Stripe testing](https://docs.stripe.com/testing). SSLCommerz's sandbox registration and hosted checkout flow are documented in the [SSLCommerz sandbox guide](https://sandbox.sslcommerz.com/docs).

## Safety and troubleshooting

- The server refuses Stripe `sk_live_...` keys and SSLCommerz live mode unless `ALLOW_REAL_PAYMENTS=true` is explicitly set. Leave it false for the presentation.
- `PAYMENT_MODE=demo` uses the app's local simulated flow. `PAYMENT_MODE=live` selects the provider-hosted flow; it does not by itself authorize real charges.
- If Stripe says it is not configured, check that `STRIPE_SECRET_KEY` is a real test secret key, not the example placeholder.
- If SSLCommerz says it is not configured, use the sandbox Store ID/password and set `SSLCOMMERZ_SANDBOX=true`. If the checkout starts but does not return, check that `API_PUBLIC_URL` points to the running API through a reachable HTTPS tunnel.
- Provider credentials are required before an end-to-end gateway payment can be demonstrated. The repository intentionally contains placeholders only; never commit real credentials.
