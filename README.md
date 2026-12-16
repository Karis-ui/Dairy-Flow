# DairyFlow

DairyFlow keeps its existing public landing page and shopper catalog, with DairyTrace providing the authenticated operations dashboard and API.

## Get started

Requirements: Node.js 20.19+ and MongoDB.

1. Install root tools with `npm install`.
2. Install the DairyTrace apps with `npm ci --prefix dairytrace/client` and `npm ci --prefix dairytrace/server`.
3. Configure `dairytrace/server/.env` from `.env.example`.
4. Run `npm run dev` from the project root.
5. Open `http://localhost:5173`.

## UI routes

- `/` — public landing page when signed out; DairyTrace dashboard when signed in
- `/login` — DairyTrace sign-in
- `/shop` — public shopper catalog, basket, and local checkout preview
- Authenticated operations routes — collections, quality, cold storage, transfers, processing, orders, payments, farmers, facilities, traceability, and alerts

The former public landing page and shop remain available to visitors. Role cards route to sign-in; successful sign-in opens the user's authorized DairyTrace workspace.

## Frontend structure

- `client/src/pages/` retains the public landing and shop pages.
- `client/src/public.css` styles the public pages with a blue accent palette consistent with DairyTrace.
- `dairytrace/client/src/` contains authenticated dashboard routes and public-page adapters.
- `dairytrace/server/` contains the API used by authenticated workspaces.

Run `npm test` for DairyTrace client tests and `npm run build` for a production client build.

## Stack

- Frontend: React 18, Vite, React Router, Tailwind, Lucide icons
- Backend: Node.js, Express, Mongoose
- Database: MongoDB
