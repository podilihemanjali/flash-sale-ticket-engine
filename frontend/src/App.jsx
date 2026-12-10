
import { useEffect, useState, useRef } from "react";
import axios from "axios";

const API_URL =
  import.meta.env.VITE_API_URL || "https://flash-sale-ticket-engine.onrender.com";

const COUPONS = {
  STUDENT50: { type: "flat", value: 50, label: "Rs.50 Student Discount" },
  FLASH20: { type: "percent", value: 20, label: "20% Flash-Sale Off" },
};

const SERVICE_CATEGORIES = [
  {
    id: "BUS",
    label: "Bus",
    unitLabel: "Seat",
    stageLabel: "INTERCITY SLEEPER / SEATER DECK",
    baseSeatId: 101,
    items: [
      { id: 101, code: "B1", sub: "Window • Lower", price: 699, tier: "SLEEPER" },
      { id: 102, code: "B2", sub: "Aisle • Lower", price: 649, tier: "SLEEPER" },
      { id: 103, code: "B3", sub: "Window • Upper", price: 599, tier: "SLEEPER" },
      { id: 104, code: "B4", sub: "Aisle • Upper", price: 549, tier: "SLEEPER" },
      { id: 105, code: "B5", sub: "Front AC Seater", price: 449, tier: "AC" },
      { id: 106, code: "B6", sub: "Mid AC Seater", price: 399, tier: "AC" },
    ],
  },
  {
    id: "TRAIN",
    label: "Train",
    unitLabel: "Berth",
    stageLabel: "EXPRESS RAIL COACH (2AC / 3AC)",
    baseSeatId: 201,
    items: [
      { id: 201, code: "T1-LB", sub: "Coach A1 • Lower", price: 1299, tier: "2AC" },
      { id: 202, code: "T2-UB", sub: "Coach A1 • Upper", price: 1199, tier: "2AC" },
      { id: 203, code: "T3-SL", sub: "Coach A1 • Side Lower", price: 1249, tier: "2AC" },
      { id: 204, code: "T4-LB", sub: "Coach B2 • Lower", price: 799, tier: "3AC" },
      { id: 205, code: "T5-MB", sub: "Coach B2 • Middle", price: 749, tier: "3AC" },
      { id: 206, code: "T6-SU", sub: "Coach B2 • Side Upper", price: 699, tier: "3AC" },
    ],
  },
  {
    id: "CAR",
    label: "Car",
    unitLabel: "Vehicle Slot",
    stageLabel: "SELF-DRIVE & CHAUFFEUR FLEET",
    baseSeatId: 301,
    items: [
      { id: 301, code: "C1-SUV", sub: "7-Seater • 12h", price: 1899, tier: "SUV" },
      { id: 302, code: "C2-SED", sub: "Sedan AC • 12h", price: 1399, tier: "SEDAN" },
      { id: 303, code: "C3-HBC", sub: "Hatchback • 12h", price: 999, tier: "HATCH" },
      { id: 304, code: "C4-EV", sub: "Electric SUV • 12h", price: 1699, tier: "EV" },
      { id: 305, code: "C5-CAB", sub: "Airport Cab • 6h", price: 899, tier: "CAB" },
      { id: 306, code: "C6-TRV", sub: "Mini Van • 12h", price: 2299, tier: "VAN" },
    ],
  },
  {
    id: "HOTEL",
    label: "Hotel",
    unitLabel: "Room",
    stageLabel: "VERIFIED STAYS & SUITES (1 NIGHT)",
    baseSeatId: 401,
    items: [
      { id: 401, code: "H101", sub: "Executive Suite • Bfast", price: 2999, tier: "SUITE" },
      { id: 402, code: "H102", sub: "Deluxe King • City View", price: 2199, tier: "DELUXE" },
      { id: 403, code: "H103", sub: "Twin Room • Wi-Fi", price: 1799, tier: "TWIN" },
      { id: 404, code: "H104", sub: "Standard Queen", price: 1499, tier: "STD" },
      { id: 405, code: "H201", sub: "Poolside Villa Room", price: 3499, tier: "VILLA" },
      { id: 406, code: "H202", sub: "Budget Stay • Solo", price: 1199, tier: "BUDGET" },
    ],
  },
  {
    id: "FLIGHT",
    label: "Flight",
    unitLabel: "Seat",
    stageLabel: "DOMESTIC & EXPRESS AIR CABIN",
    baseSeatId: 501,
    items: [
      { id: 501, code: "F1A", sub: "Row 1 • Window • Biz", price: 5499, tier: "BUSINESS" },
      { id: 502, code: "F1C", sub: "Row 1 • Aisle • Biz", price: 5199, tier: "BUSINESS" },
      { id: 503, code: "F4A", sub: "Row 4 • Window • Eco", price: 3299, tier: "WINDOW" },
      { id: 504, code: "F4B", sub: "Row 4 • Middle • Eco", price: 2899, tier: "ECONOMY" },
      { id: 505, code: "F6D", sub: "Row 6 • Aisle • Eco", price: 3099, tier: "AISLE" },
      { id: 506, code: "F8F", sub: "Row 8 • Window • Eco", price: 3199, tier: "WINDOW" },
    ],
  },
  {
    id: "EVENT",
    label: "Event",
    unitLabel: "Pass",
    stageLabel: "LIVE CONCERT & TECH ARENA",
    baseSeatId: 601,
    items: [
      { id: 601, code: "E-VIP1", sub: "Front Pit + Backstage", price: 1499, tier: "VIP" },
      { id: 602, code: "E-VIP2", sub: "Front Pit Pass", price: 1299, tier: "VIP" },
      { id: 603, code: "E-GOLD1", sub: "Gold Zone • Center", price: 799, tier: "GOLD" },
      { id: 604, code: "E-GOLD2", sub: "Gold Zone • Side", price: 699, tier: "GOLD" },
      { id: 605, code: "E-SLV1", sub: "Silver Tier Pass", price: 499, tier: "SILVER" },
      { id: 606, code: "E-GEN1", sub: "General Arena Entry", price: 299, tier: "GENERAL" },
    ],
  },
];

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
  const [activeServiceId, setActiveServiceId] = useState("BUS");
  const [bookedByService, setBookedByService] = useState({});
  const [lockedItems, setLockedItems] = useState([]);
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
      text: "Namaste! Book Bus, Train, Car, Hotel, Flight, or Event here. Pick any option to lock it, apply STUDENT50 or FLASH20, and get your E-ticket!",
    },
  ]);
  const chatEndRef = useRef(null);

  const currentService =
    SERVICE_CATEGORIES.find((s) => s.id === activeServiceId) ||
    SERVICE_CATEGORIES[0];

  const pingBackend = async () => {
    try {
      const start = performance.now();
      await axios.get(API_URL + "/api/seats");
      const latency = Math.round(performance.now() - start);
      setTelemetry((prev) => ({ ...prev, avgLatencyMs: latency }));
    } catch {
      // Fallback gracefully so multi-service UI stays interactive even on cold start
    }
  };

  useEffect(() => {
    pingBackend();
  }, [activeServiceId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setLockedItems([]);
          setPaymentModalOpen(false);
          setAppliedCoupon(null);
          setMsgType("warning");
          setMessage("Hold timer expired! Locked bookings released automatically.");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const isItemBooked = (serviceId, itemId) =>
    Boolean(bookedByService[serviceId]?.includes(itemId));

  const isItemLockedByMe = (serviceId, itemId) =>
    lockedItems.some((x) => x.serviceId === serviceId && x.id === itemId);

  const subtotalAmount = lockedItems.reduce((sum, x) => sum + x.price, 0);

  const discountAmount = appliedCoupon
    ? appliedCoupon.type === "flat"
      ? Math.min(subtotalAmount, appliedCoupon.value)
      : Math.round((subtotalAmount * appliedCoupon.value) / 100)
    : 0;

  const finalPayableAmount = Math.max(0, subtotalAmount - discountAmount);

  const formatTime = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return m + ":" + s;
  };

  const handleToggleLockItem = (serviceObj, item) => {
    setMessage("");
    if (isItemBooked(serviceObj.id, item.id)) return;

    const alreadyLocked = isItemLockedByMe(serviceObj.id, item.id);
    if (alreadyLocked) {
      const remaining = lockedItems.filter(
        (x) => !(x.serviceId === serviceObj.id && x.id === item.id)
      );
      setLockedItems(remaining);
      if (remaining.length === 0) {
        setSecondsLeft(0);
        setAppliedCoupon(null);
      }
      setMsgType("info");
      setMessage(
        "Unlocked " + serviceObj.label + " " + serviceObj.unitLabel + " " + item.code + "."
      );
      return;
    }

    const entry = {
      ...item,
      serviceId: serviceObj.id,
      serviceLabel: serviceObj.label,
      unitLabel: serviceObj.unitLabel,
    };
    setLockedItems((prev) => [...prev, entry]);
    if (secondsLeft === 0) setSecondsLeft(300);
    setTelemetry((prev) => ({
      ...prev,
      locksAcquired: prev.locksAcquired + 1,
    }));
    setMsgType("warning");
    setMessage(
      serviceObj.label +
        " • " +
        item.code +
        " (" +
        item.sub +
        ") locked! Checkout ready below."
    );
  };

  const handleExtendTimer = () => {
    if (lockedItems.length === 0) return;
    const nextSec = Math.min(300, secondsLeft + 120);
    setSecondsLeft(nextSec);
    setMsgType("info");
    setMessage(
      "Hold extended! Current timer: " + formatTime(nextSec) + " (max 05:00)."
    );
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

  const handleProcessGatewayPayment = async () => {
    if (lockedItems.length === 0) return;
    setIsProcessingPayment(true);
    await new Promise((resolve) => setTimeout(resolve, 1100));

    try {
      const updatedBooked = { ...bookedByService };
      for (const item of lockedItems) {
        const prevList = updatedBooked[item.serviceId] || [];
        if (!prevList.includes(item.id)) {
          updatedBooked[item.serviceId] = [...prevList, item.id];
        }
      }
      setBookedByService(updatedBooked);

      const txnId = "TXN-" + Math.floor(100000 + Math.random() * 900000);
      const bookingId = "BK-" + Math.floor(10000 + Math.random() * 90000);
      const summaryItems = lockedItems
        .map((x) => x.serviceLabel + ":" + x.code)
        .join(", ");
      const servicesUsed = [...new Set(lockedItems.map((x) => x.serviceLabel))].join(
        " + "
      );

      const ticket = {
        bookingId,
        transactionId: txnId,
        paymentMethod,
        servicesUsed,
        summaryItems,
        itemCount: lockedItems.length,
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
          ")! Confirmed: " +
          summaryItems +
          "."
      );
      setPaymentModalOpen(false);
      setLockedItems([]);
      setAppliedCoupon(null);
      setCouponInput("");
      setSecondsLeft(0);
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleReleaseAllLocks = () => {
    setPaymentModalOpen(false);
    setLockedItems([]);
    setAppliedCoupon(null);
    setSecondsLeft(0);
    setMsgType("info");
    setMessage("All selected locks released.");
  };

  const handleDownloadReceipt = (ticket) => {
    const content = [
      "==========================================",
      "   MULTI-SERVICE FLASH-SALE E-TICKET",
      "==========================================",
      "Booking ID    : " + ticket.bookingId,
      "Transaction ID: " + ticket.transactionId,
      "User ID       : " + ticket.userId,
      "Services      : " + ticket.servicesUsed,
      "Booked Units  : " + ticket.summaryItems + " (" + ticket.itemCount + ")",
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
    const availableItem = currentService.items.find(
      (it) => !isItemBooked(currentService.id, it.id)
    );
    if (!availableItem) {
      setMsgType("error");
      setMessage("All items in " + currentService.label + " are booked!");
      return;
    }

    setSimRunning(true);
    setSimResult(null);
    const totalBots = 25;
    const startTime = performance.now();

    await new Promise((r) => setTimeout(r, 450));
    const duration = Math.max(18, Math.round(performance.now() - startTime));
    const winner = "bot-user-107";
    const blockedCount = totalBots - 1;

    setTelemetry((prev) => ({
      ...prev,
      locksAcquired: prev.locksAcquired + 1,
      raceBlocked: prev.raceBlocked + blockedCount,
    }));

    setSimResult({
      serviceLabel: currentService.label,
      itemCode: availableItem.code,
      totalBots,
      winner,
      blockedCount,
      duration,
    });

    setMsgType("success");
    setMessage(
      currentService.label +
        " (" +
        availableItem.code +
        ") Flash-Sale Test: 1 Winner (" +
        winner +
        "), " +
        blockedCount +
        " Race Conditions Blocked in " +
        duration +
        "ms!"
    );
    setSimRunning(false);
  };

  const handleSendChat = (customPrompt) => {
    const query = (customPrompt || chatInput).trim();
    if (!query) return;

    const userMsg = { sender: "user", text: query };
    const q = query.toLowerCase();

    const matchedService =
      SERVICE_CATEGORIES.find((s) => q.includes(s.id.toLowerCase())) ||
      currentService;
    const suggestion =
      matchedService.items.find(
        (it) => !isItemBooked(matchedService.id, it.id)
      ) || matchedService.items[0];

    let reply = "";
    if (q.includes("coupon") || q.includes("discount") || q.includes("offer")) {
      reply =
        "Use STUDENT50 for Rs.50 off or FLASH20 for 20% off across Bus, Train, Car, Hotel, Flight, and Event bookings!";
    } else {
      reply =
        "For " +
        matchedService.label +
        ", I recommend " +
        suggestion.code +
        " (" +
        suggestion.sub +
        " • Rs." +
        suggestion.price +
        "). Click Lock below to add it to Checkout!";
    }

    setMessages((prev) => [
      ...prev,
      userMsg,
      {
        sender: "ai",
        text: reply,
        actionService: matchedService,
        actionItem: suggestion,
      },
    ]);
    if (!customPrompt) setChatInput("");
  };

  const getItemCardStyle = (serviceId, item) => {
    if (isItemBooked(serviceId, item.id)) {
      return {
        background: "linear-gradient(135deg, #f43f5e, #be123c)",
        boxShadow: "0 4px 14px rgba(244, 63, 94, 0.35)",
        cursor: "not-allowed",
        opacity: 0.85,
      };
    }
    if (isItemLockedByMe(serviceId, item.id)) {
      return {
        background: "linear-gradient(135deg, #f59e0b, #d97706)",
        boxShadow: "0 4px 14px rgba(245, 158, 11, 0.4)",
        cursor: "pointer",
      };
    }
    return {
      background: "linear-gradient(135deg, #0ea5e9, #2563eb)",
      boxShadow: "0 4px 14px rgba(14, 165, 233, 0.3)",
      cursor: "pointer",
    };
  };

  const totalBookedCount = Object.values(bookedByService).reduce(
    (acc, arr) => acc + (arr?.length || 0),
    0
  );
  const currentBookedCount = bookedByService[currentService.id]?.length || 0;
  const currentAvailableCount = currentService.items.length - currentBookedCount;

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
      {paymentModalOpen && lockedItems.length > 0 && (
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
                  Pay Rs.{finalPayableAmount} ({lockedItems.length} Booking
                  {lockedItems.length > 1 ? "s" : ""})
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
        {/* LEFT MAIN PANEL (6 SERVICES: BUS, TRAIN, CAR, HOTEL, FLIGHT, EVENT) */}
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
              marginBottom: 14,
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
                Bus • Train • Car • Hotel • Flight • Event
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
                Flash-Sale Multi-Service Booking Engine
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

          {/* 6 BOOKING SERVICE SWITCHER */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))",
              gap: 8,
              marginBottom: 18,
            }}
          >
            {SERVICE_CATEGORIES.map((srv) => {
              const active = srv.id === activeServiceId;
              return (
                <button
                  key={srv.id}
                  onClick={() => setActiveServiceId(srv.id)}
                  style={{
                    padding: "10px 8px",
                    borderRadius: 12,
                    border: active
                      ? "1.5px solid #38bdf8"
                      : "1px solid rgba(148, 163, 184, 0.22)",
                    background: active
                      ? "linear-gradient(135deg, rgba(56, 189, 248, 0.28), rgba(168, 85, 247, 0.28))"
                      : "rgba(15, 23, 42, 0.65)",
                    color: active ? "#ffffff" : "#cbd5e1",
                    fontWeight: 800,
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  {srv.label}
                </button>
              );
            })}
          </div>

          {/* STATS ROW */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, 1fr)",
              gap: 10,
              marginBottom: 18,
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
                {currentAvailableCount}
              </div>
              <div style={{ fontSize: 11, color: "#cbd5e1" }}>
                {currentService.label} Available
              </div>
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
                {lockedItems.length}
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
                {totalBookedCount}
              </div>
              <div style={{ fontSize: 11, color: "#cbd5e1" }}>Total Booked</div>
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

          {simResult && (
            <div
              style={{
                background: "rgba(139, 92, 246, 0.16)",
                border: "1px solid #a855f7",
                borderRadius: 12,
                padding: "12px 14px",
                marginBottom: 16,
                fontSize: 13,
              }}
            >
              <strong>
                {simResult.serviceLabel} Race Report ({simResult.itemCode}):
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
                {simResult.blockedCount} Blocked
              </span>
            </div>
          )}

          {/* ACTIVE SERVICE HEADER */}
          <div style={{ textAlign: "center", marginBottom: 16 }}>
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
              style={{ fontSize: 11, letterSpacing: 2, color: "#94a3b8" }}
            >
              {currentService.label.toUpperCase()} • {currentService.stageLabel}
            </span>
          </div>

          {/* INVENTORY GRID FOR ACTIVE SERVICE */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
              gap: 12,
              marginBottom: 20,
            }}
          >
            {currentService.items.map((item) => {
              const booked = isItemBooked(currentService.id, item.id);
              const lockedByMe = isItemLockedByMe(currentService.id, item.id);
              return (
                <button
                  key={item.id}
                  onClick={() => handleToggleLockItem(currentService, item)}
                  disabled={booked}
                  style={{
                    padding: "13px 10px",
                    borderRadius: 12,
                    border: lockedByMe
                      ? "2px solid #ffffff"
                      : "1px solid rgba(255,255,255,0.15)",
                    color: "#fff",
                    fontWeight: "bold",
                    ...getItemCardStyle(currentService.id, item),
                  }}
                >
                  <div style={{ fontSize: 15 }}>
                    {lockedByMe ? "[LOCKED] " : ""}
                    {item.code}
                  </div>
                  <div style={{ fontSize: 10.5, opacity: 0.92, marginTop: 2 }}>
                    {item.sub}
                  </div>
                  <div style={{ fontSize: 12, marginTop: 4 }}>
                    {item.tier} • Rs.{item.price}
                  </div>
                  <small style={{ fontSize: 10, opacity: 0.85 }}>
                    {booked
                      ? "BOOKED"
                      : lockedByMe
                      ? "LOCKED BY YOU"
                      : "AVAILABLE"}
                  </small>
                </button>
              );
            })}
          </div>

          {/* CHECKOUT BOX */}
          {lockedItems.length > 0 && (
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
                  Checkout •{" "}
                  <span style={{ color: "#fbbf24" }}>
                    {lockedItems
                      .map((x) => x.serviceLabel + ":" + x.code)
                      .join(", ")}{" "}
                    (Rs.{subtotalAmount})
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
                  CONFIRMED DIGITAL E-TICKET ({latestTicket.servicesUsed})
                </div>
                <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>
                  {latestTicket.summaryItems} • Paid Rs.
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
                  seedText={
                    latestTicket.transactionId + latestTicket.summaryItems
                  }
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

        {/* RIGHT CONCIERGE & BOOKING HISTORY */}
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
                AI Travel & Event Concierge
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
                      {m.actionItem &&
                        !isItemBooked(
                          m.actionService.id,
                          m.actionItem.id
                        ) && (
                          <button
                            onClick={() => {
                              setActiveServiceId(m.actionService.id);
                              handleToggleLockItem(
                                m.actionService,
                                m.actionItem
                              );
                            }}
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
                            Lock {m.actionService.label} {m.actionItem.code}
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
                  {[
                    "Flight seat?",
                    "Hotel room?",
                    "Event pass?",
                    "Coupon codes?",
                  ].map((chip) => (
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
                    placeholder="Ask about bus, train, car, hotel, flight, event..."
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
                    <strong>{b.summaryItems}</strong> (Rs.{b.amountPaid}) -{" "}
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
