# DairyFlow

DairyFlow connects public dairy information with authenticated operations for collections, quality, cold storage, transfers, processing, orders, farmers, facilities, alerts, and traceability.

## Get started

Requirements: Node.js 20.19+ and MongoDB.

1. Install dependencies from the repository root with `npm install`.
2. Copy `server/.env.example` to `server/.env`, set a private MongoDB URI, and replace `JWT_ACCESS_SECRET` with a random value of at least 32 characters.
3. Start the API and frontend with `npm run dev`.
4. Open `http://localhost:5173`. The frontend proxies `/api` requests to the API on port 5000.

The frontend is in `client/`; the API is in `server/`. Root scripts operate on these folders only. Local sample preview is available from the sign-in page; authenticated workspaces require an API account.

To populate a development database, run `npm run seed --prefix server`. **Seeding drops the configured database first.** Set `SEED_PASSWORD` before seeding if you need a non-default development password. Demo sign-in accounts are printed after seeding.

## Routes

- `/` — public landing page
- `/login` — API sign-in or an explicitly local sample preview
- `/shop` — public shopper catalog and checkout preview
- `/workspace/:role/*` — authenticated operations workspace

## Validation

- `npm test` — frontend tests
- `npm run build` — frontend production build
- `npm test --prefix server` — API tests (MongoDB required by the test setup)
- `npm run lint --prefix server` — API lint

## Stack

- Frontend: React 18, Vite, React Router, Lucide icons
- Backend: Node.js, Express, Mongoose, MongoDB
