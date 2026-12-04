# Meet — VPS Command Cheat Sheet (Hetzner / Ubuntu)

## 0. Progress tracker (run first)

From repo root on VPS:

```bash
cd /home/imtiaz/projects/kornest
bash docs/meet/scripts/meet-vps-progress.sh
```

Or one-liner without pulling the script yet:

```bash
curl -fsSL https://raw.githubusercontent.com/YOUR_ORG/YOUR_REPO/main/docs/meet/scripts/meet-vps-progress.sh | bash
# (after you push the script — or use the block in section 0b below)
```

Custom app path:

```bash
APP_DIR=/home/imtiaz/projects/kornest bash docs/meet/scripts/meet-vps-progress.sh
```

---

## 1. Full server snapshot (run anytime)

```bash
echo '=== IPv4 (use for MEDIASOUP_ANNOUNCED_IP) ===' && curl -4 -s ifconfig.me && echo
echo '=== IPv6 ===' && curl -6 -s ifconfig.me && echo
echo '=== OS + CPU + RAM ===' && lsb_release -d && echo "CPU cores: $(nproc)" && free -h | grep Mem
echo '=== APP PROCESS ===' && sudo ss -tulpn | grep ':8000'
echo '=== APP DIRECTORY ===' && APP_PID=$(sudo ss -tulpn | grep ':8000' | grep -oP 'pid=\K[0-9]+' | head -1) && \
  [ -n "$APP_PID" ] && sudo readlink -f /proc/$APP_PID/cwd || echo 'no process on 8000'
echo '=== NGINX DOMAINS ===' && sudo grep -rh 'server_name' /etc/nginx/sites-enabled/ 2>/dev/null | grep -v '#' | sort -u
echo '=== MONGODB ===' && systemctl is-active mongod
echo '=== COTURN ===' && systemctl is-active coturn
echo '=== UFW MEET PORTS ===' && sudo ufw status | grep -E '3478|40000|8000'
echo '=== MEDIASOUP UDP LISTENERS (sample) ===' && sudo ss -ulnp | grep -E '4000[0-9]' | head -5
```

---

## 2. Verify IPv4 matches your `.env`

```bash
IPV4=$(curl -4 -s ifconfig.me)
echo "Server IPv4: $IPV4"
APP_DIR=$(sudo readlink -f /proc/$(sudo ss -tulpn | grep ':8000' | grep -oP 'pid=\K[0-9]+' | head -1)/cwd 2>/dev/null)
if [ -f "$APP_DIR/.env" ]; then
  grep '^MEDIASOUP_ANNOUNCED_IP=' "$APP_DIR/.env"
  grep '^TURN_URI=' "$APP_DIR/.env"
  grep '^APP_URL=' "$APP_DIR/.env"
  echo "--- Compare: MEDIASOUP_ANNOUNCED_IP should equal $IPV4 ---"
else
  echo ".env not found in $APP_DIR — find it manually"
fi
```

---

## 3. Check env vars are set (no secret values printed)

```bash
APP_DIR=$(sudo readlink -f /proc/$(sudo ss -tulpn | grep ':8000' | grep -oP 'pid=\K[0-9]+' | head -1)/cwd 2>/dev/null)
cd "$APP_DIR" || exit 1
for v in NODE_ENV AUTH_SECRET JWT_SECRET MEDIASOUP_ANNOUNCED_IP MEDIASOUP_WORKER_THREADS \
         MONGODB_URI APP_URL TURN_URI TURN_USERNAME TURN_CREDENTIAL; do
  if grep -q "^${v}=" .env 2>/dev/null; then echo "$v = SET"; else echo "$v = MISSING"; fi
done
```

---

## 4. Set / fix Meet env on VPS (one-time bootstrap only)

> **Prefer:** set values in `.env` once, then use [11-DEPLOY-WORKFLOW.md](./11-DEPLOY-WORKFLOW.md) for deploys.  
> Do **not** run this on every `git pull` — secrets and IP belong in server `.env`, not in the repo.

