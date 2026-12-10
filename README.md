# 🎟️ Distributed Flash-Sale & High-Concurrency Ticket Booking Engine

A high-concurrency ticket booking system engineered to prevent double-booking and race conditions during flash-sale traffic spikes using **Redis distributed locking** and **PostgreSQL ACID transactions**.

## 🌐 Live Demo
- **Frontend (React + Vite):** https://ticket-booking-frontend-branch-main.onrender.com
- **Backend API (Node.js + Express):** https://flash-sale-ticket-engine.onrender.com/api/seats

## 🏗️ System Architecture & Concurrency Flow
1. **Atomic Seat Locking (`POST /api/seats/:id/lock`):** Uses Redis `SET key value NX EX 300` to atomically acquire a 5-minute exclusive lock on a seat, blocking concurrent requests for the same seat in O(1) time.
2. **Real-Time TTL Expiry:** If payment is not completed within 300 seconds, Redis automatically expires the lock and releases the seat back to `AVAILABLE`.
3. **ACID-Compliant Confirmation (`POST /api/bookings/confirm`):** Verifies lock ownership in Redis, commits the booking inside a PostgreSQL transaction (`BEGIN ... COMMIT` with row-level locking), generates a unique Booking ID, and clears the temporary lock.
4. **Instant Rollback (`POST /api/bookings/release`):** Releases the Redis lock and resets seat status immediately if payment fails or is cancelled.

## 🛠️ Tech Stack
- **Frontend:** React (Vite), Axios, CSS Grid
- **Backend:** Node.js, Express.js
- **Caching & Distributed Locking:** Redis (`SET NX EX`)
- **Database:** PostgreSQL
- **Deployment:** Render (Web Service & Static Site)
