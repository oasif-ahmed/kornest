#!/usr/bin/env bash
# Meet module — VPS setup progress tracker
# Usage: bash docs/meet/scripts/meet-vps-progress.sh
#    or: bash meet-vps-progress.sh  (from repo root)

set -u

APP_DIR="${APP_DIR:-}"
if [ -z "$APP_DIR" ]; then
  PID=$(sudo ss -tulpn 2>/dev/null | grep ':8000' | grep -oP 'pid=\K[0-9]+' | head -1 || true)
  if [ -n "$PID" ] && [ -d "/proc/$PID" ]; then
    APP_DIR=$(sudo readlink -f "/proc/$PID/cwd" 2>/dev/null || true)
  fi
fi
APP_DIR="${APP_DIR:-$HOME/projects/kornest}"

PASS=0
WARN=0
FAIL=0

ok()   { echo "  [PASS] $1"; PASS=$((PASS + 1)); }
warn() { echo "  [WARN] $1"; WARN=$((WARN + 1)); }
bad()  { echo "  [FAIL] $1"; FAIL=$((FAIL + 1)); }
info() { echo "  [....] $1"; }

env_val() {
  local key="$1"
  [ -f "$APP_DIR/.env" ] || return 1
  grep -E "^${key}=" "$APP_DIR/.env" 2>/dev/null | head -1 | cut -d= -f2- | sed 's/ #.*$//' | tr -d '\r' | xargs
}

has_env_key() {
  grep -q "^${1}=" "$APP_DIR/.env" 2>/dev/null
}

echo "=============================================="
echo "  KORNEST MEET — VPS PROGRESS REPORT"
echo "  $(date -Iseconds 2>/dev/null || date)"
echo "=============================================="
echo ""

# --- Server ---
echo "## 1. Server"
IPV4=$(curl -4 -s --max-time 5 ifconfig.me 2>/dev/null || echo "")
if [ -n "$IPV4" ]; then ok "Public IPv4: $IPV4"; else bad "Could not detect public IPv4"; fi
CORES=$(nproc 2>/dev/null || echo "?")
MEM=$(free -h 2>/dev/null | awk '/^Mem:/{print $2}' || echo "?")
info "CPU cores: $CORES | RAM: $MEM"
echo ""

# --- App ---
echo "## 2. Application"
if [ -d "$APP_DIR" ]; then ok "App directory: $APP_DIR"; else bad "App directory not found: $APP_DIR"; fi

if sudo ss -tulpn 2>/dev/null | grep -q ':8000'; then
  ok "Node listening on port 8000"
else
  bad "Nothing listening on port 8000"
fi

HTTP=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 http://127.0.0.1:8000/api/ping 2>/dev/null || echo "000")
if [ "$HTTP" = "200" ]; then ok "API ping: HTTP $HTTP"; else bad "API ping failed (HTTP $HTTP)"; fi

if [ -f "$APP_DIR/.env" ]; then ok ".env file exists"; else bad ".env missing in $APP_DIR"; fi

if [ -f "$APP_DIR/shared/meet.ts" ] 2>/dev/null || [ -f "$APP_DIR/dist/server/node-build.mjs" ] 2>/dev/null; then
  if [ -f "$APP_DIR/shared/meet.ts" ]; then
    ok "Phase 1 source present (shared/meet.ts)"
  else
    warn "shared/meet.ts not found — pull latest code for Phase 1 fixes"
  fi
else
  warn "Cannot verify Phase 1 deploy — run git pull && pnpm build"
fi

if command -v git >/dev/null 2>&1 && [ -d "$APP_DIR/.git" ]; then
  BR=$(git -C "$APP_DIR" rev-parse --abbrev-ref HEAD 2>/dev/null || echo "?")
  SHA=$(git -C "$APP_DIR" rev-parse --short HEAD 2>/dev/null || echo "?")
  info "Git: branch=$BR commit=$SHA"
fi
echo ""

# --- Environment ---
echo "## 3. Environment (.env)"
if [ ! -f "$APP_DIR/.env" ]; then
  bad "Skip env checks — no .env"
else
  # Inline comments
  if grep -E '^[A-Z_]+=.* #' "$APP_DIR/.env" >/dev/null 2>&1; then
    warn "Inline # comments in .env — remove them (can break values)"
  else
    ok "No inline comments on .env values"
  fi

  NODE_ENV=$(env_val NODE_ENV)
  if [ "$NODE_ENV" = "production" ]; then ok "NODE_ENV=production"; else warn "NODE_ENV=${NODE_ENV:-unset} (production recommended for live)"; fi

  for key in AUTH_SECRET JWT_SECRET; do
    if has_env_key "$key" && [ -n "$(env_val "$key")" ]; then ok "$key is set"; break; fi
  done
  if ! has_env_key AUTH_SECRET && ! has_env_key JWT_SECRET; then bad "AUTH_SECRET or JWT_SECRET missing"; fi
  if has_env_key AUTH_SECRET && [ -z "$(env_val AUTH_SECRET)" ]; then bad "AUTH_SECRET empty"; fi

  if has_env_key DATABASE_URL && [ -n "$(env_val DATABASE_URL)" ]; then ok "DATABASE_URL is set"; elif has_env_key MONGODB_URI && [ -n "$(env_val MONGODB_URI)" ]; then ok "MONGODB_URI is set"; else bad "DATABASE_URL or MONGODB_URI missing"; fi

  APP_URL=$(env_val APP_URL)
  if [ -n "$APP_URL" ]; then ok "APP_URL=$APP_URL"; else warn "APP_URL not set"; fi

  ANNOUNCED=$(env_val MEDIASOUP_ANNOUNCED_IP)
  if [ -n "$ANNOUNCED" ]; then
    if [ -n "$IPV4" ] && [ "$ANNOUNCED" = "$IPV4" ]; then ok "MEDIASOUP_ANNOUNCED_IP matches public IPv4"; else warn "MEDIASOUP_ANNOUNCED_IP=$ANNOUNCED (public IPv4=$IPV4)"; fi
  else
    bad "MEDIASOUP_ANNOUNCED_IP missing"
  fi

  WORKERS=$(env_val MEDIASOUP_WORKER_THREADS)
  if [ -n "$WORKERS" ]; then ok "MEDIASOUP_WORKER_THREADS=$WORKERS"; else warn "MEDIASOUP_WORKER_THREADS not set (default 2)"; fi

  TURN_URI=$(env_val TURN_URI)
  if [ -n "$TURN_URI" ]; then ok "TURN_URI set"; else bad "TURN_URI missing"; fi
  if has_env_key TURN_USERNAME && [ -n "$(env_val TURN_USERNAME)" ]; then ok "TURN_USERNAME set"; else bad "TURN_USERNAME missing"; fi
  if has_env_key TURN_CREDENTIAL && [ -n "$(env_val TURN_CREDENTIAL)" ]; then ok "TURN_CREDENTIAL set"; else bad "TURN_CREDENTIAL missing"; fi
