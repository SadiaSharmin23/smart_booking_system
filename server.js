import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import cors from 'cors';
import dns from 'node:dns';
import bcrypt from 'bcryptjs';
import Service from './models/Service.js';
import Booking from './models/Booking.js';
import PaymentSession from './models/PaymentSession.js';
import User from './models/User.js';
import Availability from './models/Availability.js';
import authRouter from './routes/auth.js';
import paymentsRouter, { expirePendingPaymentSessions } from './routes/payments.js';
import availabilityRouter from './routes/availability.js';
import { authenticate, requireAdmin } from './middleware/auth.js';
import { notifyBookingEvent } from './services/notificationService.js';
import { reserveBookingSeats, releaseBookingSeats } from './services/bookingCapacity.js';
import { INITIAL_SERVICES } from './src/data/adminData.js';

dotenv.config();

// Use public DNS servers so mongodb+srv SRV lookups don't fail on restrictive local/ISP DNS
dns.setServers(['8.8.8.8', '1.1.1.1']);

const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use('/api/payments/stripe/webhook', express.raw({ type: 'application/json' }));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use((req, res, next) => {
  req.body ??= {};
  next();
});

/**
 * Ensures at least one admin user exists so the Admin Dashboard can log in via JWT.
 */
const ensureDefaultAdmin = async () => {
  try {
    const adminEmail = (process.env.ADMIN_EMAIL || 'admin@smartbooking.com').toLowerCase().trim();
    const existingAdmin = await User.findOne({ email: adminEmail });
    if (!existingAdmin) {
      const adminPassword = process.env.ADMIN_PASSWORD;
      if (!adminPassword || adminPassword.length < 12) {
        console.error('Admin account was not seeded: set ADMIN_PASSWORD to a unique password of at least 12 characters.');
        return;
      }
      const hashedPassword = await bcrypt.hash(adminPassword, 10);
      await User.create({
        name: 'System Admin',
        email: adminEmail,
        password: hashedPassword,
        role: 'admin',
      });
      console.log(`Seeded default admin account (${adminEmail})`);
    }
  } catch (error) {
    console.error('Error seeding default admin:', error.message);
  }
};

const ensureDefaultServices = async () => {
  try {
    if (await Service.countDocuments() > 0) return;
    const seedServices = INITIAL_SERVICES.map((service) => ({
      name: service.name,
      category: service.category,
      price: String(service.price),
      availableSeats: String(service.availableSeats || 20),
      location: service.location,
      duration: service.duration,
      imageUrl: service.imageUrl,
      shortDescription: service.shortDescription,
      status: service.status || 'Active',
      isFeatured: Boolean(service.isFeatured),
      createdAt: service.createdAt ? new Date(service.createdAt) : new Date(),
    }));
    await Service.insertMany(seedServices, { ordered: false });
    console.log(`Seeded ${seedServices.length} default services`);
  } catch (error) {
    console.error('Error seeding default services:', error.message);
  }
};

// Establish database connection outside test mode (tests manage their own connection)
if (process.env.NODE_ENV !== 'test') {
  const uri = process.env.MONGODB_URI;
  mongoose
    .connect(uri, { dbName: 'smart_booking' })
    .then(async () => {
      console.log('Successfully connected to MongoDB!');
      await ensureDefaultServices();
      await ensureDefaultAdmin();
      const paymentExpiryTimer = setInterval(() => {
        expirePendingPaymentSessions().catch((error) => console.error('Payment expiry sweep failed:', error.message));
      }, 60_000);
      paymentExpiryTimer.unref?.();
    })
    .catch((error) => {
      console.error('Error connecting to MongoDB:', error.message);
    });
}

// Root route for server health check
app.get('/', (req, res) => {
  res.send('Smart Booking API is running!');
});

// Auth & Payment routes
app.use('/api/auth', authRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/services', availabilityRouter);

// API Routes (all six endpoints protected by JWT authentication & authorization)
app.post('/api/services', authenticate, requireAdmin, async (req, res) => {
  try {
    const newService = new Service(req.body);
    const savedService = await newService.save();
    res.status(201).json(savedService);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/services', authenticate, async (req, res) => {
  try {
    const services = await Service.find().sort({ createdAt: -1 });
    res.json(services);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/services/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const updated = await Service.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after', runValidators: true });
    if (!updated) return res.status(404).json({ error: 'Service not found.' });
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error.message || 'Could not update service.' });
  }
});

