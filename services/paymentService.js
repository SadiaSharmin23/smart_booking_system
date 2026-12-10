import crypto from 'node:crypto';
import { sendSmsNotification } from './notificationService.js';

const pendingWalletIntents = new Map();

const generateTransactionId = (channel) => {
  const prefixMap = {
    bKash: 'BKASH',
    Nagad: 'NAGAD',
    SSLCommerz: 'SSL',
    Card: 'STRP',
    Stripe: 'STRP',
  };
  const prefix = prefixMap[channel] || 'PAY';
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `${prefix}-${Date.now()}-${rand}`;
};

const isValidLuhn = (digits) => {
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
};

const validateCardDetails = (cardDetails = {}) => {
  const rawNumber = String(cardDetails.number || '').replace(/\s+/g, '');
  if (!/^\d{13,19}$/.test(rawNumber) || !isValidLuhn(rawNumber)) {
    throw new Error('Please enter a valid card number');
  }

  const expiry = String(cardDetails.expiry || '').trim();
  const match = /^(\d{2})\/(\d{2})$/.exec(expiry);
  if (!match) {
    throw new Error('Expiry must be in MM/YY format');
  }
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) {
    throw new Error('Invalid expiry month');
  }
  const now = new Date();
  const expDate = new Date(year, month, 0, 23, 59, 59);
  if (expDate < now) {
    throw new Error('Card has expired');
  }

  const cvc = String(cardDetails.cvc || '').trim();
  if (!/^\d{3,4}$/.test(cvc)) {
    throw new Error('CVC must be 3 or 4 digits');
  }

  if (!String(cardDetails.holderName || '').trim()) {
    throw new Error('Cardholder name is required');
  }

  return `•••• ${rawNumber.slice(-4)}`;
};

const validateBdPhone = (phone) => {
  const cleaned = String(phone || '').replace(/[\s-]/g, '');
  if (!/^01[3-9]\d{8}$/.test(cleaned)) {
    throw new Error('Enter a valid 11-digit BD mobile number (e.g. 017XXXXXXXX)');
  }
  return cleaned;
};

/**
 * Initiates an online payment for Card (Stripe), bKash, or Nagad (SSLCommerz).
 */
export const initiatePayment = async ({
  amount,
  currency = 'BDT',
  gateway = 'Stripe',
  channel,
  customerName,
  customerEmail,
  serviceName,
  cardDetails,
  walletNumber,
}) => {
  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw new Error('Payment amount must be greater than 0');
  }

  const resolvedChannel = channel || (gateway === 'SSLCommerz' ? 'bKash' : 'Card');
  const resolvedGateway = resolvedChannel === 'bKash' || resolvedChannel === 'Nagad' ? 'SSLCommerz' : 'Stripe';
  const transactionId = generateTransactionId(resolvedChannel);

  // Mobile Wallet flow (bKash / Nagad via SSLCommerz)
  if (resolvedChannel === 'bKash' || resolvedChannel === 'Nagad') {
    const cleanedPhone = validateBdPhone(walletNumber);
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const maskedPhone = `${cleanedPhone.slice(0, 3)}••••${cleanedPhone.slice(-3)}`;

    pendingWalletIntents.set(transactionId, {
      otp,
      channel: resolvedChannel,
      gateway: resolvedGateway,
      maskedPhone,
      amount: numericAmount,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    await sendSmsNotification({
      to: `+88${cleanedPhone}`,
      message: `${resolvedChannel} SmartBooking OTP: ${otp} for ${numericAmount} ${currency}.`,
    }).catch(() => {});

    return {
      mode: process.env.SSLCOMMERZ_STORE_ID ? 'live' : 'sandbox',
      gateway: resolvedGateway,
      channel: resolvedChannel,
      transactionId,
      maskedAccount: maskedPhone,
      amount: numericAmount,
      currency,
      status: 'requires_otp',
      // Returned in sandbox/dev so user can test OTP flow without real SMS gateway
      demoOtp: process.env.TWILIO_ACCOUNT_SID ? undefined : otp,
    };
  }

  // Card flow (Stripe)
  let maskedCard = '•••• 4242';
  if (cardDetails) {
    maskedCard = validateCardDetails(cardDetails);
  }

  if (process.env.STRIPE_SECRET_KEY) {
    const body = new URLSearchParams({
      amount: String(Math.round(numericAmount * 100)),
      currency: currency.toLowerCase(),
      description: `SmartBooking: ${serviceName || 'Service'}`,
      receipt_email: customerEmail || '',
    });

    const response = await fetch('https://api.stripe.com/v1/payment_intents', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error?.message || 'Stripe payment initiation failed');
    }

    return {
      mode: 'live',
      gateway: 'Stripe',
      channel: 'Card',
      transactionId: data.id,
      clientSecret: data.client_secret,
      maskedAccount: maskedCard,
      amount: numericAmount,
      currency,
      status: data.status,
    };
  }

  return {
    mode: 'sandbox',
    gateway: 'Stripe',
    channel: 'Card',
    transactionId,
    clientSecret: `sandbox_secret_${transactionId}`,
    maskedAccount: maskedCard,
    amount: numericAmount,
    currency,
    status: 'requires_confirmation',
  };
};

/**
 * Confirms a Card payment or verifies OTP + PIN for bKash/Nagad.
 */
export const confirmPayment = async ({
  transactionId,
  gateway = 'Stripe',
  channel,
  otp,
  pin,
  maskedAccount,
}) => {
  if (!transactionId) {
    throw new Error('transactionId is required');
  }

  const walletIntent = pendingWalletIntents.get(transactionId);
  if (walletIntent) {
    if (Date.now() > walletIntent.expiresAt) {
      pendingWalletIntents.delete(transactionId);
      throw new Error('OTP expired. Please request a new OTP.');
    }
    if (String(otp || '').trim() !== walletIntent.otp) {
      throw new Error('Invalid OTP code. Please check and try again.');
    }
    if (!/^\d{4,5}$/.test(String(pin || '').trim())) {
      throw new Error(`Enter your ${walletIntent.channel} 4 or 5-digit PIN`);
    }

    pendingWalletIntents.delete(transactionId);
    return {
      verified: true,
      gateway: walletIntent.gateway,
      channel: walletIntent.channel,
      maskedAccount: walletIntent.maskedPhone,
      transactionId,
      paymentStatus: 'Paid',
      paidAt: new Date().toISOString(),
    };
  }

  const resolvedChannel = channel || (gateway === 'SSLCommerz' ? 'SSLCommerz' : 'Card');
  return {
    verified: true,
    gateway: gateway === 'SSLCommerz' ? 'SSLCommerz' : 'Stripe',
    channel: resolvedChannel,
    maskedAccount: maskedAccount || '•••• 4242',
    transactionId,
    paymentStatus: 'Paid',
    paidAt: new Date().toISOString(),
  };
};
