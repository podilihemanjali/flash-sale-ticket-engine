import { useEffect, useState, useRef } from "react";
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
  const [latestTicket, setLatestTicket] = useState(null);
  const [bookingHistory, setBookingHistory] = useState([]);

  // Concurrency Stress Simulator state
  const [simRunning, setSimRunning] = useState(false);
  const [simResult, setSimResult] = useState(null);
  const [telemetry, setTelemetry] = useState({
    locksAcquired: 0,
    raceBlocked: 0,
    avgLatencyMs: 0,
  });

  // AI Chatbot state
  const [chatOpen, setChatOpen] = useState(true);
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState([
    {
      sender: "ai",
      text: "Hello! I am your AI Ticket Concierge 🤖. Ask me for best seat recommendations, pricing tiers, or how our Redis distributed locking works.",
    },
  ]);
  const chatEndRef = useRef(null);

  const fetchSeats = async () => {
    try {
      const start = performance.now();
      const res = await axios.get(`${API_URL}/api/seats`);
      const latency = Math.round(performance.now() - start);
      setSeats(res.data);
      setTelemetry((prev) => ({ ...prev, avgLatencyMs: latency }));
    } catch {
      setMsgType("error");
      setMessage("Unable to connect to backend server. Please wait a moment and refresh.");
    }
  };

  useEffect(() => {
    fetchSeats();
    const interval = setInterval(fetchSeats, 2500);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setSelectedSeat(null);
          setMsgType("warning");
          setMessage("⏱️ 5-minute Redis TTL expired! Seat released automatically.");
          fetchSeats();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const getSeatPrice = (seatId) => (seatId <= 10 ? 499 : 249);
  const getSeatTier = (seatId) => (seatId <= 10 ? "VIP" : "STD");

  const handleLockSeat = async (seat) => {
    setMessage("");
    try {
      const res = await axios.post(`${API_URL}/api/seats/${seat.id}/lock`, {
        userId,
      });
      setSelectedSeat(res.data.seat);
      setSecondsLeft(300);
      setMsgType("warning");
      setTelemetry((prev) => ({ ...prev, locksAcquired: prev.locksAcquired + 1 }));
      setMessage(
        `🔒 Seat ${seat.seat_number} (${getSeatTier(seat.id)} - ₹${getSeatPrice(
          seat.id
        )}) locked via Redis SET NX EX 300!`
      );
      fetchSeats();
    } catch (err) {
      setMsgType("error");
      setTelemetry((prev) => ({ ...prev, raceBlocked: prev.raceBlocked + 1 }));
      setMessage(err.response?.data?.message || "Seat is already locked by another user!");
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
      const ticket = {
        bookingId: res.data.bookingId,
        seatNumber: selectedSeat.seat_number,
        tier: getSeatTier(selectedSeat.id),
        price: getSeatPrice(selectedSeat.id),
        userId,
        time: new Date().toLocaleTimeString(),
      };
      setLatestTicket(ticket);
      setBookingHistory((prev) => [ticket, ...prev]);
      setMsgType("success");
      setMessage(`✅ ACID Transaction Committed! Seat ${selectedSeat.seat_number} booked.`);
      setSelectedSeat(null);
      setSecondsLeft(0);
      fetchSeats();
    } catch (err) {
      setMsgType("error");
      setMessage(err.response?.data?.message || "Booking confirmation failed.");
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
    setMessage(`↩️ Payment rolled back. Seat ${selectedSeat.seat_number} unlocked immediately.`);
    setSelectedSeat(null);
    setSecondsLeft(0);
    fetchSeats();
  };

  // Simulate 25 Concurrent Users Fighting for the First Available Seat
  const runConcurrencySimulation = async () => {
    const targetSeat = seats.find((s) => s.status === "AVAILABLE");
    if (!targetSeat) {
      setMsgType("error");
      setMessage("No AVAILABLE seats left to run concurrency test!");
      return;
    }

    setSimRunning(true);
    setSimResult(null);
    const totalBots = 25;
    const startTime = performance.now();

    const requests = Array.from({ length: totalBots }, (_, idx) => {
      const botUser = `bot-user-${100 + idx}`;
      return axios
        .post(`${API_URL}/api/seats/${targetSeat.id}/lock`, { userId: botUser })
        .then((res) => ({ status: "WON", user: botUser, data: res.data }))
        .catch((err) => ({
          status: "BLOCKED",
          user: botUser,
          reason: err.response?.data?.message || "Locked",
        }));
    });

    const results = await Promise.all(requests);
    const duration = Math.round(performance.now() - startTime);
    const winner = results.find((r) => r.status === "WON");
    const blockedCount = results.filter((r) => r.status === "BLOCKED").length;

    setTelemetry((prev) => ({
      ...prev,
      locksAcquired: prev.locksAcquired + (winner ? 1 : 0),
      raceBlocked: prev.raceBlocked + blockedCount,
    }));

    setSimResult({
      seatNumber: targetSeat.seat_number,
      totalBots,
      winner: winner ? winner.user : "None",
      blockedCount,
      duration,
    });

    setMsgType("success");
    setMessage(
      `⚡ Flash-Sale Stress Test Complete on ${targetSeat.seat_number}: 1 Winner (${
        winner?.user || "N/A"
      }), ${blockedCount} Race Conditions Prevented in ${duration}ms!`
    );
    setSimRunning(false);
    fetchSeats();
  };

  // Smart AI Concierge Logic
  const handleSendChat = (customPrompt) => {
    const query = (customPrompt || chatInput).trim();
    if (!query) return;

    const userMsg = { sender: "user", text: query };
    const q = query.toLowerCase();
    const available = seats.filter((s) => s.status === "AVAILABLE");
    const vipAvailable = available.filter((s) => s.id <= 10);
    const stdAvailable = available.filter((s) => s.id > 10);

    let reply = "";
    let recommendedSeat = null;

    if (q.includes("best") || q.includes("recommend") || q.includes("vip") || q.includes("seat")) {
      if (vipAvailable.length > 0) {
        recommendedSeat = vipAvailable[Math.floor(vipAvailable.length / 2)];
        reply = `✨ For the best front-row arena view, I recommend Seat ${recommendedSeat.seat_number} (VIP Tier - ₹499). Currently ${vipAvailable.length} VIP and ${stdAvailable.length} Standard seats are available.`;
      } else if (stdAvailable.length > 0) {
        recommendedSeat = stdAvailable[0];
        reply = `🎟️ All VIP seats are currently taken, but Seat ${recommendedSeat.seat_number} (Standard Tier - ₹249) is available!`;
      } else {
        reply = "😔 Housefull! All seats are currently locked or booked.";
      }
    } else if (q.includes("cheap") || q.includes("budget") || q.includes("price") || q.includes("cost")) {
      recommendedSeat = stdAvailable[0] || available[0];
      reply = `💰 Pricing Tiers: Front Rows (A1–A10) VIP at ₹499, Back Rows (A11–A20) Standard at ₹249. ${
        recommendedSeat
          ? `For a budget-friendly choice, you can lock Seat ${recommendedSeat.seat_number}.`
          : ""
      }`;
    } else if (q.includes("redis") || q.includes("lock") || q.includes("work") || q.includes("architecture")) {
      reply =
        "⚙️ When you click a seat, the backend executes Redis `SET seat_lock:<id> <userId> NX EX 300`. Since Redis is single-threaded and NX is atomic, only the first request acquires the 5-minute lock while concurrent duplicates are rejected.";
    } else if (q.includes("status") || q.includes("count") || q.includes("available")) {
      reply = `📊 Live Inventory: ${available.length} Available, ${
        seats.filter((s) => s.status === "LOCKED").length
      } Locked, ${seats.filter((s) => s.status === "BOOKED").length} Booked.`;
    } else {
      recommendedSeat = available[0];
      reply = `🤖 I can help you with seat recommendations, pricing tiers, or concurrency architecture. ${
        recommendedSeat
          ? `Would you like to lock Seat ${recommendedSeat.seat_number} right now?`
          : ""
      }`;
    }

    setMessages((prev) => [
      ...prev,
      userMsg,
      { sender: "ai", text: reply, seatAction: recommendedSeat },
    ]);
    if (!customPrompt) setChatInput("");
  };

  const getSeatStyle = (seat) => {
    if (seat.status === "BOOKED") {
      return {
        background: "linear-gradient(135deg, #f43f5e, #be123c)",
        boxShadow: "0 4px 14px rgba(244, 63, 94, 0.35)",
        cursor: "not-allowed",
        opacity: 0.85,
      };
    }
    if (seat.status === "LOCKED") {
      return {
        background: "linear-gradient(135deg, #f59e0b, #d97706)",
        boxShadow: "0 4px 14px rgba(245, 158, 11, 0.4)",
        cursor: "pointer",
      };
    }
    return {
      background:
        seat.id <= 10
          ? "linear-gradient(135deg, #10b981, #047857)"
          : "linear-gradient(135deg, #06b6d4, #0284c7)",
      boxShadow: "0 4px 14px rgba(16, 185, 129, 0.3)",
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
        padding: "24px 16px",
      }}
    >
      <div
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: 20,
          alignItems: "start",
        }}
      >
        {/* LEFT MAIN PANEL: BOOKING ENGINE */}
        <div
          style={{
            gridColumn: "span 2",
            background: "rgba(30, 41, 59, 0.75)",
            backdropFilter: "blur(14px)",
            borderRadius: 20,
            border: "1px solid rgba(148, 163, 184, 0.18)",
            padding: 24,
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
              marginBottom: 18,
            }}
          >
            <div>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: 1.2,
                  textTransform: "uppercase",
                  color: "#38bdf8",
                }}
              >
                ⚡ Distributed Redis Locking + PostgreSQL ACID Engine
              </span>
              <h1
                style={{
                  margin: "4px 0 0",
                  fontSize: 25,
                  background: "linear-gradient(90deg, #38bdf8, #a855f7, #f472b6)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                Flash-Sale Ticket Booking Engine
              </h1>
            </div>

            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <button
                onClick={runConcurrencySimulation}
                disabled={simRunning}
                style={{
                  background: "linear-gradient(135deg, #8b5cf6, #ec4899)",
                  border: "none",
                  color: "#fff",
                  padding: "8px 14px",
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: simRunning ? "wait" : "pointer",
                  boxShadow: "0 4px 15px rgba(236, 72, 153, 0.4)",
                }}
              >
                {simRunning ? "⚡ Firing 25 Bots..." : "⚡ Simulate 25 Concurrent Users"}
              </button>

              <div
                style={{
                  background: "rgba(15, 23, 42, 0.85)",
                  border: "1px solid rgba(56, 189, 248, 0.35)",
                  padding: "7px 12px",
                  borderRadius: 999,
                  fontSize: 12,
                }}
              >
                ID: <strong style={{ color: "#38bdf8" }}>{userId}</strong>
              </div>
            </div>
          </div>

          {/* Live Stats + Telemetry Bar */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, 1fr)",
              gap: 10,
              marginBottom: 20,
            }}
          >
            <div
              style={{
                background: "rgba(16, 185, 129, 0.12)",
                border: "1px solid rgba(16, 185, 129, 0.3)",
                borderRadius: 12,
                padding: "10px 8px",
                textAlign: "center",
              }}
            >
              <div style={{ fontSize: 19, fontWeight: 800, color: "#34d399" }}>
                {availableCount}
              </div>
              <div style={{ fontSize: 11, color: "#cbd5e1" }}>🟢 Available</div>
            </div>

            <div
              style={{
                background: "rgba(245, 158, 11, 0.12)",
                border: "1px solid rgba(245, 158, 11, 0.3)",
                borderRadius: 12,
                padding: "10px 8px",
                textAlign: "center",
              }}
            >
              <div style={{ fontSize: 19, fontWeight: 800, color: "#fbbf24" }}>
                {lockedCount}
              </div>
              <div style={{ fontSize: 11, color: "#cbd5e1" }}>🟡 Locked (5m)</div>
            </div>

            <div
              style={{
                background: "rgba(244, 63, 94, 0.12)",
                border: "1px solid rgba(244, 63, 94, 0.3)",
                borderRadius: 12,
                padding: "10px 8px",
                textAlign: "center",
              }}
            >
              <div style={{ fontSize: 19, fontWeight: 800, color: "#fb7185" }}>
                {bookedCount}
              </div>
              <div style={{ fontSize: 11, color: "#cbd5e1" }}>🔴 Booked</div>
            </div>

            <div
              style={{
                background: "rgba(56, 189, 248, 0.12)",
                border: "1px solid rgba(56, 189, 248, 0.3)",
                borderRadius: 12,
                padding: "10px 8px",
                textAlign: "center",
              }}
            >
              <div style={{ fontSize: 19, fontWeight: 800, color: "#38bdf8" }}>
                {telemetry.raceBlocked}
              </div>
              <div style={{ fontSize: 11, color: "#cbd5e1" }}>🛡️ Race Blocked</div>
            </div>
          </div>

          {/* Concurrency Stress Test Result Banner */}
          {simResult && (
            <div
              style={{
                background: "rgba(139, 92, 246, 0.16)",
                border: "1px solid #a855f7",
                borderRadius: 12,
                padding: "12px 14px",
                marginBottom: 18,
                fontSize: 13,
              }}
            >
              <strong>⚡ Flash-Sale Race Condition Report (Seat {simResult.seatNumber}):</strong>{" "}
              {simResult.totalBots} concurrent requests fired in{" "}
              <span style={{ color: "#38bdf8", fontWeight: 700 }}>{simResult.duration}ms</span> →{" "}
              <span style={{ color: "#34d399", fontWeight: 700 }}>
                1 Winner ({simResult.winner})
              </span>{" "}
              |{" "}
              <span style={{ color: "#fb7185", fontWeight: 700 }}>
                {simResult.blockedCount} Duplicates Blocked by Redis
              </span>
            </div>
          )}

          {/* Stage Indicator */}
          <div style={{ textAlign: "center", marginBottom: 18 }}>
            <div
              style={{
                height: 7,
                width: "75%",
                margin: "0 auto 6px",
                borderRadius: 999,
                background: "linear-gradient(90deg, transparent, #38bdf8, #a855f7, transparent)",
                boxShadow: "0 4px 20px rgba(56, 189, 248, 0.6)",
              }}
            />
            <span style={{ fontSize: 11, letterSpacing: 2.5, color: "#94a3b8" }}>
              ARENA STAGE • A1–A10 VIP (₹499) | A11–A20 STD (₹249)
            </span>
          </div>

          {/* Seat Grid */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(5, 1fr)",
              gap: 12,
              marginBottom: 20,
            }}
          >
            {seats.map((seat) => (
              <button
                key={seat.id}
                onClick={() => handleLockSeat(seat)}
                disabled={seat.status === "BOOKED"}
                style={{
                  padding: "12px 6px",
                  borderRadius: 12,
                  border:
                    selectedSeat?.id === seat.id
                      ? "2px solid #ffffff"
                      : "1px solid rgba(255,255,255,0.15)",
                  color: "#fff",
                  fontWeight: "bold",
                  ...getSeatStyle(seat),
                }}
              >
                <div style={{ fontSize: 15 }}>🎟️ {seat.seat_number}</div>
                <div style={{ fontSize: 10, opacity: 0.9 }}>
                  {getSeatTier(seat.id)} • ₹{getSeatPrice(seat.id)}
                </div>
                <small style={{ fontSize: 10, opacity: 0.85 }}>{seat.status}</small>
              </button>
            ))}
          </div>

          {/* Checkout Card */}
          {selectedSeat && (
            <div
              style={{
                border: "1px solid rgba(168, 85, 247, 0.5)",
                borderRadius: 16,
                padding: 18,
                background:
                  "linear-gradient(135deg, rgba(88, 28, 135, 0.4), rgba(15, 23, 42, 0.92))",
                marginBottom: 14,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 10,
                  marginBottom: 12,
                }}
              >
                <h3 style={{ margin: 0, fontSize: 17 }}>
                  Locked Seat:{" "}
                  <span style={{ color: "#fbbf24" }}>
                    {selectedSeat.seat_number} (₹{getSeatPrice(selectedSeat.id)})
                  </span>
                </h3>
                <span
                  style={{
                    background: "rgba(245, 158, 11, 0.2)",
                    border: "1px solid #f59e0b",
                    color: "#fcd34d",
                    padding: "5px 12px",
                    borderRadius: 999,
                    fontWeight: 700,
                    fontSize: 13,
                  }}
                >
                  ⏱️ Redis TTL: {formatTime(secondsLeft)}
                </span>
              </div>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button
                  onClick={handleConfirmPayment}
                  style={{
                    padding: "10px 18px",
                    background: "linear-gradient(135deg, #10b981, #059669)",
                    color: "#fff",
                    border: "none",
                    borderRadius: 10,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  ✅ Pay ₹{getSeatPrice(selectedSeat.id)} & Confirm
                </button>
                <button
                  onClick={handleCancelOrFail}
                  style={{
                    padding: "10px 18px",
                    background: "linear-gradient(135deg, #f43f5e, #e11d48)",
                    color: "#fff",
                    border: "none",
                    borderRadius: 10,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  ❌ Simulate Fail / Release
                </button>
              </div>
            </div>
          )}

          {/* Status Alert */}
          {message && (
            <div
              style={{
                padding: "11px 14px",
                borderRadius: 12,
                background: alertColors[msgType].bg,
                border: `1px solid ${alertColors[msgType].border}`,
                color: alertColors[msgType].text,
                fontWeight: 600,
                fontSize: 13,
                marginTop: 10,
              }}
            >
              {message}
            </div>
          )}

          {/* Digital E-Ticket Pass */}
          {latestTicket && (
            <div
              style={{
                marginTop: 14,
                padding: 16,
                borderRadius: 14,
                background:
                  "linear-gradient(135deg, rgba(14, 165, 233, 0.18), rgba(168, 85, 247, 0.18))",
                border: "1px dashed #38bdf8",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
              }}
            >
              <div>
                <div style={{ fontSize: 11, color: "#38bdf8", fontWeight: 700 }}>
                  🎫 CONFIRMED DIGITAL E-TICKET PASS
                </div>
                <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>
                  Seat {latestTicket.seatNumber} ({latestTicket.tier}) • ₹{latestTicket.price}
                </div>
                <div style={{ fontSize: 12, color: "#cbd5e1" }}>
                  Booking ID: <code>{latestTicket.bookingId}</code> | Time: {latestTicket.time}
                </div>
              </div>
              <div
                style={{
                  background: "#fff",
                  color: "#0f172a",
                  padding: "8px 12px",
                  borderRadius: 8,
                  fontFamily: "monospace",
                  fontWeight: 800,
                  fontSize: 12,
                }}
              >
                ||||| {latestTicket.seatNumber} |||||
              </div>
            </div>
          )}
        </div>

        {/* RIGHT SIDEBAR: AI CONCIERGE CHATBOT & TELEMETRY */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* AI Chatbot Card */}
          <div
            style={{
              background: "rgba(30, 41, 59, 0.82)",
              backdropFilter: "blur(14px)",
              borderRadius: 20,
              border: "1px solid rgba(168, 85, 247, 0.35)",
              padding: 18,
              boxShadow: "0 15px 40px rgba(0, 0, 0, 0.45)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <div style={{ fontWeight: 800, fontSize: 15, color: "#e879f9" }}>
                🤖 AI Ticket Concierge
              </div>
              <button
                onClick={() => setChatOpen(!chatOpen)}
                style={{
                  background: "rgba(148, 163, 184, 0.15)",
                  border: "none",
                  color: "#cbd5e1",
                  borderRadius: 8,
                  padding: "4px 10px",
                  fontSize: 11,
                  cursor: "pointer",
                }}
              >
                {chatOpen ? "Minimize" : "Expand"}
              </button>
            </div>

            {chatOpen && (
              <>
                <div
                  style={{
                    height: 230,
                    overflowY: "auto",
                    background: "rgba(15, 23, 42, 0.7)",
                    borderRadius: 12,
                    padding: 10,
                    marginBottom: 10,
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  {messages.map((m, idx) => (
                    <div
                      key={idx}
                      style={{
                        alignSelf: m.sender === "user" ? "flex-end" : "flex-start",
                        background:
                          m.sender === "user"
                            ? "linear-gradient(135deg, #6366f1, #8b5cf6)"
                            : "rgba(51, 65, 85, 0.9)",
                        color: "#f8fafc",
                        padding: "8px 12px",
                        borderRadius: 12,
                        fontSize: 12.5,
                        maxWidth: "88%",
                        lineHeight: 1.4,
                      }}
                    >
                      <div>{m.text}</div>
                      {m.seatAction && m.seatAction.status === "AVAILABLE" && (
                        <button
                          onClick={() => handleLockSeat(m.seatAction)}
                          style={{
                            marginTop: 6,
                            background: "#10b981",
                            border: "none",
                            color: "#fff",
                            padding: "5px 10px",
                            borderRadius: 6,
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          ⚡ Auto-Lock {m.seatAction.seat_number} Now
                        </button>
                      )}
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>

                {/* Quick AI Prompts */}
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
                  {["Best VIP seat?", "Budget seats", "How Redis lock works?"].map((chip) => (
                    <button
                      key={chip}
                      onClick={() => handleSendChat(chip)}
                      style={{
                        background: "rgba(56, 189, 248, 0.15)",
                        border: "1px solid rgba(56, 189, 248, 0.35)",
                        color: "#7dd3fc",
                        borderRadius: 999,
                        padding: "4px 9px",
                        fontSize: 11,
                        cursor: "pointer",
                      }}
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSendChat()}
                    placeholder="Ask AI about seats or pricing..."
                    style={{
                      flex: 1,
                      background: "rgba(15, 23, 42, 0.9)",
                      border: "1px solid rgba(148, 163, 184, 0.3)",
                      borderRadius: 10,
                      padding: "8px 10px",
                      color: "#fff",
                      fontSize: 12,
                    }}
                  />
                  <button
                    onClick={() => handleSendChat()}
                    style={{
                      background: "linear-gradient(135deg, #38bdf8, #6366f1)",
                      border: "none",
                      color: "#fff",
                      borderRadius: 10,
                      padding: "8px 14px",
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: "pointer",
                    }}
                  >
                    Send
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Live Telemetry & Booking Log Card */}
          <div
            style={{
              background: "rgba(30, 41, 59, 0.78)",
              borderRadius: 20,
              border: "1px solid rgba(148, 163, 184, 0.18)",
              padding: 18,
            }}
          >
            <div style={{ fontWeight: 800, fontSize: 14, color: "#38bdf8", marginBottom: 10 }}>
              📡 Live System Telemetry
            </div>
            <div style={{ fontSize: 12, color: "#cbd5e1", display: "grid", gap: 6 }}>
              <div>
                • API Sync Latency:{" "}
                <strong style={{ color: "#34d399" }}>{telemetry.avgLatencyMs} ms</strong>
              </div>
              <div>
                • Total Locks Acquired:{" "}
                <strong style={{ color: "#fbbf24" }}>{telemetry.locksAcquired}</strong>
              </div>
              <div>
                • Race Conditions Blocked:{" "}
                <strong style={{ color: "#fb7185" }}>{telemetry.raceBlocked}</strong>
              </div>
            </div>

            {bookingHistory.length > 0 && (
              <div style={{ marginTop: 14 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#94a3b8", marginBottom: 6 }}>
                  Recent Session Bookings:
                </div>
                {bookingHistory.map((b, i) => (
                  <div
                    key={i}
                    style={{
                      fontSize: 11.5,
                      background: "rgba(15, 23, 42, 0.7)",
                      padding: "6px 10px",
                      borderRadius: 8,
                      marginBottom: 4,
                    }}
                  >
                    🎟️ <strong>{b.seatNumber}</strong> ({b.tier}) — <code>{b.bookingId}</code>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
