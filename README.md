# Zorvyn - Finance Dashboard (MERN)

Zorvyn is a small MERN finance dashboard I built for a backend assessment.
The main goal is to show clean API design, solid data handling, and strict role-based access control (RBAC).

## Roles (RBAC)

- **Admin**: full access (users + create/update/delete transactions and budgets)
- **Analyst**: read-only access to records + analytics
- **Viewer**: read-only access to dashboard, transactions, and budgets

RBAC is enforced on the server for every request.

## What the backend supports

- **Users (Admin only)**: create users, set role, set active/inactive status
- **Transactions**: income/expense records with filters + search + pagination
  - Admin can create/update/delete (delete is a soft delete: it marks as deleted)
- **Budgets**: monthly budget lines + budget vs actual summary
  - Admin can create/update/delete (soft delete)
- **Insights (dashboard + analytics)**:
  - totals (income, expense, net)
  - trends (week/month)
  - category totals and recent activity
  - budget performance
- **Validation + errors**: Joi schemas + centralized error handler with clear messages/status codes
- **Docs**: Swagger UI at `/api-docs`
- **Tests**: Jest + Supertest (runs against an in-memory MongoDB)

## Data fields (simple)

**Transaction**

- amount
- type: `income` or `expense`
- category
- date
- description (optional)

**Budget**

- category
- month
- limit amount
- notes (optional)

## Filtering + pagination

Most list endpoints support `page` and `limit`.

- `GET /transactions`: `type`, `category`, `from`, `to`, `search`
- `GET /budgets`: `category`, `month`, `from`, `to`
- `GET /users` (Admin): `role`, `status`, `search`
- `GET /insights/dashboard` and `GET /insights/analytics`: `from`, `to`, `granularity` (`week` or `month`)

## Demo auth flow (made for quick review)

There is no signup/login UI in this demo. Instead:

1. Open the client at `/access`
2. Pick a role (Admin / Analyst / Viewer)
3. The client calls `POST /api/v1/auth/session`
4. The server returns a JWT
5. The client sends `Authorization: Bearer <token>` on every API call

Role-session auth defaults to **enabled in development/test** and **disabled in production**.

- To deploy the demo as-is (with the role picker), set `ENABLE_ROLE_SESSION_AUTH=true` on Render.
- To disable it locally, set `ENABLE_ROLE_SESSION_AUTH=false` in [server/.env.example](server/.env.example).

## Using the app (UI)

After you pick a role, you can use these pages:

- **Dashboard**: totals + trends + category charts
- **Transactions**: list/search/filter transactions (Admin can add/edit/delete)
- **Budgets**: monthly budgets and budget vs actual (Admin can add/edit/delete)
- **Analytics**: deeper trends (Admin/Analyst only)
- **Users**: manage users/roles/status (Admin only)

## Project layout

- [client/](client/) - React UI (Vite)
- [server/](server/) - Express API
  - [server/src/routes/v1/](server/src/routes/v1/) - route definitions
  - [server/src/controllers/](server/src/controllers/) - request/response handlers
  - [server/src/services/](server/src/services/) - business logic
  - [server/src/models/](server/src/models/) - Mongoose models
  - [server/src/validations/](server/src/validations/) - Joi validation
  - [server/src/middlewares/](server/src/middlewares/) - auth, RBAC, validation, error handling

## Run locally

### Prerequisites

- Node.js 18+
- MongoDB (local or Atlas)

### Setup

1) Install dependencies

```bash
npm install
```

2) Create env file

```powershell
Copy-Item server\.env.example server\.env
```

3) Update `server/.env`

Minimum: `MONGODB_URI`

4) (Optional) Seed demo users + sample data

```bash
npm run seed:quickstart
```

5) Start client + server

```bash
npm run dev
```

## Deploy (Render backend + Vercel frontend)

Deployed backend (Render): https://zorvyn-finance-backend-1-hp75.onrender.com

### Backend (Render)

1) Create a **Web Service** in Render from this repo.
2) Set **Root Directory** to `server`.
3) Build command: `npm install`
4) Start command: `npm start`
5) Set environment variables:

- `NODE_ENV=production`
- `MONGODB_URI=...`
- `JWT_SECRET=...` (32+ chars)
- `CORS_ORIGIN=https://<your-vercel-app>.vercel.app` (comma-separated if multiple)
- `ENABLE_ROLE_SESSION_AUTH=true` (required if using the `/access` role picker in production)
- Optional: `JWT_EXPIRES_IN=7d`

Useful endpoints:

- Health: `https://zorvyn-finance-backend-1-hp75.onrender.com/health`
- Swagger: `https://zorvyn-finance-backend-1-hp75.onrender.com/api-docs/`

### Frontend (Vercel)

1) Import the repo in Vercel.
2) Set **Root Directory** to `client`.
3) Framework preset: **Vite**
4) Build command: `npm run build`
5) Output directory: `dist`
6) Set environment variables:

- Recommended: do **not** set `VITE_API_BASE_URL`.
  - Production builds default to `/api/v1`, and [client/vercel.json](client/vercel.json) proxies `/api/v1/*` to the Render backend.
  - This avoids browser CORS entirely.

- Alternative (direct-to-Render): set `VITE_API_BASE_URL=https://zorvyn-finance-backend-1-hp75.onrender.com` (you can also include `/api/v1`).
  - If you use this mode, set `CORS_ORIGIN=https://zorvyn-finance-frontend-one.vercel.app` (and any other frontend domains) on Render.
- Optional: `VITE_API_TIMEOUT_MS=15000`

Note: [client/vercel.json](client/vercel.json) is included to make React Router work on refresh / deep links.

### CORS note

If you use a custom domain (or want Vercel preview deployments to work), add those origins to `CORS_ORIGIN` as a comma-separated list.

## Useful URLs (local)

- Client: http://localhost:5173
- API base: http://localhost:5000/api/v1
- Swagger docs: http://localhost:5000/api-docs
- Health check: http://localhost:5000/health

## API overview (high level)

Base: `http://localhost:5000/api/v1`

- **Auth**: `POST /auth/session`, `GET /auth/me`
- **Users (Admin)**: `POST /users`, `GET /users`, `GET /users/:id`, `PATCH /users/:id/role`, `PATCH /users/:id/status`
- **Transactions**:
  - Read (all roles): `GET /transactions`, `GET /transactions/:id`
  - Write (Admin): `POST /transactions`, `PATCH /transactions/:id`, `DELETE /transactions/:id`
- **Budgets**:
  - Read (all roles): `GET /budgets`, `GET /budgets/:id`
  - Write (Admin): `POST /budgets`, `PATCH /budgets/:id`, `DELETE /budgets/:id`
- **Insights**:
  - Dashboard (all roles): `GET /insights/dashboard`
  - Analytics (Admin/Analyst): `GET /insights/analytics`
  - Budget performance (all roles): `GET /insights/budgets`

For full request/response details, open Swagger at http://localhost:5000/api-docs.

## Scripts

From repo root:

- `npm run dev` - run server + client
- `npm test` - run server tests
- `npm run lint` - lint server + client
- `npm run seed:quickstart` - create demo users + sample data

## License

No license file is included yet.
"# zorvyn" 
"# zorvyn" 
