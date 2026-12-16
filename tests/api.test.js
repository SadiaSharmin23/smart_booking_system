import { jest } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

process.env.NODE_ENV = 'test';
process.env.PAYMENT_MODE = 'demo';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret';

const notificationEventSpy = jest.fn(async () => ({ email: { sent: true }, sms: { sent: true } }));
jest.unstable_mockModule('../services/notificationService.js', () => ({
  notifyBookingEvent: notificationEventSpy,
}));

const { default: app } = await import('../server.js');
const { default: Service } = await import('../models/Service.js');
const { default: Booking } = await import('../models/Booking.js');
const { default: Availability } = await import('../models/Availability.js');
const { default: PaymentSession } = await import('../models/PaymentSession.js');
const { default: BookingSlot } = await import('../models/BookingSlot.js');

const userToken = jwt.sign(
  { id: '507f1f77bcf86cd799439011', email: 'user@example.com', role: 'user' },
  process.env.JWT_SECRET
);

const otherUserToken = jwt.sign(
  { id: '507f1f77bcf86cd799439099', email: 'other@example.com', role: 'user' },
  process.env.JWT_SECRET
);

const adminToken = jwt.sign(
  { id: '507f1f77bcf86cd799439012', email: 'admin@smartbooking.com', role: 'admin' },
  process.env.JWT_SECRET
);

