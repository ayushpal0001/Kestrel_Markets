# Deployment guide (Kestrel Markets)

Current status: the code can be deployed, but `REAL_MONEY_ENABLED` must stay **false** until the cashier, KYC, admin and payment-webhook work described in `REAL_MONEY_READINESS.md` is complete. This guide covers a public demo/staging deploy and the path to real money.

## Target topology

- Web: Vercel (Next.js App Router), domain `https://kestrel.markets`.
- API: Railway, Render or Fly.io (NestJS), public HTTPS URL `https://api.kestrel.markets` or the platform URL.
- Database: managed PostgreSQL (Railway/Render/Fly or Neon/Supabase). Do not use the embedded local PostgreSQL cluster in production.
- Redis/BullMQ: not required for the current polling/in-process sweeper, but required before multiple API instances or real-money settlement scale.
- HTTPS and a managed secret store from the platform; never commit `.env`.

## 1. GitHub

The local repository is initialized and committed. Create a remote repository (private is fine) and push:

```bash
cd kestrel
git remote add origin git@github.com:<you>/kestrel-markets.git
git push -u origin main
```

If you prefer to create the repo from the GitHub web UI, push with the URL it gives you. Do not commit `.env`, `data/`, logs or local database files; they are ignored.

## 2. Web on Vercel

1. Import the GitHub repository in Vercel.
2. Set **Root Directory** to `apps/web`.
3. Framework: Next.js (auto-detected). Build: `pnpm build`. Install: `pnpm install --frozen-lockfile` (pnpm workspace lock at the repo root).
4. Environment variables:
   - `NEXT_PUBLIC_API_URL=https://api.example.com/api` (the API origin, including `/api` only if your URL already includes it; the client appends `/api`, so use the API origin without `/api` if `apiFetch` adds it).
5. Deploy. Open the deployment URL and check `/en`, `/en/terminal`, `/en/signup`.

If Vercel's workspace install complains, use a single lockfile/build command at the repo root or move the web app to its own repository/package.

## 3. API on Railway/Render/Fly

Use the repo root as the service root.

Build command:

```bash
pnpm --filter api build
```

Pre-deploy/release command:

```bash
pnpm --filter api exec prisma migrate deploy
```

Start command:

```bash
node apps/api/dist/main.js
```

Required environment variables (generate all secrets in the platform secret manager; do not paste them into chat or the repo):

- `DATABASE_URL` — managed PostgreSQL URL. Use SSL if the provider requires it.
- `JWT_SECRET` — long random value (32+ bytes).
- `JWT_REFRESH_SECRET` — different long random value.
- `CSRF_SECRET` — long random value.
- `MFA_ENCRYPTION_KEY` — 64 hex characters (32 bytes) or the format your app expects.
- `APP_URL` — web origin, e.g. `https://kestrel.markets`.
- `API_URL` — public API URL (used by mail links/OAuth).
- `COOKIE_SECURE=true`
- `COOKIE_SAME_SITE=none` if the web and API are on different sites (e.g. `vercel.app` vs `up.railway.app`); use `lax` when the API is a subdomain of the web site's registrable domain.
- `CORS_ORIGINS` — exact web origins, comma-separated, e.g. `https://kestrel.markets,https://www.kestrel.markets`.
- `NODE_ENV=production`
- `REAL_MONEY_ENABLED=false` (keep until the readiness checklist is complete).
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` — transactional email; without this, verification/reset links fall back to dev output and are not suitable for users.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` — optional OAuth; callback must be `https://api.example.com/api/auth/google/callback`.
- `FEATURE_FLAGS` — JSON; keep `realMoney:false`.

The API reads `PORT` (default 4000) and binds `0.0.0.0`; platform routers should forward to the container port.

## 4. Database

Run `prisma migrate deploy` as a pre-deploy step, not from the web process. Seed data (assets, demo users, content, tournaments) is development-oriented; do not run the full seed in production. Production assets/content need a controlled import or migration. There is no production admin bootstrap script yet.

## 5. Smoke test after deploy

```bash
curl -s https://api.example.com/api/health
curl -s https://api.example.com/api/meta
```

Then in a browser:

1. Open `/en`, sign up with a test email.
2. Complete verification using the delivered link (SMTP must be configured).
3. Log in, open `/en/terminal`.
4. Place a small demo trade (e.g. $1 / 30s), wait for settlement, confirm the result and ledger/history.
5. Check `/en/account` balance and session list; revoke a session and confirm it stops working.

For a real-money deployment, repeat these with test-mode payment credentials and a test KYC/verification flow before any live funds.

## 6. Rollback

Keep the previous deployment and database backup. Revert the Vercel/Railway deployment, restore the backup if migrations were destructive, and set `REAL_MONEY_ENABLED=false` immediately if any real-money anomaly appears.