import express from 'express';
import Availability from '../models/Availability.js';
import Booking from '../models/Booking.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

/**
 * GET /api/services/:id/availability
 * Returns blackout/blocked date ranges and active booked dates for a service.
 */
router.get('/:id/availability', async (req, res) => {
  try {
    const { id } = req.params;
    const { startDate, endDate } = req.query;

    const query = { serviceId: id };
    const bookingQuery = {
      serviceId: id,
      bookingStatus: { $nin: ['Cancelled', 'Rejected'] },
    };
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
        return res.status(400).json({ error: 'A valid startDate and endDate range is required.' });
      }
      query.startDate = { $lte: end };
      query.endDate = { $gte: start };
      bookingQuery.bookingDate = { $gte: startDate, $lte: endDate };
    }

    const blackoutDates = await Availability.find(query).sort({ startDate: 1 });
    const activeBookings = await Booking.find(bookingQuery)
      .select('bookingDate bookingTime bookingStatus seats');

    res.json({
      serviceId: id,
      blackoutDates,
      activeBookings,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch availability', details: err.message });
  }
});

/**
 * POST /api/services/:id/availability/block
 * Blocks a date range for a service after checking for overlapping blackout dates.
 */
router.post('/:id/availability/block', authenticate, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { startDate, endDate, reason } = req.body;

    if (!startDate || !endDate) {
      return res.status(400).json({ error: 'startDate and endDate are required.' });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return res.status(400).json({ error: 'Invalid date format.' });
    }

    if (start > end) {
      return res.status(400).json({ error: 'startDate must be before or equal to endDate.' });
    }

    // Check for overlapping blackout ranges
    const overlapping = await Availability.findOne({
      serviceId: id,
      startDate: { $lte: end },
      endDate: { $gte: start },
    });

    if (overlapping) {
      return res.status(409).json({
        error: 'Date range overlaps with an existing blackout period.',
        overlapping,
      });
    }

    const block = await Availability.create({
      serviceId: id,
      startDate: start,
      endDate: end,
      reason: reason || 'Blocked by Admin',
      isBlackout: true,
      createdBy: req.user?.id,
    });

    res.status(201).json(block);
  } catch (err) {
    res.status(500).json({ error: 'Failed to block dates', details: err.message });
  }
});

/**
 * DELETE /api/services/:id/availability/block/:blockId
 * Removes a blackout date range.
 */
router.delete('/:id/availability/block/:blockId', authenticate, requireAdmin, async (req, res) => {
  try {
    const { id, blockId } = req.params;
    const deleted = await Availability.findOneAndDelete({ _id: blockId, serviceId: id });
    if (!deleted) {
      return res.status(404).json({ error: 'Blackout period not found.' });
    }
    res.json({ message: 'Blackout period removed.', id: blockId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to remove blackout period', details: err.message });
  }
});

export default router;
