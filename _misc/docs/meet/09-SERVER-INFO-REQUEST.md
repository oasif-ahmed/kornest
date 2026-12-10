# Server Information Request — Hetzner

Please fill in the sections below so we can finalize Meet deployment configuration.  
You can paste answers directly into this file or reply in chat.

---

## 1. Server identity

| Field | Your value |
|-------|------------|
| Hetzner product type | _e.g. Dedicated AX41, CCX33, EX101_ |
| Public IPv4 address | _needed for `MEDIASOUP_ANNOUNCED_IP`_ |
| Public IPv6 (if used) | _optional_ |
| Hostname | |
| OS version | _output of `cat /etc/os-release`_ |
| CPU model & core count | _output of `lscpu \| grep -E 'Model name\|^CPU\\(s\\)'`_ |
| Total RAM | _output of `free -h`_ |
| Primary domain for app | _e.g. app.kornest.com_ |

---

## 2. Current deployment

| Question | Answer |
|----------|--------|
| How is the app deployed today? | _PM2 / Docker / systemd / manual_ |
| App install path on server | _e.g. /home/deploy/kornest_ |
| Node.js version | `node -v` |
| Is MongoDB on same server or Atlas? | |
| Current `PORT` | |
| SSL termination | _nginx / Caddy / Cloudflare / other_ |
| Is the app already live on this server? | Yes / No |

---

## 3. Network & firewall

| Question | Answer |
|----------|--------|
| Hetzner Cloud Firewall attached? | Yes / No |
| UFW or iptables on host? | |
| Are UDP ports **40000–49999** open to internet? | Yes / No / Unknown |
| Is coturn already installed? | Yes / No |
| TURN currently working for Agora/Room? | Yes / No / Untested |

**Run on server and paste output:**

```bash
sudo ufw status verbose 2>/dev/null || echo "UFW not active"
sudo ss -ulnp | grep -E '3478|40000' || echo "No listeners on 3478/40000"
curl -4 ifconfig.me
nproc
```

---

## 4. Environment (names only — do NOT paste secrets)

| Variable | Set? (yes/no) |
|----------|---------------|
| `MEDIASOUP_ANNOUNCED_IP` | |
| `MEDIASOUP_WORKER_THREADS` | |
| `AUTH_SECRET` | |
| `TURN_URI` | |
| `TURN_USERNAME` | |
| `TURN_CREDENTIAL` | |
| `APP_URL` | |
| `VITE_HIDE_MEETINGS` | |

---

## 5. Meet product decisions

| Decision | Your choice |
|----------|-------------|
| Enable Meet in production nav now? | Yes / After Phase 1 / After pilot |
| Max participants per meeting (plan limit) | _e.g. 25, 50_ |
| Allow guest video on public meetings? | Yes / No |
| Recording stored where? | _local / S3 / not yet_ |
| Separate staging environment? | Yes / No |

---

## 6. Access for implementation (optional)

If you want us to configure the server directly:

| Item | Details |
|------|---------|
| SSH access method | _bastion / direct / CI only_ |
| Deploy user | |
| Who runs `pnpm build` | _local CI / server_ |

> We do **not** need `.env` contents in chat — only confirm which vars are set.

---

## 7. What we'll configure once you answer

1. `MEDIASOUP_ANNOUNCED_IP` = your public IPv4  
2. `MEDIASOUP_WORKER_THREADS` = based on CPU cores  
3. Firewall rules for UDP 40000–49999  
4. coturn on same box (if not already) — [TURN_SERVER_HETZNER.md](../TURN_SERVER_HETZNER.md)  
5. nginx WSS proxy verification  
6. Phase 1 code deploy + [08-TEST-PLAN.md](./08-TEST-PLAN.md) execution  

---

## Quick copy-paste template for chat

```
Server type:
Public IP:
Domain:
OS:
CPU cores:
RAM:
Deploy method (PM2/Docker):
MongoDB location:
UDP 40000-49999 open: yes/no/unknown
coturn installed: yes/no
Meet visible in prod now: yes/no
Guest video allowed: yes/no
```
