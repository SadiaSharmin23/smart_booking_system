import express from 'express';
import Booking from '../models/Booking.js';
import { authenticate } from '../middleware/auth.js';
import { initiatePayment, confirmPayment } from '../services/paymentService.js';

const router = express.Router();

// POST /api/payments/create-intent
router.post('/create-intent', authenticate, async (req, res) => {
  try {
    const {
      amount,
      currency,
      gateway,
      channel,
      customerName,
      customerEmail,
      serviceName,
      cardDetails,
      walletNumber,
    } = req.body;

    const intent = await initiatePayment({
      amount,
      currency,
      gateway,
      channel,
      customerName: customerName || req.user.name,
      customerEmail: customerEmail || req.user.email,
      serviceName,
      cardDetails,
      walletNumber,
    });
    return res.status(201).json(intent);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

// POST /api/payments/confirm
router.post('/confirm', authenticate, async (req, res) => {
  try {
    const { transactionId, gateway, channel, otp, pin, maskedAccount, bookingId } = req.body;
    const confirmation = await confirmPayment({
      transactionId,
      gateway,
      channel,
      otp,
      pin,
      maskedAccount,
    });

    if (bookingId) {
      await Booking.findByIdAndUpdate(bookingId, {
        paymentStatus: confirmation.paymentStatus,
        paymentMethod: confirmation.channel || confirmation.gateway,
        paymentAccountMasked: confirmation.maskedAccount,
        transactionId: confirmation.transactionId,
        paidAt: confirmation.paidAt,
      });
    }

    return res.json(confirmation);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

export default router;
