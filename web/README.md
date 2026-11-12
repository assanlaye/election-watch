# Election Watch — product site

Public marketing landing for Election Watch (UTGSU campus elections).

## Run

```bash
cd web
npm install
npm run dev
```

Opens at [http://localhost:3000](http://localhost:3000).

## Deploy (Vercel)

Host `web/` separately from the API/admin (`backend/` on port 4000).

1. Push this repo to GitHub (or deploy from the CLI).
2. In Vercel: **Add New Project** → import the repo.
3. Set **Root Directory** to `web`.
4. Framework: Next.js. Build: `npm run build`.
5. In Vercel project **Environment Variables**, set:
   - `DATABASE_URL` — Neon pooled connection string (required)
   - `RESEND_API_KEY` — from [resend.com](https://resend.com) (recommended)
   - `WAITLIST_NOTIFY_EMAIL` — defaults to `sainealassan80@gmail.com`
6. Deploy.

CLI (from `web/`, so Root Directory is this app):

```bash
cd web
npx vercel --yes
npx vercel --prod --yes
```

### Waitlist (professional flow)

`POST /api/waitlist`:

1. **Save** to Neon Postgres table `waitlist_signups` (`DATABASE_URL`) — source of truth.
2. **Email** you via Resend (`RESEND_API_KEY`) — best-effort after a successful save.

Copy [`.env.example`](.env.example) into `.env.local` for local overrides. Never commit secrets.