app.delete('/api/services/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const deleted = await Service.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Service not found' });
    }
    res.json({ message: 'Service deleted successfully', id: req.params.id });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/bookings', authenticate, async (req, res) => {
  try {
    const { serviceId, serviceName, bookingDate, bookingTime } = req.body;
    const seats = Number(req.body.seats);
    if (!serviceId || !bookingDate || !bookingTime || !Number.isInteger(seats) || seats < 1) {
      return res.status(400).json({ error: 'A service, date, time, and valid seat count are required.' });
    }

    const targetDate = new Date(`${bookingDate}T00:00:00.000Z`);
    if (Number.isNaN(targetDate.getTime())) {
      return res.status(400).json({ error: 'Invalid booking date.' });
    }

    const serviceFilter = mongoose.Types.ObjectId.isValid(serviceId)
      ? { _id: serviceId }
      : { name: serviceName || serviceId };
    const service = await Service.findOne(serviceFilter);
    if (!service) return res.status(404).json({ error: 'Service not found.' });
    if (service.status === 'Inactive') return res.status(409).json({ error: 'This service is not currently available.' });

    const blocked = await Availability.findOne({
      serviceId: service._id.toString(),
      startDate: { $lte: targetDate },
      endDate: { $gte: targetDate },
    });
    if (blocked) {
      return res.status(409).json({
        error: `This date is unavailable (${blocked.reason || 'Blocked by Admin'}).`,
      });
    }

    const unitPrice = Number(service.price);
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      return res.status(409).json({ error: 'This service does not have a valid price.' });
    }

    const slotCapacity = Math.max(0, Number.parseInt(service.availableSeats, 10) || 0);
    await reserveBookingSeats({ serviceId: service._id.toString(), bookingDate, bookingTime, seats, capacity: slotCapacity });
    const newBooking = new Booking({
      userId: req.user.id,
      customerName: String(req.body.customerName || req.user.name || '').trim(),
      customerEmail: String(req.body.customerEmail || req.user.email || '').trim().toLowerCase(),
      customerPhone: req.body.customerPhone,
      serviceId: service._id.toString(),
      serviceName: service.name,
      serviceLocation: service.location || '',
      serviceContactPhone: service.contactPhone || '',
      serviceContactEmail: service.contactEmail || '',
      bookingDate,
      bookingTime,
      seats,
      totalPrice: unitPrice * seats,
      paymentMethod: ['Card', 'Stripe', 'SSLCommerz', 'bKash', 'Nagad'].includes(req.body.paymentMethod)
        ? req.body.paymentMethod
        : 'Card',
      paymentStatus: 'Pending',
      bookingStatus: 'Pending',
      createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
    });
    let savedBooking;
    try {
      savedBooking = await newBooking.save();
    } catch (saveError) {
      const { default: BookingSlot } = await import('./models/BookingSlot.js');
      await BookingSlot.updateOne({ serviceId: service._id.toString(), bookingDate, bookingTime, reservedSeats: { $gte: seats } }, { $inc: { reservedSeats: -seats } });
      throw saveError;
    }
    await notifyBookingEvent('created', savedBooking);
    res.status(201).json(savedBooking);
  } catch (error) {
    res.status(error.code === 'SEATS_FULL' ? 409 : 500).json({ error: error.message });
  }
});

