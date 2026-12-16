import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  customerName: { type: String, required: true },
  customerEmail: { type: String, required: true },
  customerPhone: { type: String },
  serviceId: { type: String, required: true },
  serviceName: { type: String, required: true },
  bookingDate: { type: String, required: true },
  bookingTime: { type: String, required: true },
  seats: { type: Number, required: true, min: 1 },
  totalPrice: { type: Number, required: true },
  paymentMethod: { type: String, enum: ['Stripe', 'SSLCommerz', 'Card', 'bKash', 'Nagad', 'Sandbox'], default: 'Card' },
  paymentStatus: { type: String, enum: ['Pending', 'Paid', 'Failed', 'Refunded'], default: 'Pending' },
  paymentAccountMasked: { type: String },
  transactionId: { type: String },
  providerTransactionId: { type: String },
  paidAt: { type: Date },
  bookingStatus: { type: String, enum: ['Pending', 'Approved', 'Confirmed', 'Rejected', 'Cancelled', 'Completed'], default: 'Pending' },
  capacityReleased: { type: Boolean, default: false },
  cancelledAt: { type: Date },
  cancelledBy: { type: String, enum: ['Customer', 'Admin', 'System'] },
  cancellationReason: { type: String, default: '' },
  refundStatus: { type: String, enum: ['NotApplicable', 'NotRefunded', 'RefundPending', 'Refunded', 'RefundFailed'], default: 'NotApplicable' },
  refundUpdatedAt: { type: Date },
  refundUpdatedBy: { type: String },
  refundReference: { type: String, default: '' },
  paymentFailedAt: { type: Date },
  approvedAt: { type: Date },
  rejectedAt: { type: Date },
  serviceLocation: { type: String, default: '' },
  serviceContactPhone: { type: String, default: '' },
  serviceContactEmail: { type: String, default: '' },
  createdAt: { type: String }
}, { collection: 'smart_booking' });

export default mongoose.model('Booking', bookingSchema);

