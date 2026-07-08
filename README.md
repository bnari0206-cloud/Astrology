# Nakshatra — run it locally

```
nakshatra-app/
├── backend/
│   ├── server.js       Express server (holds the API key, proxies to Claude)
│   ├── package.json
│   ├── .env.example    copy to .env and add your key
│   └── .gitignore
├── frontend/
│   └── index.html      the whole frontend (HTML + CSS + JS, no build step)
└── README.md
```

## Why a backend at all?

The chart math (planets, houses, nakshatra, dasha, numerology) all runs
**in the browser** — no server or API key needed for that part, and it's
always accurate regardless of network conditions.

Only the written *interpretation* (personality, love, career, etc.) comes
from Claude. An API key must never live in frontend JavaScript — anyone
could open dev tools and steal it — so the backend holds the key and
forwards the request. If the backend or API is ever unreachable, the
frontend automatically falls back to a template reading built from the
same real chart data, so the app never breaks.

## 1. Prerequisites

- Node.js 18 or newer (`node -v` to check — v18+ has built-in `fetch`)
- An Anthropic API key from https://console.anthropic.com/settings/keys

## 2. Install

```bash
cd nakshatra-app/backend
npm install
```

## 3. Configure your API key

```bash
cp .env.example .env
```

Open `backend/.env` and paste in your key:

```
ANTHROPIC_API_KEY=sk-ant-...your-real-key...
MODEL_NAME=claude-sonnet-5
PORT=3000
```

`MODEL_NAME` and `PORT` are optional — sensible defaults are used if you
leave them out. Swap `MODEL_NAME` to `claude-haiku-4-5-20251001` if you
want faster/cheaper interpretations, or another current model string.

## 4. Run it

```bash
npm start
```

(still inside `backend/` — this also serves `../frontend` automatically)

Then open **http://localhost:3000**.

You should see in the terminal:
```
✦ Nakshatra server running at http://localhost:3000
   Serving frontend from .../nakshatra-app/frontend
```

## 5. Try it without an API key (optional)

If you skip step 3, the app still runs fully — fill in the form and
submit. The real chart, wheel, nakshatra, dasha, and numerology all
still compute correctly; only the written reading will use the local
template instead of Claude, with a small banner saying so.

## Opening the frontend on its own

`frontend/index.html` is plain static HTML/CSS/JS with no build step,
so you *can* open it directly in a browser or serve it from any static
host. If you do that separately from `backend/`, just make sure the
backend is reachable at `/api/reading` from wherever the frontend is
served (e.g. run both on the same origin, or add a reverse proxy) —
otherwise the AI reading call will fail and it'll just use the local
template fallback instead.

## Deploying beyond your own machine

- Keep `.env` out of version control (already handled by `.gitignore`).
- Set `ANTHROPIC_API_KEY` as a platform environment variable/secret instead.
- The built-in rate limiter in `server.js` is intentionally minimal
  (in-memory, per-process) — fine for personal or small use, but swap in
  a real rate limiter (e.g. `express-rate-limit` with Redis) before
  exposing this publicly at any scale.
- Put it behind HTTPS (most hosts do this for you automatically).

## Troubleshooting

- **"ANTHROPIC_API_KEY is not configured"** — you haven't created `.env`
  in `backend/`, or it's missing the key. The app still works via the
  fallback reading.
- **Port already in use** — set a different `PORT` in `.env`.
- **`npm install` fails** — make sure you're on Node 18+ and have a
  working internet connection to the npm registry.
