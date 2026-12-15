import crypto from 'node:crypto';

const getClientUrl = () => (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');

export const getPaymentMode = () => {
  const configuredMode = String(process.env.PAYMENT_MODE || '').toLowerCase();
  if (configuredMode === 'demo' || configuredMode === 'live') return configuredMode;
  return process.env.NODE_ENV === 'production' ? 'live' : 'demo';
};

const assertRealPaymentsAllowed = (providerMode) => {
  if (providerMode === 'live' && process.env.ALLOW_REAL_PAYMENTS !== 'true') {
    throw new Error('Real payments are locked. Set ALLOW_REAL_PAYMENTS=true only after you are ready to accept real charges.');
  }
};

const parseResponse = async (response, fallbackMessage) => {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error?.message || data.failedreason || data.message || fallbackMessage);
  }
  return data;
};

const createStripeCheckout = async ({ booking, user, currency }) => {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) throw new Error('Stripe is not configured. Add STRIPE_SECRET_KEY to the server environment.');
  if (!/^sk_(test|live)_/.test(secretKey)) throw new Error('Stripe secret key is invalid. Use a Stripe test key (sk_test_...) for your presentation.');
  const stripeMode = secretKey.startsWith('sk_live_') ? 'live' : 'test';
  assertRealPaymentsAllowed(stripeMode);

  const sessionParams = new URLSearchParams({
    mode: 'payment',
    success_url: `${getClientUrl()}/?payment=success&session_id={CHECKOUT_SESSION_ID}&booking_id=${booking.id}`,
    cancel_url: `${getClientUrl()}/?payment=cancelled&booking_id=${booking.id}`,
    customer_email: booking.customerEmail || user.email,
    'line_items[0][price_data][currency]': currency.toLowerCase(),
    'line_items[0][price_data][unit_amount]': String(Math.round(Number(booking.totalPrice) * 100)),
    'line_items[0][price_data][product_data][name]': booking.serviceName,
    'line_items[0][quantity]': '1',
    'metadata[bookingId]': booking.id,
    'metadata[userId]': user.id,
  });

  const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: sessionParams,
  });
  const session = await parseResponse(response, 'Stripe checkout could not be started.');
  if (!session.id || !session.url) throw new Error('Stripe did not return a checkout URL.');

  return {
    gateway: 'Stripe',
    channel: 'Card',
    transactionId: session.id,
    redirectUrl: session.url,
    amount: Number(booking.totalPrice),
    currency,
    mode: stripeMode,
  };
};