fi
echo ""

# --- Firewall ---
echo "## 4. Firewall (UFW)"
if command -v ufw >/dev/null 2>&1; then
  for spec in "8000/tcp" "3478/udp" "40000:49999/udp"; do
    if sudo ufw status 2>/dev/null | grep -qE "${spec//\//[/]}" || sudo ufw status 2>/dev/null | grep -q "$spec"; then
      ok "UFW allows $spec"
    else
      bad "UFW missing $spec"
    fi
  done
else
  warn "ufw not installed — verify Hetzner Cloud Firewall manually"
fi
echo ""

# --- MongoDB ---
echo "## 5. MongoDB"
if systemctl is-active mongod >/dev/null 2>&1; then ok "mongod service active"; else warn "mongod not active (may use remote DB)"; fi
echo ""

# --- coturn ---
echo "## 6. coturn (TURN)"
if systemctl is-active coturn >/dev/null 2>&1; then ok "coturn service active"; else bad "coturn not running"; fi

if sudo ss -ulnp 2>/dev/null | grep turnserver | grep -qE '0\.0\.0\.0:3478|:3478.*0\.0\.0\.0'; then
  ok "coturn listening on 0.0.0.0:3478"
elif sudo ss -ulnp 2>/dev/null | grep turnserver | grep -q '168.119.145.188:3478'; then
  ok "coturn listening on public IP :3478"
elif sudo ss -ulnp 2>/dev/null | grep turnserver | grep ':3478' | grep -qE '172\.(1[6-9]|2[0-9]|3[01])\.'; then
  bad "coturn on Docker/private IP only — add listening-ip=0.0.0.0 and relay-ip to turnserver.conf"
else
  warn "Could not confirm coturn bind address on :3478"
fi

if [ -f /etc/turnserver.conf ]; then
  grep -q '^listening-ip=' /etc/turnserver.conf && ok "turnserver.conf has listening-ip" || warn "turnserver.conf missing listening-ip=0.0.0.0"
  grep -q '^relay-ip=' /etc/turnserver.conf && ok "turnserver.conf has relay-ip" || warn "turnserver.conf missing relay-ip=<public IPv4>"
  grep -q '^external-ip=' /etc/turnserver.conf && ok "turnserver.conf has external-ip" || warn "turnserver.conf missing external-ip"
fi
echo ""

# --- MediaSoup ---
echo "## 7. MediaSoup (active when meetings run)"
MS_COUNT=$(sudo ss -ulnp 2>/dev/null | grep -c mediasoup || true)
if [ "$MS_COUNT" -gt 0 ]; then
  ok "mediasoup-worker UDP ports open ($MS_COUNT sockets)"
else
  info "No mediasoup UDP sockets now (normal if no meeting is active)"
fi

if [ -f "$APP_DIR/server/lib/sfuAuth.ts" ] || [ -f "$APP_DIR/server/lib/sfuAuth.js" ]; then
  ok "SFU auth module deployed (Phase 1)"
else
  warn "SFU auth not in tree — deploy Phase 1 code"
fi
echo ""

# --- Phase checklist ---
echo "## 8. Meet rollout phases"
echo "  Phase 1 (critical fixes)  — code in repo; deploy via git pull + build"
echo "  Phase 2 (reliability)     — not started"
echo "  Phase 3 (performance)     — not started"
echo "  Phase 4 (observability)   — not started"
echo ""

# --- Summary ---
TOTAL=$((PASS + WARN + FAIL))
echo "=============================================="
echo "  SUMMARY: $PASS passed | $WARN warnings | $FAIL failed"
echo "=============================================="

if [ "$FAIL" -eq 0 ] && [ "$WARN" -eq 0 ]; then
  echo "  Status: READY for Meet pilot test (2-browser call)"
elif [ "$FAIL" -eq 0 ]; then
  echo "  Status: ALMOST READY — fix warnings above"
else
  echo "  Status: NOT READY — fix failures above first"
fi
echo ""
echo "Docs: docs/meet/README.md | Deploy: docs/meet/11-DEPLOY-WORKFLOW.md"
echo ""

exit $FAIL
