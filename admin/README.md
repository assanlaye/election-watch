# Election Watch Admin

Vite + React admin shell for Election Watch. Talks to the Hono API (JWT in `sessionStorage`).

## Setup

```bash
npm install
npm run dev
```

Opens **http://localhost:5173**. Proxies `/api` to `http://localhost:4000`.

Optional: set `VITE_API_BASE_URL` if the API is not on localhost:4000 via the Vite proxy.

## Login

- Superadmin: `admin` / `admin123` (backend env defaults)
- Demo officer: `officer1` / `officer123` (seeded)
