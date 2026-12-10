import { useEffect, useState, useRef } from "react";
import axios from "axios";

const API_URL =
  import.meta.env.VITE_API_URL || "https://flash-sale-ticket-engine.onrender.com";

const COUPONS = {
  STUDENT50: { type: "flat", value: 50, label: "Rs.50 Student Discount" },
  FLASH20: { type: "percent", value: 20, label: "20% Flash-Sale Off" },
};

function TicketQrBadge({ seedText }) {
  const cells = Array.from({ length: 25 }, (_, i) => {
    const code = (seedText || "TICKET").charCodeAt(i % (seedText?.length || 6));
    return (code + i * 7) % 2 === 0;
  });

  return (
    <div
      style={{
        background: "#ffffff",
        padding: 6,
        borderRadius: 8,
        display: "grid",
        gridTemplateColumns: "repeat(5, 7px)",
        gap: 2,
        border: "2px solid #38bdf8",
      }}
      title="E-Ticket Verification Matrix"
    >
      {cells.map((filled, idx) => (
        <span
          key={idx}
          style={{
            width: 7,
            height: 7,
            background: filled ? "#0f172a" : "#e2e8f0",
            display: "block",
          }}
        />
      ))}
    </div>
  );
}

export default function App() {
  const [userId] = useState(
    () => "user-" + Math.floor(1000 + Math.random() * 9000)
  );
  const [seats, setSeats] = useState([]);
  const [seatFilter, setSeatFilter] = useState("ALL");
  const [lockedSeats, setLockedSeats] = useState([]);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [message, setMessage] = useState("");
  const [msgType, setMsgType] = useState("info");
  const [latestTicket, setLatestTicket] = useState(null);
  const [bookingHistory, setBookingHistory] = useState([]);

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [upiId, setUpiId] = useState("student@okicici");
  const [cardNumber, setCardNumber] = useState("4532 **** **** 8891");
  const [cardExpiry, setCardExpiry] = useState("09/29");
  const [cardCvv, setCardCvv] = useState("742");
  const [selectedBank, setSelectedBank] = useState("State Bank of India");
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  const [simRunning, setSimRunning] = useState(false);
  const [simResult, setSimResult] = useState(null);
  const [telemetry, setTelemetry] = useState({
    locksAcquired: 0,
    raceBlocked: 0,
    avgLatencyMs: 0,
  });

  const [chatOpen, setChatOpen] = useState(true);
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState([
    {
      sender: "ai",
      text: "Hello! I am your AI Ticket Concierge. Filter VIP/STD seats, lock seats, extend hold time, or apply coupons like STUDENT50 & FLASH20.",
    },
  ]);
  const chatEndRef = useRef(null);

  const fetchSeats = async () => {
    try {
      const start = performance.now();
      const res = await axios.get(API_URL + "/api/seats");
      const latency = Math.round(performance.now() - start);
      setSeats(res.data);
      setTelemetry((prev) => ({ ...prev, avgLatencyMs: latency }));
    } catch {
      setMsgType("error");
      setMessage("Unable to connect to backend server. Please wait and refresh.");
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
          setLockedSeats([]);
          setPaymentModalOpen(false);
          setAppliedCoupon(null);
          setMsgType("warning");
          setMessage("Hold timer expired! Locked seats released automatically.");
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

  const filteredSeats = seats.filter((s) => {
    if (seatFilter === "VIP") return s.id <= 10;
    if (seatFilter === "STD") return s.id > 10;
    if (seatFilter === "AVAILABLE") return s.status === "AVAILABLE";
    return true;
  });

  const subtotalAmount = lockedSeats.reduce(
    (sum, s) => sum + getSeatPrice(s.id),
    0
  );

  const discountAmount = appliedCoupon
    ? appliedCoupon.type === "flat"
      ? Math.min(subtotalAmount, appliedCoupon.value)
      : Math.round((subtotalAmount * appliedCoupon.value) / 100)
    : 0;

  const finalPayableAmount = Math.max(0, subtotalAmount - discountAmount);

  const handleExtendTimer = () => {
    if (lockedSeats.length === 0) return;
    const nextSec = Math.min(300, secondsLeft + 120);
    setSecondsLeft(nextSec);
    setMsgType("info");
    setMessage("Hold extended! Current timer: " + formatTime(nextSec) + " (max 05:00).");
  };

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    if (COUPONS[code]) {
      setAppliedCoupon({ code, ...COUPONS[code] });
      setMsgType("success");
      setMessage("Coupon " + code + " applied (" + COUPONS[code].label + ")!");
    } else {
      setAppliedCoupon(null);
      setMsgType("error");
      setMessage("Invalid coupon code. Try STUDENT50 or FLASH20.");
    }
  };

  const handleToggleLockSeat = async (seat) => {
    setMessage("");
    const alreadyLockedByMe = lockedSeats.some((s) => s.id === seat.id);

    if (alreadyLockedByMe) {
      await axios.post(API_URL + "/api/bookings/release", {
        seatId: seat.id,
        userId,
      });
      const remaining = lockedSeats.filter((s) => s.id !== seat.id);
      setLockedSeats(remaining);
      if (remaining.length === 0) {
        setSecondsLeft(0);
        setAppliedCoupon(null);
      }
      setMsgType("info");
      setMessage("Unlocked Seat " + seat.seat_number + ".");
      fetchSeats();
      return;
    }

    try {
      const res = await axios.post(API_URL + "/api/seats/" + seat.id + "/lock", {
        userId,
      });
      const lockedSeatObj = res.data.seat || seat;
      const updated = [...lockedSeats, lockedSeatObj];
      setLockedSeats(updated);
      if (secondsLeft === 0) setSecondsLeft(300);
      setMsgType("warning");
      setTelemetry((prev) => ({
        ...prev,
        locksAcquired: prev.locksAcquired + 1,
      }));
      setMessage("Seat " + seat.seat_number + " locked! Checkout ready below.");
      fetchSeats();
    } catch (err) {
      setMsgType("error");
      setTelemetry((prev) => ({ ...prev, raceBlocked: prev.raceBlocked + 1 }));
      setMessage(
        err.response?.data?.message || "Seat is already locked by another user!"
      );
      fetchSeats();
    }
  };

  const handleProcessGatewayPayment = async () => {
    if (lockedSeats.length === 0) return;
    setIsProcessingPayment(true);
    await new Promise((resolve) => setTimeout(resolve, 1200));

    try {
      const confirmedIds = [];
      for (const seat of lockedSeats) {
        const res = await axios.post(API_URL + "/api/bookings/confirm", {
          seatId: seat.id,
          userId,
        });
        confirmedIds.push(res.data.bookingId || "BK-" + seat.seat_number);
      }

      const txnId = "TXN-" + Math.floor(100000 + Math.random() * 900000);
      const seatLabels = lockedSeats.map((s) => s.seat_number).join(", ");
      const tierLabels = [...new Set(lockedSeats.map((s) => getSeatTier(s.id)))].join(
        " + "
      );

      const ticket = {
        bookingId: confirmedIds.join(", "),
        transactionId: txnId,
        paymentMethod,
        seatsList: seatLabels,
        seatCount: lockedSeats.length,
        tier: tierLabels,
        subtotal: subtotalAmount,
        discount: discountAmount,
        couponCode: appliedCoupon?.code || null,
        amountPaid: finalPayableAmount,
        userId,
        time: new Date().toLocaleTimeString(),
      };

      setLatestTicket(ticket);
      setBookingHistory((prev) => [ticket, ...prev]);
      setMsgType("success");
      setMessage(
        "Payment Authorized (Rs." +
          finalPayableAmount +
          " • " +
          txnId +
          ")! Seats " +
          seatLabels +
          " confirmed."
      );
      setPaymentModalOpen(false);
      setLockedSeats([]);
      setAppliedCoupon(null);
      setCouponInput("");
      setSecondsLeft(0);
      fetchSeats();
    } catch (err) {
      setMsgType("error");
      setPaymentModalOpen(false);
      setMessage(err.response?.data?.message || "Payment confirmation failed.");
      fetchSeats();
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleReleaseAllLocks = async () => {
    setPaymentModalOpen(false);
    for (const seat of lockedSeats) {
      await axios.post(API_URL + "/api/bookings/release", {
        seatId: seat.id,
        userId,
      });
    }
    setLockedSeats([]);
    setAppliedCoupon(null);
    setSecondsLeft(0);
    setMsgType("info");
    setMessage("All selected locks released.");
    fetchSeats();
  };

  const handleDownloadReceipt = (ticket) => {
    const content = [
      "==========================================",
      "      FLASH-SALE E-TICKET RECEIPT",
      "==========================================",
      "Booking ID(s) : " + ticket.bookingId,
      "Transaction ID: " + ticket.transactionId,
      "User ID       : " + ticket.userId,
      "Seats         : " + ticket.seatsList + " (" + ticket.seatCount + " tickets)",
      "Tier(s)       : " + ticket.tier,
      "Subtotal      : Rs." + ticket.subtotal,
      "Discount      : Rs." +
        ticket.discount +
        (ticket.couponCode ? " (" + ticket.couponCode + ")" : ""),
      "Amount Paid   : Rs." + ticket.amountPaid,
      "Payment Mode  : " + ticket.paymentMethod,
      "Timestamp     : " + ticket.time,
      "==========================================",
    ].join("\n");

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = ticket.transactionId + "-ticket.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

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
      const botUser = "bot-user-" + (100 + idx);
      return axios
        .post(API_URL + "/api/seats/" + targetSeat.id + "/lock", {
          userId: botUser,
        })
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
      "Flash-Sale Stress Test on " +
        targetSeat.seat_number +
        ": 1 Winner (" +
        (winner?.user || "N/A") +
        "), " +
        blockedCount +
        " Race Conditions Blocked in " +
        duration +
        "ms!"
    );
    setSimRunning(false);
    fetchSeats();
  };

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

    if (
      q.includes("best") ||
      q.includes("recommend") ||
      q.includes("vip") ||
      q.includes("seat")
    ) {
      if (vipAvailable.length > 0) {
        recommendedSeat = vipAvailable[Math.floor(vipAvailable.length / 2)];
        reply =
          "For best front-row view, I recommend Seat " +
          recommendedSeat.seat_number +
          " (VIP - Rs.499). Lock it and use Checkout below!";
      } else if (stdAvailable.length > 0) {
        recommendedSeat = stdAvailable[0];
        reply =
          "VIP seats are full, but Seat " +
          recommendedSeat.seat_number +
          " (STD - Rs.249) is available!";
      } else {
        reply = "Housefull! All seats are currently locked or booked.";
      }
    } else if (q.includes("coupon") || q.includes("discount") || q.includes("offer")) {
      reply =
        "Active coupons: STUDENT50 gives Rs.50 flat discount, and FLASH20 gives 20% off your cart!";
    } else if (
      q.includes("cheap") ||
      q.includes("budget") ||
      q.includes("price") ||
      q.includes("cost")
    ) {
      recommendedSeat = stdAvailable[0] || available[0];
      reply =
        "A1-A10 VIP is Rs.499 and A11-A20 STD is Rs.249. Use STUDENT50 or FLASH20 in Checkout!";
    } else {
      recommendedSeat = available[0];
      reply =
        "Ask me about VIP/budget seats, group booking, or promo coupons like STUDENT50 and FLASH20.";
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
    return m + ":" + s;
  };

  const availableCount = seats.filter((s) => s.status === "AVAILABLE").length;
  const lockedCount = seats.filter((s) => s.status === "LOCKED").length;
  const bookedCount = seats.filter((s) => s.status === "BOOKED").length;

  const alertColors = {
    success: {
      bg: "rgba(16, 185, 129, 0.15)",
      border: "#10b981",
      text: "#6ee7b7",
    },
    warning: {
      bg: "rgba(245, 158, 11, 0.15)",
      border: "#f59e0b",
      text: "#fcd34d",
    },
    error: {
      bg: "rgba(244, 63, 94, 0.15)",
      border: "#f43f5e",
      text: "#fda4af",
    },
    info: {
      bg: "rgba(99, 102, 241, 0.15)",
      border: "#6366f1",
      text: "#a5b4fc",
    },
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "radial-gradient(circle at top, #1e1b4b 0%, #0f172a 55%, #020617 100%)",
        color: "#f8fafc",
        fontFamily: "'Segoe UI', Roboto, sans-serif",
        padding: "24px 16px",
      }}
    >
      {/* PAYMENT GATEWAY MODAL */}
      {paymentModalOpen && lockedSeats.length > 0 && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(2, 6, 23, 0.82)",
            backdropFilter: "blur(8px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 50,
            padding: 16,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 450,
              background: "#0f172a",
              border: "1px solid rgba(56, 189, 248, 0.4)",
              borderRadius: 20,
              padding: 24,
              boxShadow: "0 25px 60px rgba(0,0,0,0.7)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                borderBottom: "1px solid rgba(148,163,184,0.2)",
                paddingBottom: 12,
                marginBottom: 14,
              }}
            >
              <div>
                <div style={{ fontSize: 11, color: "#38bdf8", fontWeight: 700 }}>
                  CHECKOUT • SECURE FLASH-PAY GATEWAY
                </div>
                <h3 style={{ margin: "2px 0 0", fontSize: 18 }}>
                  Pay Rs.{finalPayableAmount} ({lockedSeats.length} Seat
                  {lockedSeats.length > 1 ? "s" : ""})
                </h3>
              </div>
              <span
                style={{
                  background: "rgba(245, 158, 11, 0.2)",
                  color: "#fbbf24",
                  padding: "4px 10px",
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                {formatTime(secondsLeft)}
              </span>
            </div>

            <div style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Coupon: STUDENT50 or FLASH20"
                  style={{
                    flex: 1,
                    padding: "8px 10px",
                    borderRadius: 9,
                    background: "#1e293b",
                    border: "1px solid rgba(148,163,184,0.3)",
                    color: "#fff",
                    fontSize: 12,
                  }}
                />
                <button
                  onClick={handleApplyCoupon}
                  style={{
                    padding: "8px 12px",
                    borderRadius: 9,
                    border: "none",
                    background: "#6366f1",
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  Apply
                </button>
              </div>
              {appliedCoupon && (
                <div style={{ fontSize: 11.5, color: "#34d399", marginTop: 5 }}>
                  Applied {appliedCoupon.code}: -Rs.{discountAmount} (Subtotal Rs.
                  {subtotalAmount})
                </div>
              )}
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: 8,
                marginBottom: 14,
              }}
            >
              {["UPI", "Card", "NetBanking"].map((method) => (
                <button
                  key={method}
                  onClick={() => setPaymentMethod(method)}
                  style={{
                    padding: "8px 6px",
                    borderRadius: 10,
                    border:
                      paymentMethod === method
                        ? "1px solid #38bdf8"
                        : "1px solid rgba(148,163,184,0.25)",
                    background:
                      paymentMethod === method
                        ? "rgba(56, 189, 248, 0.2)"
                        : "rgba(30, 41, 59, 0.6)",
                    color: paymentMethod === method ? "#38bdf8" : "#cbd5e1",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  {method}
                </button>
              ))}
            </div>

            {paymentMethod === "UPI" && (
              <div style={{ marginBottom: 14 }}>
                <label
                  style={{
                    display: "block",
                    fontSize: 12,
                    color: "#94a3b8",
                    marginBottom: 6,
                  }}
                >
                  UPI ID (GPay / PhonePe / Paytm)
                </label>
                <input
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    padding: "9px 12px",
                    borderRadius: 10,
                    background: "#1e293b",
                    border: "1px solid rgba(148,163,184,0.3)",
                    color: "#fff",
                    fontSize: 13,
                  }}
                />
              </div>
            )}

            {paymentMethod === "Card" && (
              <div style={{ display: "grid", gap: 10, marginBottom: 14 }}>
                <input
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  placeholder="Card Number"
                  style={{
                    padding: "9px 12px",
                    borderRadius: 10,
                    background: "#1e293b",
                    border: "1px solid rgba(148,163,184,0.3)",
                    color: "#fff",
                    fontSize: 13,
                  }}
                />
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 10,
                  }}
                >
                  <input
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(e.target.value)}
                    placeholder="MM/YY"
                    style={{
                      padding: "9px 12px",
                      borderRadius: 10,
                      background: "#1e293b",
                      border: "1px solid rgba(148,163,184,0.3)",
                      color: "#fff",
                      fontSize: 13,
                    }}
                  />
                  <input
                    value={cardCvv}
                    onChange={(e) => setCardCvv(e.target.value)}
                    placeholder="CVV"
                    style={{
                      padding: "9px 12px",
                      borderRadius: 10,
                      background: "#1e293b",
                      border: "1px solid rgba(148,163,184,0.3)",
                      color: "#fff",
                      fontSize: 13,
                    }}
                  />
                </div>
              </div>
            )}

            {paymentMethod === "NetBanking" && (
              <div style={{ marginBottom: 14 }}>
                <label
                  style={{
                    display: "block",
                    fontSize: 12,
                    color: "#94a3b8",
                    marginBottom: 6,
                  }}
                >
                  Select Bank
                </label>
                <select
                  value={selectedBank}
                  onChange={(e) => setSelectedBank(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "9px 12px",
                    borderRadius: 10,
                    background: "#1e293b",
                    border: "1px solid rgba(148,163,184,0.3)",
                    color: "#fff",
                    fontSize: 13,
                  }}
                >
                  <option>State Bank of India</option>
                  <option>HDFC Bank</option>
                  <option>ICICI Bank</option>
                  <option>Axis Bank</option>
                </select>
              </div>
            )}

            <div style={{ display: "grid", gap: 10 }}>
              <button
                onClick={handleProcessGatewayPayment}
                disabled={isProcessingPayment}
                style={{
                  padding: "12px",
                  borderRadius: 12,
                  border: "none",
                  background: "linear-gradient(135deg, #10b981, #059669)",
                  color: "#fff",
                  fontWeight: 800,
                  fontSize: 14,
                  cursor: isProcessingPayment ? "wait" : "pointer",
                }}
              >
                {isProcessingPayment
                  ? "Verifying with Bank..."
                  : "Authorize & Pay Rs." + finalPayableAmount}
              </button>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 8,
                }}
              >
                <button
                  onClick={handleReleaseAllLocks}
                  disabled={isProcessingPayment}
                  style={{
                    padding: "9px",
                    borderRadius: 10,
                    border: "1px solid rgba(244,63,94,0.5)",
                    background: "rgba(244,63,94,0.15)",
                    color: "#fda4af",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  Simulate Payment Fail
                </button>
                <button
                  onClick={() => setPaymentModalOpen(false)}
                  disabled={isProcessingPayment}
                  style={{
                    padding: "9px",
                    borderRadius: 10,
                    border: "1px solid rgba(148,163,184,0.3)",
                    background: "transparent",
                    color: "#cbd5e1",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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
                Distributed Redis Locking + PostgreSQL ACID Engine
              </span>
              <h1
                style={{
                  margin: "4px 0 0",
                  fontSize: 25,
                  background:
                    "linear-gradient(90deg, #38bdf8, #a855f7, #f472b6)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                Flash-Sale Ticket Booking Engine
              </h1>
            </div>

            <div
              style={{
                display: "flex",
                gap: 8,
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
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
                {simRunning
                  ? "Firing 25 Bots..."
                  : "Simulate 25 Concurrent Users"}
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

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, 1fr)",
              gap: 10,
              marginBottom: 16,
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
              <div style={{ fontSize: 11, color: "#cbd5e1" }}>Available</div>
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
              <div style={{ fontSize: 11, color: "#cbd5e1" }}>Locked (5m)</div>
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
              <div style={{ fontSize: 11, color: "#cbd5e1" }}>Booked</div>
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
              <div style={{ fontSize: 11, color: "#cbd5e1" }}>Race Blocked</div>
            </div>
          </div>

          {/* Seat Filter Pills */}
          <div
            style={{
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
              alignItems: "center",
              marginBottom: 16,
            }}
          >
            <span style={{ fontSize: 12, color: "#94a3b8", fontWeight: 600 }}>
              Filter Seats:
            </span>
            {[
              { id: "ALL", label: "All (" + seats.length + ")" },
              { id: "VIP", label: "VIP Only (Rs.499)" },
              { id: "STD", label: "Standard Only (Rs.249)" },
              { id: "AVAILABLE", label: "Available Only" },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setSeatFilter(f.id)}
                style={{
                  padding: "5px 11px",
                  borderRadius: 999,
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: "pointer",
                  border:
                    seatFilter === f.id
                      ? "1px solid #38bdf8"
                      : "1px solid rgba(148,163,184,0.25)",
                  background:
                    seatFilter === f.id
                      ? "rgba(56, 189, 248, 0.22)"
                      : "rgba(15, 23, 42, 0.6)",
                  color: seatFilter === f.id ? "#7dd3fc" : "#cbd5e1",
                }}
              >
                {f.label}
              </button>
            ))}
          </div>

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
              <strong>
                Flash-Sale Race Report (Seat {simResult.seatNumber}):
              </strong>{" "}
              {simResult.totalBots} requests in{" "}
              <span style={{ color: "#38bdf8", fontWeight: 700 }}>
                {simResult.duration}ms
              </span>{" "}
              -{" "}
              <span style={{ color: "#34d399", fontWeight: 700 }}>
                1 Winner ({simResult.winner})
              </span>{" "}
              |{" "}
              <span style={{ color: "#fb7185", fontWeight: 700 }}>
                {simResult.blockedCount} Blocked by Redis
              </span>
            </div>
          )}

          <div style={{ textAlign: "center", marginBottom: 18 }}>
            <div
              style={{
                height: 7,
                width: "75%",
                margin: "0 auto 6px",
                borderRadius: 999,
                background:
                  "linear-gradient(90deg, transparent, #38bdf8, #a855f7, transparent)",
                boxShadow: "0 4px 20px rgba(56, 189, 248, 0.6)",
              }}
            />
            <span
              style={{ fontSize: 11, letterSpacing: 2.5, color: "#94a3b8" }}
            >
              ARENA STAGE • A1-A10 VIP (Rs.499) | A11-A20 STD (Rs.249)
            </span>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(5, 1fr)",
              gap: 12,
              marginBottom: 20,
            }}
          >
            {filteredSeats.map((seat) => {
              const isSelectedByMe = lockedSeats.some((s) => s.id === seat.id);
              return (
                <button
                  key={seat.id}
                  onClick={() => handleToggleLockSeat(seat)}
                  disabled={seat.status === "BOOKED"}
                  style={{
                    padding: "12px 6px",
                    borderRadius: 12,
                    border: isSelectedByMe
                      ? "2px solid #ffffff"
                      : "1px solid rgba(255,255,255,0.15)",
                    color: "#fff",
                    fontWeight: "bold",
                    ...getSeatStyle(seat),
                  }}
                >
                  <div style={{ fontSize: 15 }}>
                    {isSelectedByMe ? "[LOCKED] " : ""}
                    {seat.seat_number}
                  </div>
                  <div style={{ fontSize: 10, opacity: 0.9 }}>
                    {getSeatTier(seat.id)} • Rs.{getSeatPrice(seat.id)}
                  </div>
                  <small style={{ fontSize: 10, opacity: 0.85 }}>
                    {seat.status}
                  </small>
                </button>
              );
            })}
          </div>

          {/* CHECKOUT BOX */}
          {lockedSeats.length > 0 && (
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
                  Checkout • Seats:{" "}
                  <span style={{ color: "#fbbf24" }}>
                    {lockedSeats.map((s) => s.seat_number).join(", ")} (Rs.
                    {subtotalAmount})
                  </span>
                </h3>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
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
                    TTL: {formatTime(secondsLeft)}
                  </span>
                  <button
                    onClick={handleExtendTimer}
                    style={{
                      background: "rgba(56, 189, 248, 0.18)",
                      border: "1px solid #38bdf8",
                      color: "#7dd3fc",
                      padding: "5px 10px",
                      borderRadius: 999,
                      fontWeight: 700,
                      fontSize: 11.5,
                      cursor: "pointer",
                    }}
                  >
                    +2m Extend
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button
                  onClick={() => setPaymentModalOpen(true)}
                  style={{
                    padding: "11px 20px",
                    background: "linear-gradient(135deg, #10b981, #059669)",
                    color: "#fff",
                    border: "none",
                    borderRadius: 10,
                    fontWeight: 700,
                    cursor: "pointer",
                    boxShadow: "0 4px 15px rgba(16, 185, 129, 0.4)",
                  }}
                >
                  Proceed to Checkout (Rs.{finalPayableAmount})
                </button>
                <button
                  onClick={handleReleaseAllLocks}
                  style={{
                    padding: "11px 18px",
                    background: "linear-gradient(135deg, #f43f5e, #e11d48)",
                    color: "#fff",
                    border: "none",
                    borderRadius: 10,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Release Lock
                </button>
              </div>
            </div>
          )}

          {message && (
            <div
              style={{
                padding: "11px 14px",
                borderRadius: 12,
                background: alertColors[msgType].bg,
                border: "1px solid " + alertColors[msgType].border,
                color: alertColors[msgType].text,
                fontWeight: 600,
                fontSize: 13,
                marginTop: 10,
              }}
            >
              {message}
            </div>
          )}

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
                gap: 12,
              }}
            >
              <div>
                <div
                  style={{ fontSize: 11, color: "#38bdf8", fontWeight: 700 }}
                >
                  CONFIRMED DIGITAL E-TICKET PASS ({latestTicket.seatCount}{" "}
                  TICKET{latestTicket.seatCount > 1 ? "S" : ""})
                </div>
                <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>
                  Seats {latestTicket.seatsList} ({latestTicket.tier}) • Paid Rs.
                  {latestTicket.amountPaid} via {latestTicket.paymentMethod}
                </div>
                <div style={{ fontSize: 12, color: "#cbd5e1" }}>
                  Txn: <code>{latestTicket.transactionId}</code> |{" "}
                  {latestTicket.couponCode
                    ? "Coupon: " +
                      latestTicket.couponCode +
                      " (-Rs." +
                      latestTicket.discount +
                      ") | "
                    : ""}
                  {latestTicket.time}
                </div>
              </div>

              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <TicketQrBadge
                  seedText={latestTicket.transactionId + latestTicket.seatsList}
                />
                <button
                  onClick={() => handleDownloadReceipt(latestTicket)}
                  style={{
                    background: "#38bdf8",
                    color: "#0f172a",
                    border: "none",
                    padding: "8px 12px",
                    borderRadius: 8,
                    fontWeight: 800,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  Download Receipt
                </button>
                <button
                  onClick={() => window.print()}
                  style={{
                    background: "#fff",
                    color: "#0f172a",
                    border: "none",
                    padding: "8px 12px",
                    borderRadius: 8,
                    fontFamily: "monospace",
                    fontWeight: 800,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  Print Pass
                </button>
              </div>
            </div>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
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
              <div
                style={{ fontWeight: 800, fontSize: 15, color: "#e879f9" }}
              >
                AI Ticket Concierge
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
                        alignSelf:
                          m.sender === "user" ? "flex-end" : "flex-start",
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
                          onClick={() => handleToggleLockSeat(m.seatAction)}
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
                          Lock {m.seatAction.seat_number}
                        </button>
                      )}
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: 6,
                    flexWrap: "wrap",
                    marginBottom: 8,
                  }}
                >
                  {["Best VIP seat?", "Coupon codes?", "Budget seats"].map(
                    (chip) => (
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
                    )
                  )}
                </div>

                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSendChat()}
                    placeholder="Ask AI about seats or coupons..."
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

          <div
            style={{
              background: "rgba(30, 41, 59, 0.78)",
              borderRadius: 20,
              border: "1px solid rgba(148, 163, 184, 0.18)",
              padding: 18,
            }}
          >
            <div
              style={{
                fontWeight: 800,
                fontSize: 14,
                color: "#38bdf8",
                marginBottom: 10,
              }}
            >
              Live System Telemetry
            </div>
            <div
              style={{
                fontSize: 12,
                color: "#cbd5e1",
                display: "grid",
                gap: 6,
              }}
            >
              <div>
                API Sync Latency:{" "}
                <strong style={{ color: "#34d399" }}>
                  {telemetry.avgLatencyMs} ms
                </strong>
              </div>
              <div>
                Total Locks Acquired:{" "}
                <strong style={{ color: "#fbbf24" }}>
                  {telemetry.locksAcquired}
                </strong>
              </div>
              <div>
                Race Conditions Blocked:{" "}
                <strong style={{ color: "#fb7185" }}>
                  {telemetry.raceBlocked}
                </strong>
              </div>
            </div>

            {bookingHistory.length > 0 && (
              <div style={{ marginTop: 14 }}>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: "#94a3b8",
                    marginBottom: 6,
                  }}
                >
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
                    <strong>{b.seatsList}</strong> (Rs.{b.amountPaid}) -{" "}
                    <code>{b.transactionId}</code>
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
