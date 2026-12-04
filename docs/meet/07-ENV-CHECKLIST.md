# Meet Module — Environment Checklist

Variables required for production Meet on Hetzner.  
**Do not commit secrets** — use server `.env` or secrets manager.

---

## Required (production blockers)

| Variable | Purpose | Example / Notes |
|----------|---------|-----------------|
| `NODE_ENV` | Production mode | `production` |
| `MONGODB_URI` | Meeting persistence | `mongodb://...` |
| `AUTH_SECRET` | Socket + API token signing | `openssl rand -hex 32` |
| `MEDIASOUP_ANNOUNCED_IP` | ICE candidates clients connect to | **Hetzner public IPv4** |
| `APP_URL` | Invite links, emails | `https://app.kornest.com` |

---

## Strongly recommended

| Variable | Purpose | Default if unset |
|----------|---------|------------------|
| `MEDIASOUP_LISTEN_IP` | Bind address | `0.0.0.0` |
| `MEDIASOUP_WORKER_THREADS` | Worker count | `2` → set to `CPU-2` on Hetzner |
| `MEDIASOUP_MIN_PORT` | RTC UDP range start | `40000` |
| `MEDIASOUP_MAX_PORT` | RTC UDP range end | `49999` |
| `CORS_ORIGIN` | Socket.IO CORS | Should match `APP_URL` |
| `TURN_URI` | NAT traversal | `turn:PUBLIC_IP:3478` |
| `TURN_USERNAME` | TURN auth | Must match coturn config |
| `TURN_CREDENTIAL` | TURN auth | Must match coturn config |

---

## Optional

| Variable | Purpose |
|----------|---------|
| `PORT` | HTTP server port (default `8000`) |
| `JWT_SECRET` | Alias for `AUTH_SECRET` if set |
| `SKIP_MEDIASOUP` | Dev only — skip worker init |
| `VITE_HIDE_MEETINGS` | `false` to show Meet in nav |

---

## Frontend build-time

| Variable | Purpose |
|----------|---------|
| `VITE_HIDE_MEETINGS` | Hide `/meetings` routes when `true` |

Rebuild client after changing Vite env vars.

---

## Validation rules (implement in Phase 1)

On `NODE_ENV=production` startup, **fail fast** if missing:

- [ ] `AUTH_SECRET` (or `JWT_SECRET`)
- [ ] `MEDIASOUP_ANNOUNCED_IP`
- [ ] `MONGODB_URI`

Warn (do not fail) if missing:

- [ ] `TURN_URI` — cross-network calls may fail
- [ ] `CORS_ORIGIN` — defaults to permissive

---

## Remove / fix dangerous defaults

| Current | Action |
|---------|--------|
| Hardcoded `103.187.94.138` in `mediasoup.ts` | Remove — use env only |
| `kornest-dev-auth-secret-change-me` fallback | Fail in production |

---

## Hetzner `.env` template (fill in values on server)

```env
# === Core ===
NODE_ENV=production
PORT=8000
APP_URL=https://YOUR_DOMAIN
CORS_ORIGIN=https://YOUR_DOMAIN
MONGODB_URI=mongodb://YOUR_MONGO
AUTH_SECRET=GENERATE_WITH_openssl_rand_hex_32

# === MediaSoup (Meet) ===
MEDIASOUP_ANNOUNCED_IP=YOUR_HETZNER_PUBLIC_IPV4
MEDIASOUP_LISTEN_IP=0.0.0.0
MEDIASOUP_WORKER_THREADS=6
MEDIASOUP_MIN_PORT=40000
MEDIASOUP_MAX_PORT=49999

# === TURN (coturn) ===
TURN_URI=turn:YOUR_HETZNER_PUBLIC_IPV4:3478
TURN_USERNAME=kornest
TURN_CREDENTIAL=GENERATE_WITH_openssl_rand_hex_32

# === Feature flags ===
VITE_HIDE_MEETINGS=false
```

---

## Pre-flight command (run on server after editing .env)

```bash
# Verify vars are set (without printing secrets)
node -e "
const required = ['AUTH_SECRET','MEDIASOUP_ANNOUNCED_IP','MONGODB_URI','APP_URL'];
required.forEach(k => console.log(k, process.env[k] ? 'OK' : 'MISSING'));
" 
```

Load `.env` first if using dotenv in your process manager.
