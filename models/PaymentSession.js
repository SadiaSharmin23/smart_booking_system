import mongoose from 'mongoose';

const paymentSessionSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    gateway: { type: String, enum: ['Stripe', 'SSLCommerz'], required: true },
    channel: { type: String, enum: ['Card', 'bKash', 'Nagad'], required: true },
    amount: { type: Number, required: true, min: 0.01 },
    currency: { type: String, default: 'BDT' },
    walletPhone: { type: String, default: '' },
    walletPhoneMasked: { type: String, default: '' },
    otpHash: { type: String, default: '' },
    otpExpiresAt: { type: Date, default: null },
    otpSentAt: { type: Date, default: null },
    otpVerifiedAt: { type: Date, default: null },
    otpAttempts: { type: Number, default: 0 },
    status: { type: String, enum: ['Pending', 'Paid', 'Failed', 'Cancelled'], default: 'Pending' },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

export default mongoose.model('PaymentSession', paymentSessionSchema);
