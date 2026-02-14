# BusStatus (TDX) — Mobile web app (Vite + Express)

A stylish, phone-like HTML+JavaScript app to search Taiwan bus routes and view arrival ETAs.

## Why there is a backend

TDX uses `client_id` + `client_secret` to obtain an access token. **Secrets must never ship to the browser**, so this repo includes an Express proxy server.

## Setup

1) Install deps

```bash
cd F:\openClaw\BusStatus
npm install
```

2) Create `.env`

```bash
copy .env.example .env
```

Fill:
- `TDX_CLIENT_ID`
- `TDX_CLIENT_SECRET`

3) Run dev (server + web)

```bash
npm run dev
```

- Web: http://localhost:5173
- API health: http://localhost:8787/api/health

### Test on phone (same Wi‑Fi)

Vite runs with `--host`, so open:
- `http://<your-lan-ip>:5173` on your phone

## Production

```bash
npm run build
npm start
```

Server will serve the built frontend from `dist/`.

## API endpoints

- `GET /api/routes?city=Taipei&q=202`
- `GET /api/eta?city=Taipei&route=202`
- `GET /api/realtime?city=Taipei&route=202` (optional bundle: A1 + A2)