describe('Smart Booking System API Integration Tests', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  beforeEach(() => {
    notificationEventSpy.mockClear();
  });

  describe('Hosted demo checkout', () => {
    it('creates an owner-scoped checkout session', async () => {
      const booking = {
        _id: '507f1f77bcf86cd799439020',
        paymentStatus: 'Pending',
        totalPrice: 998,
        save: jest.fn().mockResolvedValue(true),
      };
      jest.spyOn(Booking, 'findOne').mockResolvedValue(booking);
      jest.spyOn(PaymentSession, 'updateMany').mockResolvedValue({ modifiedCount: 0 });
      jest.spyOn(PaymentSession, 'create').mockImplementation(async (session) => session);

      const res = await request(app)
        .post('/api/payments/create-intent')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ bookingId: booking._id, gateway: 'Stripe', channel: 'Card' });

      expect(res.statusCode).toBe(201);
      expect(res.body.mode).toBe('demo');
      expect(res.body.transactionId).toMatch(/^demo_/);
      expect(PaymentSession.create).toHaveBeenCalledWith(expect.objectContaining({
        bookingId: booking._id,
        userId: '507f1f77bcf86cd799439011',
        amount: 998,
        gateway: 'Stripe',
        channel: 'Card',
      }));
      expect(booking.paymentMethod).toBe('Sandbox');
    });

    it('marks only the signed-in owner’s demo booking as sandbox-paid', async () => {
      const session = {
        sessionId: 'demo_test_session',
        bookingId: '507f1f77bcf86cd799439021',
        userId: '507f1f77bcf86cd799439011',
        gateway: 'SSLCommerz',
        channel: 'bKash',
        status: 'Pending',
        otpVerifiedAt: new Date(),
        amount: 998,
        expiresAt: new Date(Date.now() + 60_000),
        save: jest.fn().mockResolvedValue(true),
      };
      const booking = {
        _id: session.bookingId,
        transactionId: session.sessionId,
        totalPrice: 998,
        paymentStatus: 'Pending',
      };
      jest.spyOn(PaymentSession, 'findOne').mockResolvedValue(session);
      jest.spyOn(Booking, 'findOne').mockResolvedValue(booking);
      jest.spyOn(Booking, 'findOneAndUpdate').mockResolvedValue({ ...booking, paymentStatus: 'Paid', paymentMethod: 'bKash' });

      const res = await request(app)
        .post('/api/payments/confirm-demo')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ sessionId: session.sessionId });

      expect(res.statusCode).toBe(200);
      expect(res.body.demo).toBe(true);
      expect(res.body.booking.paymentMethod).toBe('bKash');
      expect(session.status).toBe('Paid');
      expect(Booking.findOneAndUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ transactionId: session.sessionId, userId: '507f1f77bcf86cd799439011' }),
        expect.objectContaining({ paymentMethod: 'bKash', paymentStatus: 'Paid' }),
        expect.objectContaining({ returnDocument: 'after' })
      );
    });
  });

  describe('GET /api/services/:id/availability', () => {
    it('returns blackout periods and non-cancelled bookings using booking schema fields', async () => {
      const blackoutDates = [{ serviceId: 'SRV-104', reason: 'Holiday' }];
      const activeBookings = [{ bookingDate: '2026-12-20', bookingTime: '06:00 PM', bookingStatus: 'Pending' }];
      jest.spyOn(Availability, 'find').mockReturnValue({
        sort: jest.fn().mockResolvedValue(blackoutDates),
      });
      jest.spyOn(Booking, 'find').mockReturnValue({
        select: jest.fn().mockResolvedValue(activeBookings),
      });

      const res = await request(app).get('/api/services/SRV-104/availability');

      expect(res.statusCode).toBe(200);
      expect(res.body.blackoutDates).toEqual(blackoutDates);
      expect(res.body.activeBookings).toEqual(activeBookings);
      expect(Booking.find).toHaveBeenCalledWith({
        serviceId: 'SRV-104',
        bookingStatus: { $nin: ['Cancelled', 'Rejected'] },
      });
    });

    it('rejects an invalid date range', async () => {
      const res = await request(app).get('/api/services/SRV-104/availability?startDate=bad&endDate=2026-12-22');
      expect(res.statusCode).toBe(400);
    });
  });

  // 1. GET /api/services
  describe('GET /api/services', () => {
    it('returns 200 and list of services on success', async () => {
      const mockServices = [{ _id: 's1', name: 'Swadesh Restaurant', category: 'Restaurant' }];
      jest.spyOn(Service, 'find').mockReturnValue({
        sort: jest.fn().mockResolvedValue(mockServices),
      });

      const res = await request(app)
        .get('/api/services')
        .set('Authorization', `Bearer ${userToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body).toEqual(mockServices);
    });

    it('returns 500 when database query fails', async () => {
      jest.spyOn(Service, 'find').mockReturnValue({
        sort: jest.fn().mockRejectedValue(new Error('DB connection error')),
      });

      const res = await request(app)
        .get('/api/services')
        .set('Authorization', `Bearer ${userToken}`);
      expect(res.statusCode).toBe(500);
      expect(res.body.error).toBe('DB connection error');
    });

    it('returns 401 when unauthenticated', async () => {
      const res = await request(app).get('/api/services');
      expect(res.statusCode).toBe(401);
    });
  });

  // 2. POST /api/services
  describe('POST /api/services', () => {
    it('returns 201 when admin creates a service', async () => {
      const payload = {
        name: 'SEASONS Grand',
        category: 'Restaurant',
        price: '599',
        location: 'Sylhet',
      };
      jest.spyOn(Service.prototype, 'save').mockResolvedValue({ _id: 's2', ...payload });

      const res = await request(app)
        .post('/api/services')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      expect(res.statusCode).toBe(201);
      expect(res.body.name).toBe('SEASONS Grand');
    });

    it('returns 401 when no auth token is provided', async () => {
      const res = await request(app).post('/api/services').send({ name: 'Test' });
      expect(res.statusCode).toBe(401);
    });

    it('returns 403 when non-admin user tries to create a service', async () => {
      const res = await request(app)
        .post('/api/services')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Test' });

      expect(res.statusCode).toBe(403);
    });
  });

  // 3. GET /api/bookings
  describe('GET /api/bookings', () => {
    it('returns 200 and user bookings when authenticated', async () => {
      const mockBookings = [{ _id: 'b1', serviceName: 'Swadesh Restaurant', bookingStatus: 'Pending' }];
      jest.spyOn(Booking, 'find').mockReturnValue({
        sort: jest.fn().mockResolvedValue(mockBookings),
      });

      const res = await request(app)
        .get('/api/bookings')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body).toEqual(mockBookings);
    });

    it('returns 401 when unauthenticated', async () => {
      const res = await request(app).get('/api/bookings');
      expect(res.statusCode).toBe(401);
    });
  });

  // 4. POST /api/bookings
  describe('POST /api/bookings', () => {
    it('returns 201 when authenticated user books an available date', async () => {
      jest.spyOn(Service, 'findOne').mockResolvedValue({
        _id: '507f1f77bcf86cd799439013',
        name: 'Swadesh Restaurant',
        price: '499',
        availableSeats: '10',
        status: 'Active',
      });
      jest.spyOn(Availability, 'findOne').mockResolvedValue(null);
      jest.spyOn(BookingSlot, 'findOne').mockResolvedValue(null);
      jest.spyOn(Booking, 'aggregate').mockResolvedValue([]);
      jest.spyOn(BookingSlot, 'create').mockResolvedValue({ _id: 'slot1' });
      jest.spyOn(BookingSlot, 'updateOne').mockResolvedValue({ modifiedCount: 1 });
      jest.spyOn(BookingSlot, 'findOneAndUpdate').mockResolvedValue({ reservedSeats: 2 });
      const bookingPayload = {
        customerName: 'Tumpa',
        customerEmail: 'tumpa@gmail.com',
        serviceId: 'SRV-104',
        serviceName: 'Swadesh Restaurant',
        bookingDate: '2026-12-20',
        bookingTime: '06:00 PM',
        seats: 2,
        totalPrice: 998,
      };
      jest.spyOn(Booking.prototype, 'save').mockResolvedValue({
        _id: 'b2',
        ...bookingPayload,
        bookingStatus: 'Pending',
      });

      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send(bookingPayload);

      expect(res.statusCode).toBe(201);
      expect(res.body.serviceName).toBe('Swadesh Restaurant');
      expect(notificationEventSpy).toHaveBeenCalledWith('created', expect.objectContaining({
        serviceName: 'Swadesh Restaurant',
        bookingStatus: 'Pending',
      }));
    });

    it('returns 409 when booking date falls in a blackout period', async () => {
      jest.spyOn(Service, 'findOne').mockResolvedValue({
        _id: '507f1f77bcf86cd799439013',
        name: 'Swadesh Restaurant',
        price: '499',
        status: 'Active',
      });
      jest.spyOn(Availability, 'findOne').mockResolvedValue({ reason: 'Holiday' });

      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          serviceId: 'SRV-104',
          serviceName: 'Swadesh Restaurant',
          bookingDate: '2026-12-25',
          bookingTime: '06:00 PM',
          seats: 1,
        });

      expect(res.statusCode).toBe(409);
      expect(res.body.error).toContain('Holiday');
    });

    it('returns 401 when unauthenticated', async () => {
      const res = await request(app).post('/api/bookings').send({});
      expect(res.statusCode).toBe(401);
    });
  });

  // 5. PUT /api/bookings/:id/status
  describe('PUT /api/bookings/:id/status', () => {
    it('returns 200 when admin updates booking status', async () => {
      const updated = { _id: 'b1', bookingStatus: 'Confirmed' };
      jest.spyOn(Booking, 'findById').mockResolvedValue({ _id: 'b1', bookingStatus: 'Pending', paymentStatus: 'Paid' });
      jest.spyOn(Booking, 'findByIdAndUpdate').mockResolvedValue(updated);

      const res = await request(app)
        .put('/api/bookings/b1/status')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'Confirmed' });

      expect(res.statusCode).toBe(200);
      expect(res.body.bookingStatus).toBe('Confirmed');
    });

    it('returns 403 when non-admin tries to update booking status', async () => {
      const res = await request(app)
        .put('/api/bookings/b1/status')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ status: 'Confirmed' });

      expect(res.statusCode).toBe(403);
    });

    it('returns 404 when booking does not exist', async () => {
      jest.spyOn(Booking, 'findById').mockResolvedValue(null);
      jest.spyOn(Booking, 'findByIdAndUpdate').mockResolvedValue(null);

      const res = await request(app)
        .put('/api/bookings/nonexistent/status')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'Confirmed' });

      expect(res.statusCode).toBe(404);
    });
  });

  // 6. DELETE /api/bookings/:id
  describe('DELETE /api/bookings/:id', () => {
    it('returns 200 when booking owner deletes their booking', async () => {
      jest.spyOn(Booking, 'findById').mockResolvedValue({
        _id: 'b1',
        userId: '507f1f77bcf86cd799439011',
      });
      jest.spyOn(Booking, 'findByIdAndDelete').mockResolvedValue({ _id: 'b1' });
      jest.spyOn(Booking, 'findOneAndUpdate').mockResolvedValue(null);
      jest.spyOn(PaymentSession, 'updateMany').mockResolvedValue({ modifiedCount: 0 });

      const res = await request(app)
        .delete('/api/bookings/b1')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.message).toBe('Booking deleted successfully');
    });

    it('returns 403 when another user tries to delete someone else booking', async () => {
      jest.spyOn(Booking, 'findById').mockResolvedValue({
        _id: 'b1',
        userId: '507f1f77bcf86cd799439011',
      });

      const res = await request(app)
        .delete('/api/bookings/b1')
        .set('Authorization', `Bearer ${otherUserToken}`);

      expect(res.statusCode).toBe(403);
    });

    it('returns 404 when booking is not found', async () => {
      jest.spyOn(Booking, 'findById').mockResolvedValue(null);

      const res = await request(app)
        .delete('/api/bookings/missing')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toBe(404);
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('keeps a paid booking and records that the customer cancelled without refund', async () => {
      const booking = {
        _id: '507f1f77bcf86cd799439030',
        userId: '507f1f77bcf86cd799439011',
        bookingStatus: 'Approved',
        paymentStatus: 'Paid',
      };
      const cancelled = {
        ...booking,
        bookingStatus: 'Cancelled',
        cancelledBy: 'Customer',
        refundStatus: 'NotRefunded',
      };
      jest.spyOn(Booking, 'findOne').mockResolvedValue(booking);
      jest.spyOn(Booking, 'findOneAndUpdate')
        .mockResolvedValueOnce(cancelled)
        .mockResolvedValueOnce(null);
      jest.spyOn(PaymentSession, 'updateMany').mockResolvedValue({ modifiedCount: 0 });

      const res = await request(app)
        .post(`/api/bookings/${booking._id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.bookingStatus).toBe('Cancelled');
      expect(res.body.paymentStatus).toBe('Paid');
      expect(res.body.cancelledBy).toBe('Customer');
      expect(res.body.refundStatus).toBe('NotRefunded');
    });
  });
});