app.get('/api/bookings', authenticate, async (req, res) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { userId: req.user.id };
    const bookings = await Booking.find(filter).sort({ createdAt: -1 });
    res.json(bookings);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/bookings/:id/status', authenticate, requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    const allowedStatuses = ['Pending', 'Approved', 'Confirmed', 'Rejected', 'Cancelled', 'Completed'];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid booking status.' });
    }

    const existingBooking = await Booking.findById(req.params.id);
    if (!existingBooking) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    if (['approved', 'confirmed'].includes(String(status).toLowerCase()) && existingBooking.paymentStatus !== 'Paid') {
      return res.status(409).json({ error: 'Payment must be completed before approving this booking.' });
    }

    const statusUpdate = { bookingStatus: status };
    if (status === 'Cancelled') {
      statusUpdate.cancelledAt = new Date();
      statusUpdate.cancelledBy = 'Admin';
      statusUpdate.cancellationReason = String(req.body.reason || 'Cancelled by admin').slice(0, 300);
      statusUpdate.refundStatus = existingBooking.paymentStatus === 'Paid' ? 'NotRefunded' : 'NotApplicable';
    }
    if (status === 'Rejected') {
      statusUpdate.rejectedAt = new Date();
      statusUpdate.cancelledAt = new Date();
      statusUpdate.cancelledBy = 'Admin';
      statusUpdate.cancellationReason = String(req.body.reason || 'Rejected by admin').slice(0, 300);
      statusUpdate.refundStatus = existingBooking.paymentStatus === 'Paid' ? 'NotRefunded' : 'NotApplicable';
    }
    if (['Approved', 'Confirmed'].includes(status)) statusUpdate.approvedAt = existingBooking.approvedAt || new Date();

    const updatedBooking = await Booking.findByIdAndUpdate(
      req.params.id,
      statusUpdate,
      { returnDocument: 'after', runValidators: true }
    );
    if (!updatedBooking) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    if (['Cancelled', 'Rejected'].includes(status)) await releaseBookingSeats(updatedBooking._id);
    if (['Cancelled', 'Rejected'].includes(status)) {
      await PaymentSession.updateMany({ bookingId: updatedBooking._id, status: 'Pending' }, { status: 'Cancelled' });
    }

    const normalizedStatus = String(status).toLowerCase();
    const previousStatus = String(existingBooking.bookingStatus || '').toLowerCase();
    const wasApproved = ['approved', 'confirmed'].includes(previousStatus);
    const wasRejected = ['rejected', 'cancelled'].includes(previousStatus);
    if (!wasApproved && (normalizedStatus === 'approved' || normalizedStatus === 'confirmed')) {
      await notifyBookingEvent('approved', updatedBooking);
    } else if (normalizedStatus === 'cancelled' && previousStatus !== 'cancelled') {
      await notifyBookingEvent('cancelled', updatedBooking);
    } else if (!wasRejected && normalizedStatus === 'rejected') {
      await notifyBookingEvent('rejected', updatedBooking);
    }

    res.json(updatedBooking);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/bookings/:id/cancel', authenticate, async (req, res) => {
  try {
    const booking = await Booking.findOne({ _id: req.params.id, userId: req.user.id });
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    if (['Cancelled', 'Rejected', 'Completed'].includes(booking.bookingStatus)) {
      return res.status(409).json({ error: `This booking is already ${booking.bookingStatus.toLowerCase()}.` });
    }

    const cancelledBooking = await Booking.findOneAndUpdate(
      { _id: booking._id, userId: req.user.id, bookingStatus: { $nin: ['Cancelled', 'Rejected', 'Completed'] } },
      {
        bookingStatus: 'Cancelled',
        cancelledAt: new Date(),
        cancelledBy: 'Customer',
        cancellationReason: String(req.body.reason || 'Cancelled by customer').slice(0, 300),
        refundStatus: booking.paymentStatus === 'Paid' ? 'NotRefunded' : 'NotApplicable',
      },
      { returnDocument: 'after', runValidators: true }
    );
    if (!cancelledBooking) return res.status(409).json({ error: 'This booking can no longer be cancelled.' });

    await releaseBookingSeats(cancelledBooking._id);
    await PaymentSession.updateMany({ bookingId: cancelledBooking._id, status: 'Pending' }, { status: 'Cancelled' });

    await notifyBookingEvent('cancelled', cancelledBooking);
    return res.json(cancelledBooking);
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Could not cancel this booking.' });
  }
});

app.put('/api/bookings/:id/refund-status', authenticate, requireAdmin, async (req, res) => {
  try {
    const allowed = ['NotRefunded', 'RefundPending', 'Refunded', 'RefundFailed'];
    const { refundStatus, refundReference = '' } = req.body;
    if (!allowed.includes(refundStatus)) return res.status(400).json({ error: 'Invalid refund status.' });
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    if (booking.paymentStatus !== 'Paid' && booking.paymentStatus !== 'Refunded') {
      return res.status(409).json({ error: 'Only paid bookings can have a refund record.' });
    }
    if (!['Cancelled', 'Rejected'].includes(booking.bookingStatus)) {
      return res.status(409).json({ error: 'Cancel or reject the booking before recording a refund.' });
    }
    booking.refundStatus = refundStatus;
    booking.refundUpdatedAt = new Date();
    booking.refundUpdatedBy = req.user.email || 'Admin';
    booking.refundReference = String(refundReference).slice(0, 120);
    if (refundStatus === 'Refunded') booking.paymentStatus = 'Refunded';
    await booking.save();
    res.json(booking);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Could not update refund status.' });
  }
});

app.delete('/api/bookings/:id', authenticate, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const isOwner = booking.userId && booking.userId.toString() === req.user.id;
    if (req.user.role !== 'admin' && !isOwner) {
      return res.status(403).json({ error: 'Not authorized to delete this booking' });
    }
    if (req.user.role !== 'admin' && booking.paymentStatus === 'Paid') {
      return res.status(409).json({ error: 'Paid bookings must be cancelled so the payment and cancellation record are retained.' });
    }

    await releaseBookingSeats(booking._id);
    await PaymentSession.updateMany({ bookingId: booking._id, status: 'Pending' }, { status: 'Cancelled' });
    await Booking.findByIdAndDelete(req.params.id);
    res.json({ message: 'Booking deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Start the server
if (process.env.NODE_ENV !== 'test') {
  app.listen(port, () => {
    console.log(`Server is running on port ${port}`);
  });
}

export default app;
