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
  const [msgType, setMsgType] = useState("info");
  const [bookingId, setBookingId] = useState("");

  const fetchSeats = async () => {
    try {
      const res = await axios.get(`${API_URL}/api/seats`);
      setSeats(res.data);
    } catch {
      setMsgType("error");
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
          setMsgType("warning");
          setMessage("Lock time expired! Seat released automatically.");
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
      setMsgType("warning");
      setMessage(`Seat ${seat.seat_number} locked for 5 minutes! Complete payment now.`);
      fetchSeats();
    } catch (err) {
      setMsgType("error");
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
      setMsgType("success");
      setMessage(`Confirmed! Seat ${selectedSeat.seat_number} booked successfully.`);
      setSelectedSeat(null);
      setSecondsLeft(0);
      fetchSeats();
    } catch (err) {
      setMsgType("error");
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
    setMsgType("info");
    setMessage(`Payment cancelled. Seat ${selectedSeat.seat_number} unlocked immediately.`);
    setSelectedSeat(null);
    setSecondsLeft(0);
    fetchSeats();
  };

  const getSeatStyle = (seat) => {
    if (seat.status === "BOOKED") {
      return {
        background: "linear-gradient(135deg, #f43f5e, #be123c)",
        boxShadow: "0 4px 15px rgba(244, 63, 94, 0.35)",
        cursor: "not-allowed",
        opacity: 0.85,
      };
    }
    if (seat.status === "LOCKED") {
      return {
        background: "linear-gradient(135deg, #f59e0b, #d97706)",
        boxShadow: "0 4px 15px rgba(245, 158, 11, 0.4)",
        cursor: "pointer",
      };
    }
    return {
      background: "linear-gradient(135deg, #10b981, #059669)",
      boxShadow: "0 4px 15px rgba(16, 185, 129, 0.35)",
      cursor: "pointer",
    };
  };

  const formatTime = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

  const availableCount = seats.filter((s) => s.status === "AVAILABLE").length;
  const lockedCount = seats.filter((s) => s.status === "LOCKED").length;
  const bookedCount = seats.filter((s) => s.status === "BOOKED").length;

  const alertColors = {
    success: { bg: "rgba(16, 185, 129, 0.15)", border: "#10b981", text: "#6ee7b7" },
    warning: { bg: "rgba(245, 158, 11, 0.15)", border: "#f59e0b", text: "#fcd34d" },
    error: { bg: "rgba(244, 63, 94, 0.15)", border: "#f43f5e", text: "#fda4af" },
    info: { bg: "rgba(99, 102, 241, 0.15)", border: "#6366f1", text: "#a5b4fc" },
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "radial-gradient(circle at top, #1e1b4b 0%, #0f172a 55%, #020617 100%)",
        color: "#f8fafc",
        fontFamily: "'Segoe UI', Roboto, sans-serif",
        padding: "28px 16px",
      }}
    >
      <div
        style={{
          maxWidth: 780,
          margin: "0 auto",
          background: "rgba(30, 41, 59, 0.72)",
          backdropFilter: "blur(14px)",
          borderRadius: 20,
          border: "1px solid rgba(148, 163, 184, 0.18)",
          padding: 28,
          boxShadow: "0 20px 50px rgba(0, 0, 0, 0.5)",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            marginBottom: 20,
          }}
        >
          <div>
            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: 1.2,
                textTransform: "uppercase",
                color: "#38bdf8",
              }}
            >
              ⚡ High-Concurrency Redis + PostgreSQL Engine
            </span>
            <h1
              style={{
                margin: "4px 0 0",
                fontSize: 26,
                background: "linear-gradient(90deg, #38bdf8, #a855f7, #f472b6)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              Flash-Sale Ticket Booking
            </h1>
          </div>

          <div
            style={{
              background: "rgba(15, 23, 42, 0.8)",
              border: "1px solid rgba(56, 189, 248, 0.35)",
              padding: "8px 14px",
              borderRadius: 999,
              fontSize: 13,
            }}
          >
            Session ID: <strong style={{ color: "#38bdf8" }}>{userId}</strong>
          </div>
        </div>

        {/* Live Stats Bar */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 12,
            marginBottom: 24,
          }}
        >
          <div
            style={{
              background: "rgba(16, 185, 129, 0.12)",
              border: "1px solid rgba(16, 185, 129, 0.3)",
              borderRadius: 12,
              padding: "10px 14px",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 20, fontWeight: 800, color: "#34d399" }}>
              {availableCount}
            </div>
            <div style={{ fontSize: 12, color: "#cbd5e1" }}>🟢 Available</div>
          </div>

          <div
            style={{
              background: "rgba(245, 158, 11, 0.12)",
              border: "1px solid rgba(245, 158, 11, 0.3)",
              borderRadius: 12,
              padding: "10px 14px",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 20, fontWeight: 800, color: "#fbbf24" }}>
              {lockedCount}
            </div>
            <div style={{ fontSize: 12, color: "#cbd5e1" }}>🟡 Locked (5m TTL)</div>
          </div>

          <div
            style={{
              background: "rgba(244, 63, 94, 0.12)",
              border: "1px solid rgba(244, 63, 94, 0.3)",
              borderRadius: 12,
              padding: "10px 14px",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 20, fontWeight: 800, color: "#fb7185" }}>
              {bookedCount}
            </div>
            <div style={{ fontSize: 12, color: "#cbd5e1" }}>🔴 Booked</div>
          </div>
        </div>

        {/* Arena Screen Indicator */}
        <div style={{ textAlign: "center", marginBottom: 22 }}>
          <div
            style={{
              height: 8,
              width: "75%",
              margin: "0 auto 6px",
              borderRadius: 999,
              background: "linear-gradient(90deg, transparent, #38bdf8, #a855f7, transparent)",
              boxShadow: "0 4px 20px rgba(56, 189, 248, 0.6)",
            }}
          />
          <span style={{ fontSize: 11, letterSpacing: 3, color: "#94a3b8" }}>
            STAGE / ARENA VIEW
          </span>
        </div>

        {/* Seat Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(5, 1fr)",
            gap: 14,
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
                borderRadius: 12,
                border:
                  selectedSeat?.id === seat.id
                    ? "2px solid #ffffff"
                    : "1px solid rgba(255,255,255,0.15)",
                color: "#fff",
                fontWeight: "bold",
                transition: "transform 0.15s ease",
                ...getSeatStyle(seat),
              }}
            >
              <div style={{ fontSize: 16, marginBottom: 4 }}>🎟️ {seat.seat_number}</div>
              <small style={{ fontSize: 11, opacity: 0.92 }}>{seat.status}</small>
            </button>
          ))}
        </div>

        {/* Checkout Card */}
        {selectedSeat && (
          <div
            style={{
              border: "1px solid rgba(168, 85, 247, 0.45)",
              borderRadius: 16,
              padding: 20,
              background: "linear-gradient(135deg, rgba(88, 28, 135, 0.35), rgba(15, 23, 42, 0.9))",
              marginBottom: 16,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
                marginBottom: 14,
              }}
            >
              <h3 style={{ margin: 0, fontSize: 18 }}>
                Reserved Seat:{" "}
                <span style={{ color: "#fbbf24" }}>{selectedSeat.seat_number}</span>
              </h3>
              <span
                style={{
                  background: "rgba(245, 158, 11, 0.2)",
                  border: "1px solid #f59e0b",
                  color: "#fcd34d",
                  padding: "6px 12px",
                  borderRadius: 999,
                  fontWeight: 700,
                  fontSize: 14,
                }}
              >
                ⏱️ Expires in {formatTime(secondsLeft)}
              </span>
            </div>

            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <button
                onClick={handleConfirmPayment}
                style={{
                  padding: "12px 20px",
                  background: "linear-gradient(135deg, #10b981, #059669)",
                  color: "#fff",
                  border: "none",
                  borderRadius: 10,
                  fontWeight: 700,
                  cursor: "pointer",
                  boxShadow: "0 4px 14px rgba(16, 185, 129, 0.4)",
                }}
              >
                ✅ Pay Now (Confirm Booking)
              </button>
              <button
                onClick={handleCancelOrFail}
                style={{
                  padding: "12px 20px",
                  background: "linear-gradient(135deg, #f43f5e, #e11d48)",
                  color: "#fff",
                  border: "none",
                  borderRadius: 10,
                  fontWeight: 700,
                  cursor: "pointer",
                  boxShadow: "0 4px 14px rgba(244, 63, 94, 0.35)",
                }}
              >
                ❌ Simulate Fail / Cancel
              </button>
            </div>
          </div>
        )}

        {/* Status Alert */}
        {message && (
          <div
            style={{
              padding: "12px 16px",
              borderRadius: 12,
              background: alertColors[msgType].bg,
              border: `1px solid ${alertColors[msgType].border}`,
              color: alertColors[msgType].text,
              fontWeight: 600,
              marginTop: 12,
            }}
          >
            {message}
          </div>
        )}

        {/* Booking Receipt */}
        {bookingId && (
          <div
            style={{
              marginTop: 14,
              padding: "14px 16px",
              borderRadius: 12,
              background: "rgba(56, 189, 248, 0.12)",
              border: "1px dashed #38bdf8",
              color: "#e0f2fe",
            }}
          >
            🎫 <strong>E-Ticket Confirmation ID:</strong>{" "}
            <code style={{ color: "#38bdf8", fontSize: 15 }}>{bookingId}</code>
          </div>
        )}
      </div>
    </div>
  );
}