```bash
# Find app folder first
APP_DIR=$(sudo readlink -f /proc/$(sudo ss -tulpn | grep ':8000' | grep -oP 'pid=\K[0-9]+' | head -1)/cwd)
echo "App dir: $APP_DIR"
cd "$APP_DIR"

IPV4=$(curl -4 -s ifconfig.me)
CORES=$(nproc)
WORKERS=$((CORES > 4 ? CORES - 2 : 2))

# Backup .env
cp .env .env.bak.$(date +%Y%m%d%H%M)

# Update Meet-related lines (safe replace if key exists, append if not)
set_env() { KEY="$1"; VAL="$2"; \
  if grep -q "^${KEY}=" .env; then sed -i "s|^${KEY}=.*|${KEY}=${VAL}|" .env; else echo "${KEY}=${VAL}" >> .env; fi; }

set_env NODE_ENV production
set_env MEDIASOUP_ANNOUNCED_IP "$IPV4"
set_env MEDIASOUP_LISTEN_IP "0.0.0.0"
set_env MEDIASOUP_MIN_PORT "40000"
set_env MEDIASOUP_MAX_PORT "49999"
set_env MEDIASOUP_WORKER_THREADS "$WORKERS"
set_env TURN_URI "turn:${IPV4}:3478"

echo "Updated. Workers=$WORKERS Announced IP=$IPV4"
grep -E '^MEDIASOUP_|^TURN_URI|^NODE_ENV' .env
```

> **Do not run** `set_env` for `AUTH_SECRET` or `TURN_CREDENTIAL` unless you know the values. Set those manually once.

---

## 5. coturn — verify config matches app `.env`

```bash
echo '=== coturn listening ===' && sudo ss -ulnp | grep turn
echo '=== turnserver user line (username only) ===' && sudo grep -E '^user=' /etc/turnserver.conf
echo '=== external-ip / relay-ip ===' && sudo grep -E '^(external-ip|relay-ip|listening-ip)=' /etc/turnserver.conf
```

TURN username in coturn must match `TURN_USERNAME` in `.env`.  
Password in `user=kornest:PASSWORD` must match `TURN_CREDENTIAL` in `.env`.

Restart coturn after config change:

```bash
sudo systemctl restart coturn && systemctl status coturn --no-pager | head -8
```

---

## 6. Restart Kornest app

Try in order — use whichever matches your setup:

```bash
# Option A: systemd
sudo systemctl restart kornest && sudo systemctl status kornest --no-pager | head -10

# Option B: PM2
pm2 restart kornest && pm2 logs kornest --lines 30

# Option C: manual (find pid and kill — last resort)
APP_PID=$(sudo ss -tulpn | grep ':8000' | grep -oP 'pid=\K[0-9]+' | head -1)
echo "Current PID: $APP_PID"
# After kill, start from app dir:
# cd /path/to/app && NODE_ENV=production node dist/server/node-build.mjs
```

---

## 7. Confirm MediaSoup started after restart

```bash
# Logs — look for "mediasoup workers initialized"
sudo journalctl -u kornest -n 80 --no-pager 2>/dev/null | grep -i mediasoup || \
pm2 logs kornest --lines 80 --nostream 2>/dev/null | grep -i mediasoup || \
echo 'Check your process manager logs manually'

# UDP ports in use by mediasoup-worker
sudo ss -ulnp | grep mediasoup | head -10
```

---

## 8. API / app smoke tests

```bash
# Local on VPS
curl -s -o /dev/null -w "HTTP %{http_code}\n" http://127.0.0.1:8000/api/ping

# Through public URL (replace with your domain)
curl -s -o /dev/null -w "HTTP %{http_code}\n" https://kornest.jetixia.com/api/ping
```

After Phase 4 code is deployed:

```bash
curl -s https://kornest.jetixia.com/api/health/meet | jq .
```

---

## 9. Deploy new build (typical flow)

```bash
APP_DIR=$(sudo readlink -f /proc/$(sudo ss -tulpn | grep ':8000' | grep -oP 'pid=\K[0-9]+' | head -1)/cwd)
cd "$APP_DIR"

git pull origin main   # or your branch
pnpm install
pnpm build

sudo systemctl restart kornest   # or: pm2 restart kornest
```

---

## 10. Meet two-user test from VPS (signaling only)

```bash
# Socket.IO reachable
curl -s "http://127.0.0.1:8000/socket.io/?EIO=4&transport=polling" | head -c 120 && echo
```

Full video test must be done in **two browsers** on `https://kornest.jetixia.com/meetings/<id>`.

---

## Your server status (from your run)

| Item | Status |
|------|--------|
| UFW 3478, 40000-49999, 8000 | ✅ Open |
| coturn | ✅ Running |
| MongoDB | ✅ Running |
| Node on 8000 | ✅ Running |
| Public IP via ifconfig.me | ⚠️ Returned **IPv6 only** — use `curl -4 ifconfig.me` for WebRTC |
| nginx kornest grep | ⚠️ Empty — run block 1 to list all `server_name` |

**Expected IPv4 for this host:** verify with `curl -4 -s ifconfig.me` (local `.env` uses `168.119.145.188` — must match VPS).
