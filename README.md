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

To create the first system administrator without seeding or clearing data, run `npm run admin:bootstrap` from `server/` (or `npm run admin:bootstrap --prefix .\server` from the repository root). It prompts for the admin credentials, hides password input, and refuses to create another admin once one exists. After bootstrapping, sign in and create a facility manager for each facility. Keep MongoDB credentials private and only run the command against the intended database.

## Account access

- People can request access at `/register`. They verify their mobile number with an SMS code; the request stays pending until a manager for the selected facility approves it.
- A system administrator creates one `facility_manager` account for each facility. That manager reviews requests and can invite people individually or from a CSV with `name,email,phone` headers (up to 100 rows).
- Invitations are sent by SMS as single-use links that expire after seven days. The recipient chooses a password when activating the account. Public registration and invitations cannot grant system administrator, finance, or inspector roles.
- Before farmer signup, a collection clerk registers the farmer from the collection point’s Farmers page; a system admin can also create the profile and select an active collection point. The farmer then requests access at `/register` and verifies the same phone number on that profile.
- SMS verification and invitations require `SMS_PROVIDER=africastalking`, `AT_API_KEY`, and `AT_USERNAME` in production. The console provider is development-only and logs SMS messages locally.

## Routes

- `/` — public landing page
- `/login` — API sign-in or an explicitly local sample preview
- `/register` — request facility access
- `/accept-invitation` — activate an invitation received by SMS
- `/shop` — public shopper catalog and checkout preview
- `/workspace/:role/*` — authenticated operations workspace

## Validation

- `npm test` — frontend tests
- `npm run build` — frontend production build
- `npm test --prefix server` — API tests
- `npm run lint --prefix server` — API lint

## Stack

- Frontend: React 18, Vite, React Router, Lucide icons
- Backend: Node.js, Express, Mongoose, MongoDB
