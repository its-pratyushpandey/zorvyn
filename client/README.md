# Finance Dashboard Client

Vite + React frontend for the Finance Dashboard system.

## Key tech

- React Router (routing)
- Zustand (auth state)
- React Query + Axios (data fetching/caching)
- Tailwind CSS (UI)
- Recharts (charts)

## Run

From the repo root:

```bash
npm run dev
```

## Environment

### Vercel (recommended)

Do **not** set `VITE_API_BASE_URL`.

- Production builds default to `/api/v1`
- [vercel.json](vercel.json) proxies `/api/v1/*` to the Render backend
- This avoids browser CORS issues

### Direct-to-Render (alternative)

If you want the browser to call Render directly, set:

```bash
VITE_API_BASE_URL=https://zorvyn-finance-backend-1-hp75.onrender.com
```

In this mode, make sure the backend has `CORS_ORIGIN=https://<your-vercel-domain>`.

The full project documentation (architecture, API, setup, assumptions, and requirement mapping) lives in the root README.
"# Zorvyn-Finance-Frontend" 
