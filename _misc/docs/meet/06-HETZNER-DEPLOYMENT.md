# Hetzner Deployment Guide — Meet (MediaSoup)

Deploy Kornest with **Meet (MediaSoup SFU)** on your powerful Hetzner server.  
Designed for **single-node pilot** — app + MediaSoup + coturn on one machine.

---

## Server profile (from your snapshot)

| Resource | Value | Implication |
|----------|-------|-------------|
| Load | 0.08 | Plenty of headroom |
| RAM usage | ~9% | Can run many mediasoup workers |
| Disk `/home` | 6.1% of 1.5 TB | Ample for logs/recordings |
| Processes | 1557 | Normal for active server |

This hardware can comfortably host **50–120 concurrent video participants** after Phase 1 fixes.

---

## Architecture on Hetzner (pilot)

```
                    Internet
                        │
                        ▼
              ┌─────────────────┐
              │  Hetzner Server │
              │  (public IP)    │
              └────────┬────────┘
                       │
     ┌─────────────────┼─────────────────┐
     │                 │                 │
     ▼                 ▼                 ▼
  :443/:80         :8000            UDP 40000-49999
  (nginx TLS)    (Node + Socket.IO)  (MediaSoup WebRTC)
     │                 │
     │                 ├── MongoDB (local or Atlas)
     │                 └── coturn :3478 (same box)
     │
  Static SPA + API proxy
```

---

## Step 1 — Gather server facts

Complete [09-SERVER-INFO-REQUEST.md](./09-SERVER-INFO-REQUEST.md) first.

**Minimum needed:**
- Public IPv4 (for `MEDIASOUP_ANNOUNCED_IP`)
- Domain name (e.g. `app.kornest.com`)
- OS version (`cat /etc/os-release`)
- CPU core count (`nproc`)
- How app is deployed today (PM2, Docker, systemd?)

---

## Step 2 — Firewall & ports

### Hetzner Cloud Firewall (console) + host UFW

| Port / Range | Protocol | Purpose |
|--------------|----------|---------|
| 22 | TCP | SSH |
| 80 | TCP | HTTP (Let's Encrypt) |
| 443 | TCP | HTTPS + WSS |
| 3478 | UDP/TCP | STUN/TURN (coturn) |
| 5349 | UDP/TCP | TURN TLS (optional) |
| 49152–65535 | UDP | TURN relay range |
| **40000–49999** | **UDP** | **MediaSoup RTC (required)** |

```bash
# On server (UFW example)
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 3478/udp
sudo ufw allow 3478/tcp
sudo ufw allow 40000:49999/udp
sudo ufw allow 49152:65535/udp
sudo ufw enable
```

> **Critical:** MediaSoup will not work if UDP 40000–49999 is blocked. This is the #1 production misconfiguration.

---

## Step 3 — Environment variables (production)

See [07-ENV-CHECKLIST.md](./07-ENV-CHECKLIST.md).

**Hetzner-specific minimum:**

```env
NODE_ENV=production
PORT=8000

# WebRTC — MUST be server's public IPv4
MEDIASOUP_ANNOUNCED_IP=YOUR_HETZNER_PUBLIC_IP
MEDIASOUP_LISTEN_IP=0.0.0.0
MEDIASOUP_WORKER_THREADS=6
MEDIASOUP_MIN_PORT=40000
MEDIASOUP_MAX_PORT=49999

# Auth
AUTH_SECRET=<openssl rand -hex 32>

# App URL (for CORS + emails)
APP_URL=https://app.yourdomain.com
CORS_ORIGIN=https://app.yourdomain.com

# TURN (coturn on same server — see TURN_SERVER_HETZNER.md)
TURN_URI=turn:YOUR_HETZNER_PUBLIC_IP:3478
TURN_USERNAME=kornest
TURN_CREDENTIAL=<openssl rand -hex 32>

# MongoDB
MONGODB_URI=mongodb://...

# Enable Meet in UI when ready
VITE_HIDE_MEETINGS=false
```

### Worker thread sizing

```
MEDIASOUP_WORKER_THREADS = max(2, CPU_CORES - 2)
```

Example: 8-core server → `6` workers.

---

## Step 4 — Reverse proxy (nginx)

WebSocket upgrade required for Socket.IO.

```nginx
server {
    listen 443 ssl http2;
    server_name app.yourdomain.com;

    ssl_certificate     /etc/letsencrypt/live/app.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/app.yourdomain.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400;
    }
}
```

Socket.IO path defaults to `/socket.io/` — same upstream is fine.

---

## Step 5 — coturn on same server

Follow [TURN_SERVER_HETZNER.md](../TURN_SERVER_HETZNER.md).

**Same-box setup:**
- `relay-ip` = Hetzner public IP
- `external-ip` = Hetzner public IP
- `TURN_URI` in app `.env` points to same IP

---

## Step 6 — Build & run

```bash
# On server (or CI deploy artifact)
cd /path/to/tasks-sys-V2
pnpm install
pnpm build
NODE_ENV=production node dist/server/node-build.mjs
```

### PM2 (recommended)

```javascript
// ecosystem.config.cjs
module.exports = {
  apps: [{
    name: "kornest",
    script: "dist/server/node-build.mjs",
    instances: 1,  // IMPORTANT: MediaSoup in-process = 1 instance only for pilot
    exec_mode: "fork",
    env: { NODE_ENV: "production" },
    max_memory_restart: "2G",
  }],
};
```

> **Do not** run multiple PM2 cluster instances — MediaSoup state is in-process. Scale horizontally only with Phase 5 architecture.

---

## Step 7 — Post-deploy verification

```bash
# Health
curl https://app.yourdomain.com/api/health/meet

# UDP listening (mediasoup workers)
sudo ss -ulnp | grep -E '40000|40001'

# coturn
sudo systemctl status coturn
sudo ss -ulnp | grep 3478

# Logs
pm2 logs kornest --lines 100 | grep -i mediasoup
```

Browser test:
1. Open two browsers (or one + phone hotspot)
2. Create meeting → join from both
3. Confirm video/audio both directions
4. Check `chrome://webrtc-internals` for correct candidate IP

---

## Step 8 — Staging vs production

| Environment | Suggestion |
|-------------|------------|
| Staging | `meet-staging.yourdomain.com` on same Hetzner box, different PORT |
| Production | `app.yourdomain.com` |

Use separate `MEDIASOUP_*` port ranges if both on same host (e.g. staging 40100–40999).

---

## Scaling beyond single node (future)

When concurrent participants regularly exceed ~100:

1. Add **Redis** + Socket.IO Redis adapter
2. Dedicated **SFU node(s)** — MediaSoup only
3. **Sticky sessions** on load balancer for WebSocket
4. Keep API/MongoDB on current server

Document in Phase 5 (not required for pilot).

---

## Deployment checklist

```
[ ] Public IP documented → MEDIASOUP_ANNOUNCED_IP set
[ ] UDP 40000-49999 open (Hetzner firewall + UFW)
[ ] coturn running, TURN_* in .env
[ ] nginx WSS proxy working
[ ] AUTH_SECRET set (no fallback)
[ ] Phase 1 code deployed
[ ] Two-user video test passed
[ ] Cross-network test passed
[ ] PM2/systemd auto-restart on boot
```
