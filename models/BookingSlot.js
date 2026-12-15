import mongoose from 'mongoose';

const bookingSlotSchema = new mongoose.Schema({
  serviceId: { type: String, required: true },
  bookingDate: { type: String, required: true },
  bookingTime: { type: String, required: true },
  capacity: { type: Number, required: true, min: 0 },
  reservedSeats: { type: Number, required: true, min: 0, default: 0 },
}, { timestamps: true });

bookingSlotSchema.index({ serviceId: 1, bookingDate: 1, bookingTime: 1 }, { unique: true });
export default mongoose.model('BookingSlot', bookingSlotSchema);
