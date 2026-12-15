import Booking from '../models/Booking.js';
import BookingSlot from '../models/BookingSlot.js';

const slotKey = ({ serviceId, bookingDate, bookingTime }) => ({ serviceId, bookingDate, bookingTime });
const occupyingStatuses = { $nin: ['Cancelled', 'Rejected'] };

export const reserveBookingSeats = async ({ serviceId, bookingDate, bookingTime, seats, capacity }) => {
  const key = slotKey({ serviceId, bookingDate, bookingTime });
  let slot = await BookingSlot.findOne(key);
  if (!slot) {
    const existing = await Booking.aggregate([
      { $match: { ...key, bookingStatus: occupyingStatuses, capacityReleased: { $ne: true } } },
      { $group: { _id: null, seats: { $sum: '$seats' } } },
    ]);
    try {
      slot = await BookingSlot.create({ ...key, capacity, reservedSeats: existing[0]?.seats || 0 });
    } catch (error) {
      if (error.code !== 11000) throw error;
      slot = await BookingSlot.findOne(key);
    }
  }
  if (!slot) throw new Error('Could not reserve this booking slot. Please try again.');

  // Refresh capacity from service settings, then use an atomic conditional increment.
  await BookingSlot.updateOne({ _id: slot._id }, { $set: { capacity } });
  const reserved = await BookingSlot.findOneAndUpdate(
    { _id: slot._id, $expr: { $lte: [{ $add: ['$reservedSeats', seats] }, '$capacity'] } },
    { $inc: { reservedSeats: seats } },
    { returnDocument: 'after' }
  );
  if (!reserved) {
    const remaining = await BookingSlot.findById(slot._id).select('capacity reservedSeats');
    throw Object.assign(new Error(`Only ${Math.max(0, (remaining?.capacity || 0) - (remaining?.reservedSeats || 0))} seat(s) remain for this time.`), { code: 'SEATS_FULL' });
  }
  return reserved;
};

export const releaseBookingSeats = async (bookingId) => {
  const booking = await Booking.findOneAndUpdate(
    { _id: bookingId, capacityReleased: { $ne: true } },
    { $set: { capacityReleased: true } },
    { returnDocument: 'after' }
  );
  if (!booking) return false;
  await BookingSlot.updateOne(
    { ...slotKey(booking), reservedSeats: { $gte: booking.seats } },
    { $inc: { reservedSeats: -booking.seats } }
  );
  return true;
};
