const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// In-memory seat store (for instant testing first)
const seats = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  seat_number: `A${i + 1}`,
  status: 'AVAILABLE', // AVAILABLE, LOCKED, BOOKED
  lockedBy: null,
  lockExpiresAt: null
}));

const activeTimers = new Map();

// Clean expired locks automatically
function cleanExpiredLocks() {
  const now = Date.now();
  for (const seat of seats) {
    if (seat.status === 'LOCKED' && seat.lockExpiresAt && seat.lockExpiresAt <= now) {
      seat.status = 'AVAILABLE';
      seat.lockedBy = null;
      seat.lockExpiresAt = null;
    }
  }
}

// Get all seats
app.get('/api/seats', (req, res) => {
  cleanExpiredLocks();
  res.json(seats);
});

// Lock a seat for 5 minutes (300 seconds)
app.post('/api/seats/:id/lock', (req, res) => {
  cleanExpiredLocks();
  const seatId = Number(req.params.id);
  const { userId } = req.body;

  if (!userId) {
    return res.status(400).json({ message: 'userId is required' });
  }

  const seat = seats.find((s) => s.id === seatId);
  if (!seat) {
    return res.status(404).json({ message: 'Seat not found' });
  }

  if (seat.status === 'BOOKED') {
    return res.status(409).json({ message: 'Seat already booked!' });
  }

  if (seat.status === 'LOCKED' && seat.lockedBy !== userId) {
    return res.status(409).json({ message: 'Seat is currently locked by another user!' });
  }

  const lockDurationMs = 5 * 60 * 1000;
  seat.status = 'LOCKED';
  seat.lockedBy = userId;
  seat.lockExpiresAt = Date.now() + lockDurationMs;

  if (activeTimers.has(seatId)) {
    clearTimeout(activeTimers.get(seatId));
  }

  const timer = setTimeout(() => {
    if (seat.status === 'LOCKED' && seat.lockedBy === userId) {
      seat.status = 'AVAILABLE';
      seat.lockedBy = null;
      seat.lockExpiresAt = null;
    }
  }, lockDurationMs);

  activeTimers.set(seatId, timer);

  res.json({
    message: 'Seat locked for 5 minutes',
    seat
  });
});

// Confirm booking
app.post('/api/bookings/confirm', (req, res) => {
  cleanExpiredLocks();
  const { seatId, userId } = req.body;
  const seat = seats.find((s) => s.id === Number(seatId));

  if (!seat) {
    return res.status(404).json({ message: 'Seat not found' });
  }

  if (seat.status === 'BOOKED') {
    return res.status(409).json({ message: 'Seat already booked!' });
  }

  if (seat.status !== 'LOCKED' || seat.lockedBy !== userId) {
    return res.status(403).json({ message: 'Lock expired or owned by another user!' });
  }

  if (activeTimers.has(seat.id)) {
    clearTimeout(activeTimers.get(seat.id));
    activeTimers.delete(seat.id);
  }

  seat.status = 'BOOKED';
  seat.lockedBy = null;
  seat.lockExpiresAt = null;

  res.json({
    message: 'Booking Confirmed!',
    bookingId: `BKG-${Date.now()}-${seat.id}`,
    seat
  });
});

// Release lock (payment failed / cancelled)
app.post('/api/bookings/release', (req, res) => {
  const { seatId, userId } = req.body;
  const seat = seats.find((s) => s.id === Number(seatId));

  if (seat && seat.status === 'LOCKED' && seat.lockedBy === userId) {
    if (activeTimers.has(seat.id)) {
      clearTimeout(activeTimers.get(seat.id));
      activeTimers.delete(seat.id);
    }
    seat.status = 'AVAILABLE';
    seat.lockedBy = null;
    seat.lockExpiresAt = null;
  }

  res.json({ message: 'Lock released' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});
