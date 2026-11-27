# InternGuard – Internship Fraud Detection Platform for AICTE
Stack: Next.js 14 (React + Node API routes) · MongoDB · Mongoose · JWT auth

## Run
1. Install MongoDB locally (or use an Atlas URI)
2. `cp .env.example .env.local` and edit values
3. `npm install && npm run dev`
4. Open http://localhost:3000, then on the Dashboard click **Load demo data**
   (admin login: admin@aicte.local / Admin@123)

## How it works
- `lib/scoring.js` – rule engine: CIN format, website/email signals, red-flag phrases, fee demands, complaint history -> trust score 0-100
- Home page runs the engine live in the browser while you type; "Run full check" calls `/api/verify` which adds DB history and saves the check
- Students register, report companies; admins verify complaints; 3 verified complaints auto-move a company to Watchlist
