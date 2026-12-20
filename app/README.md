# Election Watch — student app

Expo student client for campus elections. Full product setup lives in the [root README](../README.md).

## Run

```bash
cd app
npm install
npx expo start
```

| Target | Command / URL |
|---|---|
| Expo Go / dev | `npx expo start` |
| Web | `npx expo start --web` → [http://localhost:8081](http://localhost:8081) |
| Android | `npm run android` |

## Environment

Create `app/.env`:

```env
EXPO_PUBLIC_API_BASE_URL=http://localhost:4000
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
```

- Same machine or Expo web: `http://localhost:4000`
- Physical phone: use the computer's LAN IP
- Production PWA on `electionwatch.live`: same-origin `/api`

Restart Expo after changing env. Use `npx expo start -c` if a stale URL is cached.

## Notes

- Routing is file-based under `src/app`
- Clerk email OTP handles student sign-in
- Public election data comes from `GET /api/public/app-data`
- Eligibility comes from `GET /api/public/voter-eligibility`
- Ballots go to `POST /api/voter/ballots`
