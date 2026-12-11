import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import cors from 'cors';
import dns from 'node:dns';
import bcrypt from 'bcryptjs';
import Service from './models/Service.js';
import Booking from './models/Booking.js';
import User from './models/User.js';
import Availability from './models/Availability.js';
import authRouter from './routes/auth.js';
import paymentsRouter from './routes/payments.js';
import availabilityRouter from './routes/availability.js';
import { authenticate, requireAdmin } from './middleware/auth.js';
import { notifyBookingEvent } from './services/notificationService.js';

dotenv.config();

// Use public DNS servers so mongodb+srv SRV lookups don't fail on restrictive local/ISP DNS
dns.setServers(['8.8.8.8', '1.1.1.1']);

const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

/**
 * Ensures at least one admin user exists so the Admin Dashboard can log in via JWT.
 */
const ensureDefaultAdmin = async () => {
  try {
    const adminEmail = (process.env.ADMIN_EMAIL || 'admin@smartbooking.com').toLowerCase().trim();
    const existingAdmin = await User.findOne({ email: adminEmail });
    if (!existingAdmin) {
      const adminPassword = process.env.ADMIN_PASSWORD || 'booking123';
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

// Establish database connection outside test mode (tests manage their own connection)
if (process.env.NODE_ENV !== 'test') {
  const uri = process.env.MONGODB_URI;
  mongoose
    .connect(uri, { dbName: 'smart_booking' })
    .then(async () => {
      console.log('Successfully connected to MongoDB!');
      await ensureDefaultAdmin();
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

app.get('/api/services', async (req, res) => {
  try {
    const services = await Service.find().sort({ createdAt: -1 });
    res.json(services);
  } catch (error) {
    res.status(500).json({ error: error.message });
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
    const { serviceId, bookingDate } = req.body;
    if (serviceId && bookingDate) {
      const targetDate = new Date(bookingDate);
      if (!Number.isNaN(targetDate.getTime())) {
        const blocked = await Availability.findOne({
          serviceId,
          startDate: { $lte: targetDate },
          endDate: { $gte: targetDate },
        });
        if (blocked) {
          return res.status(409).json({
            error: `This date is unavailable (${blocked.reason || 'Blocked by Admin'}).`,
          });
        }
      }
    }

    const newBooking = new Booking({
      ...req.body,
      userId: req.user.id,
    });
    const savedBooking = await newBooking.save();
    await notifyBookingEvent('created', savedBooking);
    res.status(201).json(savedBooking);
  } catch (error) {
    res.status(500).json({ error: error.message });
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
    const updatedBooking = await Booking.findByIdAndUpdate(
      req.params.id,
      { bookingStatus: status },
      { new: true }
    );
    if (!updatedBooking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const normalizedStatus = String(status || '').toLowerCase();
    if (normalizedStatus === 'approved' || normalizedStatus === 'confirmed') {
      await notifyBookingEvent('approved', updatedBooking);
    } else if (normalizedStatus === 'rejected' || normalizedStatus === 'cancelled') {
      await notifyBookingEvent('rejected', updatedBooking);
    }

    res.json(updatedBooking);
  } catch (error) {
    res.status(500).json({ error: error.message });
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
