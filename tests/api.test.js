import { jest } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret';

const { default: app } = await import('../server.js');
const { default: Service } = await import('../models/Service.js');
const { default: Booking } = await import('../models/Booking.js');
const { default: Availability } = await import('../models/Availability.js');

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

  // 1. GET /api/services
  describe('GET /api/services', () => {
    it('returns 200 and list of services on success', async () => {
      const mockServices = [{ _id: 's1', name: 'Swadesh Restaurant', category: 'Restaurant' }];
      jest.spyOn(Service, 'find').mockReturnValue({
        sort: jest.fn().mockResolvedValue(mockServices),
      });

      const res = await request(app).get('/api/services');
      expect(res.statusCode).toBe(200);
      expect(res.body).toEqual(mockServices);
    });

    it('returns 500 when database query fails', async () => {
      jest.spyOn(Service, 'find').mockReturnValue({
        sort: jest.fn().mockRejectedValue(new Error('DB connection error')),
      });

      const res = await request(app).get('/api/services');
      expect(res.statusCode).toBe(500);
      expect(res.body.error).toBe('DB connection error');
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
      jest.spyOn(Availability, 'findOne').mockResolvedValue(null);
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
    });

    it('returns 409 when booking date falls in a blackout period', async () => {
      jest.spyOn(Availability, 'findOne').mockResolvedValue({ reason: 'Holiday' });

      const res = await request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          serviceId: 'SRV-104',
          bookingDate: '2026-12-25',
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
});
