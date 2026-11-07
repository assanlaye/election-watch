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
5. Waitlist signups email `sainealassan80@gmail.com` by default (optional: set `WAITLIST_NOTIFY_EMAIL` / `RESEND_API_KEY`).
6. Deploy.

CLI (from `web/`, so Root Directory is this app):

```bash
cd web
npx vercel --yes
npx vercel --prod --yes
```

Temporary anonymous deploy (no login) is also supported via `vercel deploy --temporary --yes` from `web/`. Claim the deployment in the browser to keep the project.

**Live (temporary):** https://fleet-prairie-jynxa8e.tmp.now  
**Claim:** https://vercel.com/claim-deployment?code=60f8f664-2003-4012-afc4-a3e4881e05f3

### Waitlist delivery

Signups hit `POST /api/waitlist` and are emailed to `WAITLIST_NOTIFY_EMAIL` (default `sainealassan80@gmail.com`):

1. **Resend** when `RESEND_API_KEY` is set (recommended for production).
2. Otherwise **FormSubmit** — on the first signup, confirm the activation email FormSubmit sends to that inbox.

Copy [`.env.example`](.env.example) for local overrides.
