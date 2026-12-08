import { useEffect, useState } from "react";
import axios from "axios";

const API_URL =
  import.meta.env.VITE_API_URL || "https://flash-sale-ticket-engine.onrender.com";

export default function App() {
  const [userId] = useState(
    () => "user-" + Math.floor(1000 + Math.random() * 9000)
  );
  const [seats, setSeats] = useState([]);
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [message, setMessage] = useState("");
  const [bookingId, setBookingId] = useState("");

  const fetchSeats = async () => {
    try {
      const res = await axios.get(`${API_URL}/api/seats`);
      setSeats(res.data);
    } catch {
      setMessage("Backend server connect avvaledhu. Konchem sepu aagi refresh cheyandi.");
    }
  };

  useEffect(() => {
    fetchSeats();
    const interval = setInterval(fetchSeats, 2000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setSelectedSeat(null);
          setMessage("Lock time over! Seat released.");
          fetchSeats();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const handleLockSeat = async (seat) => {
    setMessage("");
    setBookingId("");
    try {
      const res = await axios.post(`${API_URL}/api/seats/${seat.id}/lock`, {
        userId,
      });
      setSelectedSeat(res.data.seat);
      setSecondsLeft(300);
      setMessage(`Seat ${seat.seat_number} locked for 5 minutes!`);
      fetchSeats();
    } catch (err) {
      setMessage(err.response?.data?.message || "Could not lock seat");
      fetchSeats();
    }
  };

  const handleConfirmPayment = async () => {
    if (!selectedSeat) return;
    try {
      const res = await axios.post(`${API_URL}/api/bookings/confirm`, {
        seatId: selectedSeat.id,
        userId,
      });
      setBookingId(res.data.bookingId);
      setMessage(`Booked Seat ${selectedSeat.seat_number} successfully!`);
      setSelectedSeat(null);
      setSecondsLeft(0);
      fetchSeats();
    } catch (err) {
      setMessage(err.response?.data?.message || "Booking failed");
      fetchSeats();
    }
  };

  const handleCancelOrFail = async () => {
    if (!selectedSeat) return;
    await axios.post(`${API_URL}/api/bookings/release`, {
      seatId: selectedSeat.id,
      userId,
    });
    setMessage(`Payment failed/cancelled. Seat ${selectedSeat.seat_number} unlocked.`);
    setSelectedSeat(null);
    setSecondsLeft(0);
    fetchSeats();
  };

  const getSeatColor = (seat) => {
    if (seat.status === "BOOKED") return "#ef4444";
    if (seat.status === "LOCKED") return "#f59e0b";
    return "#22c55e";
  };

  const formatTime = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

  return (
    <div style={{ maxWidth: 720, margin: "30px auto", fontFamily: "sans-serif", padding: 16 }}>
      <h2>Flash-Sale Ticket Booking Engine</h2>
      <p>
        Your User ID: <strong>{userId}</strong>
      </p>

      <div style={{ display: "flex", gap: 16, marginBottom: 16 }}>
        <span>🟢 Available</span>
        <span>🟡 Locked (5 min)</span>
        <span>🔴 Booked</span>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(5, 1fr)",
          gap: 12,
          marginBottom: 24,
        }}
      >
        {seats.map((seat) => (
          <button
            key={seat.id}
            onClick={() => handleLockSeat(seat)}
            disabled={seat.status === "BOOKED"}
            style={{
              padding: "16px 8px",
              borderRadius: 8,
              border: "none",
              color: "#fff",
              fontWeight: "bold",
              cursor: seat.status === "BOOKED" ? "not-allowed" : "pointer",
              backgroundColor: getSeatColor(seat),
            }}
          >
            <div>{seat.seat_number}</div>
            <small>{seat.status}</small>
          </button>
        ))}
      </div>

      {selectedSeat && (
        <div
          style={{
            border: "1px solid #d1d5db",
            borderRadius: 10,
            padding: 16,
            background: "#f9fafb",
            color: "#111827",
          }}
        >
          <h3>
            Selected Seat: {selectedSeat.seat_number} | Timer: {formatTime(secondsLeft)}
          </h3>
          <div style={{ display: "flex", gap: 12 }}>
            <button
              onClick={handleConfirmPayment}
              style={{
                padding: "10px 16px",
                background: "#16a34a",
                color: "#fff",
                border: "none",
                borderRadius: 6,
              }}
            >
              Pay Now (Confirm)
            </button>
            <button
              onClick={handleCancelOrFail}
              style={{
                padding: "10px 16px",
                background: "#dc2626",
                color: "#fff",
                border: "none",
                borderRadius: 6,
              }}
            >
              Simulate Fail / Cancel
            </button>
          </div>
        </div>
      )}

      {message && <p style={{ marginTop: 16, fontWeight: "bold" }}>{message}</p>}
      {bookingId && (
        <p>
          Booking ID: <code>{bookingId}</code>
        </p>
      )}
    </div>
  );
}
