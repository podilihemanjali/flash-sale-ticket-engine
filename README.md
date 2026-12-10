# Flash-Sale Multi-Service Booking Engine

A full-stack ticket, slot, and reservation platform supporting **6 booking categories** (**Bus, Train, Car, Hotel, Flight, and Event**) with temporary item locking, hold-timer extension, promo coupons, simulated payment checkout, QR E-ticket passes, concurrency stress simulation, AI concierge, and installable PWA support.

## Live Demo & Repository
- **Frontend App:** `https://ticket-booking-frontend-branch-main.onrender.com`
- **Backend API:** `https://flash-sale-ticket-engine.onrender.com`
- **Repository:** `flash-sale-ticket-engine`

## Key Features
- **6 Service Categories:** Switch across **Bus**, **Train**, **Car**, **Hotel**, **Flight**, and **Event** inventories with tier pricing and availability states.
- **Lock & Hold Timer:** Select available units to lock them with a countdown timer (`05:00`) and extend hold time (`+2m Extend`) up to the cap, or release locks anytime.
- **Coupons & Checkout Gateway:** Apply promo codes (`STUDENT50`, `FLASH20`) and complete bookings via simulated **UPI**, **Card**, or **NetBanking** flows (including payment failure/release handling).
- **Digital E-Ticket Pass & Receipt:** Generates a confirmation pass with a QR verification matrix, printable view, downloadable `.txt` receipt, and session booking history.
- **25-Bot Concurrency Simulator:** Simulates simultaneous lock requests to demonstrate race-condition blocking and response latency.
- **AI Travel & Event Concierge:** Suggests options across categories and coupon codes with quick-lock actions.
- **Installable PWA:** Configured with `public/manifest.json`, SVG app icon (`public/icon-192.svg`), and mobile web app meta tags in `index.html`.

## Tech Stack
- **Frontend:** React (Vite), Axios, Web Manifest (PWA)
- **Backend & Data Layer:** Node.js, Express, Redis, PostgreSQL
- **Deployment:** Render