const createSslCommerzCheckout = async ({ booking, user, currency, channel }) => {
  const storeId = process.env.SSLCOMMERZ_STORE_ID;
  const storePassword = process.env.SSLCOMMERZ_STORE_PASSWD;
  if (!storeId || !storePassword) {
    throw new Error('SSLCommerz is not configured. Add SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWD to the server environment.');
  }
  if (/replace_me|your_store|placeholder/i.test(`${storeId} ${storePassword}`)) {
    throw new Error('SSLCommerz sandbox credentials are still placeholders. Add the Store ID and password from your sandbox account.');
  }
  if (currency.toUpperCase() !== 'BDT') throw new Error('SSLCommerz checkout requires BDT currency.');

  const transactionId = `SB-${Date.now()}-${crypto.randomBytes(5).toString('hex')}`;
  const sandbox = process.env.SSLCOMMERZ_SANDBOX !== 'false';
  assertRealPaymentsAllowed(sandbox ? 'sandbox' : 'live');
  if (!process.env.API_PUBLIC_URL || !/^https:\/\//i.test(process.env.API_PUBLIC_URL)) {
    throw new Error('SSLCommerz needs a public HTTPS API_PUBLIC_URL so its payment callback can reach your app. Use an HTTPS tunnel for local presentation.');
  }
  const baseUrl = sandbox ? 'https://sandbox.sslcommerz.com' : 'https://securepay.sslcommerz.com';
  const callbackBase = `${process.env.API_PUBLIC_URL || 'http://localhost:5000'}/api/payments/sslcommerz`;
  const params = new URLSearchParams({
    store_id: storeId,
    store_passwd: storePassword,
    total_amount: Number(booking.totalPrice).toFixed(2),
    currency: 'BDT',
    tran_id: transactionId,
    success_url: `${callbackBase}/success`,
    fail_url: `${callbackBase}/fail`,
    cancel_url: `${callbackBase}/cancel`,
    ipn_url: `${callbackBase}/ipn`,
    shipping_method: 'NO',
    product_name: booking.serviceName,
    product_category: 'Booking',
    product_profile: 'general',
    cus_name: booking.customerName || user.name || 'Customer',
    cus_email: booking.customerEmail || user.email,
    cus_add1: 'N/A',
    cus_city: booking.customerCity || 'Dhaka',
    cus_postcode: '1000',
    cus_country: 'Bangladesh',
    cus_phone: booking.customerPhone || '01700000000',
    num_of_item: '1',
    value_a: booking.id,
    value_b: user.id,
  });
  const response = await fetch(`${baseUrl}/gwprocess/v4/api.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params,
  });
  const result = await parseResponse(response, 'SSLCommerz checkout could not be started.');
  if (result.status !== 'SUCCESS' || !result.GatewayPageURL) {
    throw new Error(result.failedreason || 'SSLCommerz did not return a checkout URL.');
  }

  return {
    gateway: 'SSLCommerz',
    channel: channel || 'SSLCommerz',
    transactionId,
    redirectUrl: result.GatewayPageURL,
    amount: Number(booking.totalPrice),
    currency,
    mode: sandbox ? 'sandbox' : 'live',
  };
};

export const initiatePayment = async ({ booking, user, currency = 'BDT', gateway = 'Stripe', channel }) => {
  if (!booking?.id || !user?.id) throw new Error('A valid booking and authenticated user are required.');
  const amount = Number(booking.totalPrice);
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Booking amount must be greater than 0.');

  if (channel === 'bKash' || channel === 'Nagad' || gateway === 'SSLCommerz') {
    return createSslCommerzCheckout({ booking, user, currency, channel });
  }
  return createStripeCheckout({ booking, user, currency });
};

export const verifyStripeCheckout = async ({ sessionId, userId }) => {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) throw new Error('Stripe is not configured.');
  if (!sessionId || !sessionId.startsWith('cs_')) throw new Error('Invalid Stripe checkout session.');

  const response = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
    headers: { Authorization: `Bearer ${secretKey}` },
  });
  const session = await parseResponse(response, 'Unable to verify Stripe checkout.');
  if (session.payment_status !== 'paid' || session.status !== 'complete') {
    throw new Error('Stripe has not marked this checkout as paid.');
  }
  if (session.metadata?.userId !== userId || !session.metadata?.bookingId) {
    throw new Error('This Stripe checkout does not belong to the signed-in user.');
  }

  return {
    bookingId: session.metadata.bookingId,
    transactionId: session.id,
    providerTransactionId: session.payment_intent,
    paymentMethod: 'Stripe',
    paymentStatus: 'Paid',
    paidAt: new Date((session.created || Math.floor(Date.now() / 1000)) * 1000),
    amount: Number(session.amount_total) / 100,
    currency: String(session.currency || '').toUpperCase(),
  };
};

export const validateSslCommerzTransaction = async (validationId) => {
  const storeId = process.env.SSLCOMMERZ_STORE_ID;
  const storePassword = process.env.SSLCOMMERZ_STORE_PASSWD;
  if (!storeId || !storePassword) throw new Error('SSLCommerz is not configured.');
  if (!validationId) throw new Error('SSLCommerz validation ID is missing.');

  const sandbox = process.env.SSLCOMMERZ_SANDBOX !== 'false';
  const baseUrl = sandbox ? 'https://sandbox.sslcommerz.com' : 'https://securepay.sslcommerz.com';
  const params = new URLSearchParams({
    val_id: validationId,
    store_id: storeId,
    store_passwd: storePassword,
    format: 'json',
  });
  const response = await fetch(`${baseUrl}/validator/api/validationserverAPI.php?${params}`);
  return parseResponse(response, 'SSLCommerz transaction validation failed.');
};
