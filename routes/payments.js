import crypto from 'node:crypto';
import express from 'express';
import Booking from '../models/Booking.js';
import PaymentSession from '../models/PaymentSession.js';
import { authenticate } from '../middleware/auth.js';
import { getPaymentMode, initiatePayment, validateSslCommerzTransaction, verifyStripeCheckout } from '../services/paymentService.js';
import { notifyBookingEvent } from '../services/notificationService.js';
import { releaseBookingSeats } from '../services/bookingCapacity.js';

const router = express.Router();
const clientUrl = () => (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
const hashWalletOtp = (sessionId, code) => crypto.createHash('sha256').update(`${sessionId}:${code}`).digest('hex');
const normalizeBdPhone = (value = '') => {
  const digits = String(value).replace(/\D/g, '');
  const local = digits.startsWith('880') ? `0${digits.slice(3)}` : digits;
  return /^01[3-9]\d{8}$/.test(local) ? local : null;
};
const maskBdPhone = (phone) => `${phone.slice(0, 3)}*****${phone.slice(-3)}`;

router.get('/config', (req, res) => res.json({ mode: getPaymentMode() }));

const markBookingPaid = async (booking, payment) => {
  if (Number(booking.totalPrice).toFixed(2) !== Number(payment.amount).toFixed(2)) {
    throw new Error('Payment amount does not match the booking total.');
  }
  if (payment.currency && payment.currency !== 'BDT') {
    throw new Error('Payment currency does not match the booking currency.');
  }
  const updatedBooking = booking.paymentStatus === 'Paid' ? null : await Booking.findOneAndUpdate(
    { _id: booking._id, userId: booking.userId, paymentStatus: { $ne: 'Paid' } },
    {
      paymentStatus: 'Paid',
      paymentMethod: payment.paymentMethod,
      paymentAccountMasked: payment.paymentAccountMasked,
      transactionId: payment.transactionId,
      providerTransactionId: payment.providerTransactionId,
      paidAt: payment.paidAt,
      ...(['Cancelled', 'Rejected'].includes(booking.bookingStatus) ? { refundStatus: 'NotRefunded' } : {}),
    },
    { returnDocument: 'after', runValidators: true }
  );
  if (updatedBooking) await notifyBookingEvent('paid', updatedBooking);
  const paidBooking = updatedBooking || await Booking.findOne({ _id: booking._id, paymentStatus: 'Paid' });
  if (paidBooking) await PaymentSession.findOneAndUpdate({ sessionId: payment.transactionId, status: { $in: ['Pending', 'Failed', 'Cancelled'] } }, { status: 'Paid' });
  return paidBooking;
};

const completeSslCommerzPayment = async (payload) => {
  if (!payload?.val_id || !payload?.tran_id) throw new Error('Invalid SSLCommerz callback.');
  const booking = await Booking.findOne({ _id: payload.value_a, transactionId: payload.tran_id });
  if (!booking) throw new Error('Booking for this SSLCommerz transaction was not found.');

  const validation = await validateSslCommerzTransaction(payload.val_id);
  if (!['VALID', 'VALIDATED'].includes(validation.status)) throw new Error('SSLCommerz did not validate this payment.');
  if (validation.tran_id !== booking.transactionId) throw new Error('SSLCommerz transaction ID does not match.');
  if (Number(validation.risk_level) === 1) throw new Error('SSLCommerz flagged this payment for manual review.');

  return markBookingPaid(booking, {
    amount: validation.amount,
    currency: String(validation.currency_type || validation.currency || 'BDT').toUpperCase(),
    paymentMethod: 'SSLCommerz',
    paymentAccountMasked: validation.card_no || validation.card_issuer || undefined,
    transactionId: validation.tran_id,
    providerTransactionId: validation.bank_tran_id,
    paidAt: validation.tran_date ? new Date(validation.tran_date) : new Date(),
  });
};

const updateFailedSslPayment = async (payload) => {
  if (!payload?.value_a || !payload?.tran_id) return;
  await markPaymentFailed({ bookingId: payload.value_a, transactionId: payload.tran_id, reason: 'Payment was not completed.' });
};

export const markPaymentFailed = async ({ bookingId, transactionId, reason = 'Payment failed or expired.' }) => {
  const booking = await Booking.findOneAndUpdate(
    { _id: bookingId, transactionId, paymentStatus: 'Pending', bookingStatus: { $nin: ['Cancelled', 'Rejected'] } },
    { paymentStatus: 'Failed', paymentFailedAt: new Date(), bookingStatus: 'Cancelled', cancelledAt: new Date(), cancelledBy: 'System', cancellationReason: reason, refundStatus: 'NotApplicable' },
    { returnDocument: 'after', runValidators: true }
  );
  if (booking) {
    await PaymentSession.findOneAndUpdate({ sessionId: transactionId, status: 'Pending' }, { status: 'Failed' });
    await releaseBookingSeats(booking._id);
    await notifyBookingEvent('cancelled', booking);
  }
  return booking;
};

export const expirePendingPaymentSessions = async () => {
  const expired = await PaymentSession.find({ status: 'Pending', expiresAt: { $lte: new Date() } }).select('bookingId sessionId').limit(100);
  for (const session of expired) {
    await markPaymentFailed({ bookingId: session.bookingId, transactionId: session.sessionId, reason: 'Payment session expired before payment completed.' });
  }
  return expired.length;
};

// Create a provider checkout for a booking already created by the signed-in owner.
router.post('/create-intent', authenticate, async (req, res) => {
  try {
    const { bookingId, gateway = 'Stripe', channel } = req.body;
    if (!bookingId) return res.status(400).json({ error: 'bookingId is required.' });
    if (channel && !['Card', 'bKash', 'Nagad'].includes(channel)) {
      return res.status(400).json({ error: 'Unsupported payment channel.' });
    }
    if (!['Stripe', 'SSLCommerz'].includes(gateway)) {
      return res.status(400).json({ error: 'Unsupported payment gateway.' });
    }

    const booking = await Booking.findOne({ _id: bookingId, userId: req.user.id });
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    if (booking.paymentStatus === 'Paid') return res.status(409).json({ error: 'This booking has already been paid.' });

    await PaymentSession.updateMany(
      { bookingId: booking._id, status: 'Pending' },
      { status: 'Cancelled' }
    );

    let intent;
    if (getPaymentMode() === 'demo') {
      const sessionId = `demo_${crypto.randomBytes(18).toString('hex')}`;
      const resolvedGateway = channel === 'bKash' || channel === 'Nagad' || gateway === 'SSLCommerz'
        ? 'SSLCommerz'
        : 'Stripe';
      const resolvedChannel = channel || 'Card';
      intent = {
        mode: 'demo',
        gateway: resolvedGateway,
        channel: resolvedChannel,
        transactionId: sessionId,
        amount: Number(booking.totalPrice),
        currency: 'BDT',
      };
    } else {
      intent = await initiatePayment({
        booking: {
          id: booking._id.toString(),
          customerName: booking.customerName,
          customerEmail: booking.customerEmail,
          customerPhone: booking.customerPhone,
          serviceName: booking.serviceName,
          totalPrice: booking.totalPrice,
        },
        user: req.user,
        currency: 'BDT',
        gateway,
        channel,
      });
    }

    const expiresAt = intent.expiresAt ? new Date(intent.expiresAt)
      : new Date(Date.now() + (getPaymentMode() === 'demo' ? 20 : (intent.gateway === 'Stripe' ? 24 * 60 : 30)) * 60_000);
    booking.paymentMethod = getPaymentMode() === 'demo' ? 'Sandbox' : (intent.channel || intent.gateway);
    booking.transactionId = intent.transactionId;
    await booking.save();
    await PaymentSession.create({
      sessionId: intent.transactionId,
      bookingId: booking._id,
      userId: req.user.id,
      gateway: intent.gateway,
      channel: intent.channel || channel || 'Card',
      amount: Number(booking.totalPrice),
      currency: 'BDT',
      expiresAt,
    });

    return res.status(201).json(intent);
  } catch (error) {
    if (req.body.bookingId && req.user?.id) {
      try {
        const booking = await Booking.findOne({ _id: req.body.bookingId, userId: req.user.id, paymentStatus: 'Pending', bookingStatus: 'Pending' });
        if (booking) {
          if (booking.transactionId) {
            await markPaymentFailed({ bookingId: booking._id, transactionId: booking.transactionId, reason: 'Payment checkout could not be started.' });
          } else {
            const failed = await Booking.findOneAndUpdate(
              { _id: booking._id, paymentStatus: 'Pending', bookingStatus: 'Pending' },
              { paymentStatus: 'Failed', paymentFailedAt: new Date(), bookingStatus: 'Cancelled', cancelledAt: new Date(), cancelledBy: 'System', cancellationReason: 'Payment checkout could not be started.', refundStatus: 'NotApplicable' },
              { returnDocument: 'after', runValidators: true }
            );
            if (failed) {
              await releaseBookingSeats(failed._id);
              await notifyBookingEvent('cancelled', failed);
            }
          }
        }
      } catch (cleanupError) {
        console.error('Could not release seats after checkout setup failed:', cleanupError.message);
      }
    }
    return res.status(502).json({ error: error.message || 'Failed to start payment.' });
  }
});

router.post('/confirm-demo', authenticate, async (req, res) => {
  if (getPaymentMode() !== 'demo') return res.status(404).json({ error: 'Demo checkout is disabled.' });
  try {
    const session = await PaymentSession.findOne({
      sessionId: req.body.sessionId,
      userId: req.user.id,
    });
    if (!session) return res.status(404).json({ error: 'Demo checkout was not found.' });
    const booking = await Booking.findOne({ _id: session.bookingId, userId: req.user.id });
    if (!booking || booking.transactionId !== session.sessionId) {
      return res.status(404).json({ error: 'Booking for this checkout was not found.' });
    }
    if (booking.paymentStatus === 'Paid') {
      if (session.status !== 'Paid') {
        session.status = 'Paid';
        await session.save();
      }
      return res.json({ verified: true, demo: true, booking });
    }
    if (session.status !== 'Pending' || session.expiresAt <= new Date()) {
      if (session.status === 'Pending') await markPaymentFailed({ bookingId: booking._id, transactionId: session.sessionId, reason: 'Payment session expired.' });
      return res.status(409).json({ error: 'Demo checkout expired or is no longer active.' });
    }
    if (['bKash', 'Nagad'].includes(session.channel) && !session.otpVerifiedAt) {
      return res.status(409).json({ error: 'Verify the wallet code before completing this sandbox payment.' });
    }
    if (Number(session.amount).toFixed(2) !== Number(booking.totalPrice).toFixed(2)) {
      return res.status(409).json({ error: 'Checkout total does not match the booking.' });
    }

    const updatedBooking = await Booking.findOneAndUpdate(
      { _id: booking._id, userId: req.user.id, paymentStatus: { $ne: 'Paid' }, transactionId: session.sessionId },
      {
        paymentStatus: 'Paid',
        paymentMethod: session.channel,
        providerTransactionId: `${session.gateway}-DEMO`,
        paidAt: new Date(),
      },
    { returnDocument: 'after', runValidators: true }
    );
    if (!updatedBooking) return res.status(409).json({ error: 'Booking payment was already processed.' });

    session.status = 'Paid';
    await session.save();
    const updatedBookingData = typeof updatedBooking.toObject === 'function'
      ? updatedBooking.toObject()
      : { ...updatedBooking };
    const paymentBooking = {
      ...updatedBookingData,
      paymentMethod: session.channel || updatedBooking.paymentMethod,
    };
    await notifyBookingEvent('paid', paymentBooking);
    return res.json({ verified: true, demo: true, booking: updatedBooking });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Demo payment could not be completed.' });
  }
});

router.post('/wallet/send-otp', authenticate, async (req, res) => {
  if (getPaymentMode() !== 'demo' || process.env.NODE_ENV === 'production') {
    return res.status(503).json({ error: 'Mobile wallet SMS delivery is not configured.' });
  }
  try {
    const phone = normalizeBdPhone(req.body.phone);
    if (!phone) return res.status(400).json({ error: 'Enter a valid Bangladesh mobile number.' });
    const session = await PaymentSession.findOne({
      sessionId: req.body.sessionId,
      userId: req.user.id,
      status: 'Pending',
      expiresAt: { $gt: new Date() },
      channel: { $in: ['bKash', 'Nagad'] },
    });
    if (!session) return res.status(404).json({ error: 'Checkout session was not found or has expired.' });
    if (session.otpSentAt && Date.now() - session.otpSentAt.getTime() < 30_000) {
      return res.status(429).json({ error: 'Please wait 30 seconds before requesting another code.' });
    }

    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
    const expiresAt = new Date(Date.now() + 5 * 60_000);
    session.walletPhoneMasked = maskBdPhone(phone);
    session.walletPhone = '';
    session.otpHash = hashWalletOtp(session.sessionId, code);
    session.otpExpiresAt = expiresAt;
    session.otpSentAt = new Date();
    session.otpVerifiedAt = null;
    session.otpAttempts = 0;
    await session.save();

    console.info(`\n[SMS OUTGOING] ${session.channel} payment verification\nTo: ${phone}\nAmount: BDT ${Number(session.amount).toFixed(2)}\nYour verification code is ${code}. It expires in 5 minutes.\n`);
    return res.json({ sent: true, phone: session.walletPhoneMasked, expiresIn: 300 });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Could not send the verification code.' });
  }
});

router.post('/wallet/verify-otp', authenticate, async (req, res) => {
  if (getPaymentMode() !== 'demo' || process.env.NODE_ENV === 'production') {
    return res.status(503).json({ error: 'Mobile wallet SMS verification is not configured.' });
  }
  try {
    const session = await PaymentSession.findOne({
      sessionId: req.body.sessionId,
      userId: req.user.id,
      status: 'Pending',
      expiresAt: { $gt: new Date() },
      channel: { $in: ['bKash', 'Nagad'] },
    });
    if (!session || !session.otpHash) return res.status(409).json({ error: 'Request a verification code first.' });
    if (session.otpVerifiedAt) return res.json({ verified: true });
    if (!session.otpExpiresAt || session.otpExpiresAt <= new Date()) {
      return res.status(410).json({ error: 'Verification code expired. Request a new one.' });
    }
    if (session.otpAttempts >= 5) return res.status(429).json({ error: 'Too many incorrect codes. Request a new code later.' });
    const submitted = String(req.body.code || '').replace(/\D/g, '');
    const actualHash = hashWalletOtp(session.sessionId, submitted);
    const expected = Buffer.from(session.otpHash, 'hex');
    const actual = Buffer.from(actualHash, 'hex');
    const matches = expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
    if (!matches) {
      session.otpAttempts += 1;
      await session.save();
      return res.status(400).json({ error: 'That verification code is incorrect. Check the payment server terminal and try again.' });
    }
    session.otpVerifiedAt = new Date();
    await session.save();
    return res.json({ verified: true });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Could not verify the code.' });
  }
});

router.post('/cancel-demo', authenticate, async (req, res) => {
  if (getPaymentMode() !== 'demo') return res.status(404).json({ error: 'Demo checkout is disabled.' });
  const session = await PaymentSession.findOne({ sessionId: req.body.sessionId, userId: req.user.id, status: 'Pending' });
  if (!session) return res.status(404).json({ error: 'Demo checkout was not found.' });
  session.status = 'Cancelled';
  await session.save();
  await markPaymentFailed({ bookingId: session.bookingId, transactionId: session.sessionId, reason: 'Customer left checkout before payment completed.' });
  return res.json({ cancelled: true });
});

router.post('/checkout-cancelled', authenticate, async (req, res) => {
  try {
    const booking = await Booking.findOne({ _id: req.body.bookingId, userId: req.user.id, paymentStatus: 'Pending' });
    if (!booking || !booking.transactionId) return res.json({ cancelled: true });
    await markPaymentFailed({ bookingId: booking._id, transactionId: booking.transactionId, reason: 'Customer left hosted checkout before payment completed.' });
    return res.json({ cancelled: true });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Could not close this checkout.' });
  }
});

// Stripe returns the Checkout Session ID; verify it against Stripe before updating the owner's booking.
router.post('/confirm', authenticate, async (req, res) => {
  try {
    const confirmation = await verifyStripeCheckout({
      sessionId: req.body.sessionId,
      userId: req.user.id,
    });
    const booking = await Booking.findOne({
      _id: confirmation.bookingId,
      userId: req.user.id,
      transactionId: req.body.sessionId,
    });
    if (!booking) return res.status(404).json({ error: 'Booking not found for this checkout.' });

    const updated = await markBookingPaid(booking, confirmation);
    if (!updated && booking.paymentStatus !== 'Paid') {
      return res.status(409).json({ error: 'Payment was verified but the booking could not be updated.' });
    }
    return res.json({ verified: true, booking: updated || booking });
  } catch (error) {
    return res.status(400).json({ error: error.message || 'Payment verification failed.' });
  }
});

const sslSuccess = async (req, res) => {
  try {
    const booking = await completeSslCommerzPayment(req.body);
    return res.redirect(`${clientUrl()}/?payment=success&booking_id=${encodeURIComponent(booking._id)}`);
  } catch (error) {
    return res.redirect(`${clientUrl()}/?payment=failed&reason=${encodeURIComponent(error.message)}`);
  }
};

router.post('/sslcommerz/success', sslSuccess);
router.post('/sslcommerz/ipn', async (req, res) => {
  try {
    const booking = await completeSslCommerzPayment(req.body);
    return res.status(200).json({ received: true, bookingId: booking._id });
  } catch (error) {
    return res.status(400).json({ received: false, error: error.message });
  }
});

router.post('/sslcommerz/fail', async (req, res) => {
  await updateFailedSslPayment(req.body).catch(() => {});
  return res.redirect(`${clientUrl()}/?payment=failed&booking_id=${encodeURIComponent(req.body.value_a || '')}`);
});

router.post('/sslcommerz/cancel', async (req, res) => {
  await updateFailedSslPayment(req.body).catch(() => {});
  return res.redirect(`${clientUrl()}/?payment=cancelled&booking_id=${encodeURIComponent(req.body.value_a || '')}`);
});

// Stripe webhook is the reliable confirmation path if the customer closes the browser after paying.
router.post('/stripe/webhook', async (req, res) => {
  const signingSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!signingSecret) return res.status(503).json({ error: 'Stripe webhook is not configured.' });

  try {
    const signatureHeader = req.headers['stripe-signature'] || '';
    const signatureParts = Object.fromEntries(signatureHeader.split(',').map((part) => part.split('=')));
    const timestamp = signatureParts.t;
    const suppliedSignature = signatureParts.v1;
    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || {}));
    if (!timestamp || !suppliedSignature || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) {
      return res.status(400).json({ error: 'Invalid Stripe signature.' });
    }
    const expectedSignature = crypto
      .createHmac('sha256', signingSecret)
      .update(`${timestamp}.${rawBody.toString('utf8')}`)
      .digest('hex');
    const expected = Buffer.from(expectedSignature, 'hex');
    const supplied = Buffer.from(suppliedSignature, 'hex');
    if (expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) {
      return res.status(400).json({ error: 'Invalid Stripe signature.' });
    }

    const event = JSON.parse(rawBody.toString('utf8'));
    if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) {
      const session = event.data?.object;
      if (session?.payment_status === 'paid' && session.metadata?.bookingId && session.metadata?.userId) {
        const booking = await Booking.findOne({
          _id: session.metadata.bookingId,
          userId: session.metadata.userId,
          transactionId: session.id,
        });
        if (booking) {
          await markBookingPaid(booking, {
            amount: Number(session.amount_total) / 100,
            currency: String(session.currency || '').toUpperCase(),
            paymentMethod: 'Stripe',
            transactionId: session.id,
            providerTransactionId: session.payment_intent,
            paidAt: new Date(),
          });
        }
      }
    }
    return res.json({ received: true });
  } catch {
    return res.status(400).json({ error: 'Stripe webhook processing failed.' });
  }
});

export default router;
