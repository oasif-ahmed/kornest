#!/usr/bin/env bash
# Kornest VPS deploy — dev vs prod are isolated (different dirs, ports, systemd units).
#
#   ~/deploy-planixia.sh --dev   → planixia.jetixia.com only  (~/projects/planixia :8000)
#   ~/deploy-planixia.sh --prod  → kornest.com + console       (~/projects/kornest  :8001)
#
# Install on VPS:
#   cp docs/meet/scripts/deploy-planixia.sh ~/deploy-planixia.sh && chmod +x ~/deploy-planixia.sh
set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

CERTBOT_EMAIL="${CERTBOT_EMAIL:-hello.imtiaz@jetixia.com}"
GIT_REMOTE="${GIT_REMOTE:-origin}"
GIT_BRANCH="${GIT_BRANCH:-main}"

usage() {
  cat <<'EOF'
Usage: deploy-planixia.sh --dev | --prod

  --dev   Staging only — planixia.jetixia.com (port 8000, planixia.service)
  --prod  Production — kornest.com, www.kornest.com, console.kornest.com (port 8001, kornest.service)

Optional env:
  SKIP_PULL=1          Skip git pull (after rsync from local)
  SKIP_NGINX=1         Skip nginx/certbot steps on --prod
  CERTBOT_EMAIL=...    Let's Encrypt contact email
EOF
}

MODE=""
for arg in "$@"; do
  case "$arg" in
    --dev) MODE=dev ;;
    --prod) MODE=prod ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown argument: $arg"; usage; exit 1 ;;
  esac
done

if [ -z "$MODE" ]; then
  usage
  exit 1
fi

if [ "$MODE" = "dev" ]; then
  REPO_DIR="$HOME/projects/planixia"
  SERVICE="planixia.service"
  PORT="8000"
  LABEL="Planixia (dev/staging)"
  PUBLIC_URL="https://planixia.jetixia.com"
else
  REPO_DIR="$HOME/projects/kornest"
  SERVICE="kornest.service"
  PORT="8001"
  LABEL="Kornest (production)"
  PUBLIC_URL="https://kornest.com"
fi

log() { echo -e "${BLUE}$*${NC}"; }
ok() { echo -e "${GREEN}✅ $*${NC}"; }
warn() { echo -e "${YELLOW}⚠️  $*${NC}"; }
fail() { echo -e "${RED}❌ $*${NC}"; exit 1; }

set_env_var() {
  local file="$1" key="$2" value="$3"
  touch "$file"
  if grep -q "^${key}=" "$file"; then
    sed -i "s|^${key}=.*|${key}=${value}|" "$file"
  else
    echo "${key}=${value}" >> "$file"
  fi
}

ensure_prod_repo() {
  if [ -d "$REPO_DIR/.git" ]; then
    return 0
  fi
  log "==> Bootstrap production repo at $REPO_DIR"
  local src="$HOME/projects/planixia"
  [ -d "$src/.git" ] || fail "Missing $src — clone tasks-sys-V2 to ~/projects/planixia first"
  git clone "$src" "$REPO_DIR"
  mkdir -p "$HOME/logs"
  if [ -f "$src/.env" ] && [ ! -f "$REPO_DIR/.env" ]; then
    cp "$src/.env" "$REPO_DIR/.env"
    ok "Copied .env from planixia → kornest (first-time prod bootstrap)"
  fi
}

install_kornest_systemd() {
  local unit_src="$REPO_DIR/docs/meet/systemd/kornest.service"
  [ -f "$unit_src" ] || unit_src="$HOME/projects/planixia/docs/meet/systemd/kornest.service"
  [ -f "$unit_src" ] || { warn "kornest.service template not found — install manually"; return 0; }
  sudo cp "$unit_src" /etc/systemd/system/kornest.service
  # Share AUTH_SECRET with planixia (lives in systemd drop-in, not .env)
  if [ -f /etc/systemd/system/planixia.service.d/auth.conf ]; then
    sudo mkdir -p /etc/systemd/system/kornest.service.d
    sudo cp /etc/systemd/system/planixia.service.d/auth.conf /etc/systemd/system/kornest.service.d/auth.conf
    ok "Linked AUTH_SECRET from planixia.service.d/auth.conf"
  elif ! grep -q '^AUTH_SECRET=' "$REPO_DIR/.env" 2>/dev/null; then
    warn "No AUTH_SECRET — add /etc/systemd/system/kornest.service.d/auth.conf or AUTH_SECRET in $REPO_DIR/.env"
  fi
  sudo systemctl daemon-reload
  sudo systemctl enable kornest.service
  ok "Installed kornest.service (port 8001)"
}

apply_env_dev() {
  local env="$REPO_DIR/.env"
  log "==> Apply dev/staging .env (planixia.jetixia.com only)"
  set_env_var "$env" "PORT" "8000"
  set_env_var "$env" "APP_URL" "https://planixia.jetixia.com"
  set_env_var "$env" "CORS_ORIGIN" "https://planixia.jetixia.com"
  # Dev does not serve Kornest Console publicly
  if grep -q '^CONSOLE_HOSTS=' "$env"; then
    sed -i '/^CONSOLE_HOSTS=/d' "$env"
  fi
  set_env_var "$env" "VITE_APP_ENV" "staging"
  ok "Dev env: APP_URL=https://planixia.jetixia.com PORT=8000"
}

apply_env_prod() {
  local env="$REPO_DIR/.env"
  log "==> Apply production .env (kornest.com + console)"
  set_env_var "$env" "PORT" "8001"
  set_env_var "$env" "APP_URL" "https://kornest.com"
  set_env_var "$env" "CONSOLE_HOSTS" "console.kornest.com"
  set_env_var "$env" "CORS_ORIGIN" "https://kornest.com,https://www.kornest.com,https://console.kornest.com"
  set_env_var "$env" "VITE_APP_ENV" "production"
  set_env_var "$env" "SMTP_HOST" "mail.jetixia.com"
  set_env_var "$env" "SMTP_USER" "noreply@kornest.com"
  set_env_var "$env" "SMTP_FROM_EMAIL" "noreply@kornest.com"
  set_env_var "$env" "SMTP_FROM_NAME" "Kornest"
  # SMTP_PASS — never overwrite if already set
  grep -q '^SMTP_PASS=' "$env" || echo 'SMTP_PASS=CHANGE_ME' >> "$env"
  ok "Prod env: APP_URL=https://kornest.com PORT=8001 CONSOLE_HOSTS=console.kornest.com"
}

patch_kornest_nginx() {
  [ "${SKIP_NGINX:-0}" = "1" ] && { warn "SKIP_NGINX=1 — skipping nginx"; return 0; }
  local nginx="/etc/nginx/sites-available/kornest"
  [ -f "$nginx" ] || { warn "No $nginx — skip nginx patch"; return 0; }

  log "==> nginx: kornest vhost → localhost:8001 + console.kornest.com"
  if ! sudo grep -q 'console.kornest.com' "$nginx"; then
    sudo sed -i 's/server_name kornest.com www.kornest.com;/server_name kornest.com www.kornest.com console.kornest.com;/g' "$nginx"
  fi
  # Prod app on 8001 — only patch the kornest site file (not planixia)
  sudo sed -i 's|proxy_pass http://localhost:8000;|proxy_pass http://localhost:8001;|g' "$nginx"
  sudo nginx -t
  sudo systemctl reload nginx
  ok "nginx kornest → :8001"

  if ! sudo certbot certificates 2>/dev/null | grep -q 'console.kornest.com'; then
    log "==> certbot expand for console.kornest.com"
    sudo certbot --nginx -d kornest.com -d www.kornest.com -d console.kornest.com \
      --expand --non-interactive --agree-tos -m "$CERTBOT_EMAIL" --redirect \
      || warn "certbot expand failed — grey-cloud console in Cloudflare and re-run"
  fi
}

pull_and_build() {
  cd "$REPO_DIR"
  log "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  log "🚀 Deploying: $LABEL"
  log "   Repo: $REPO_DIR"
  log "   Service: $SERVICE (port $PORT)"
  log "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo ""
  echo "  Branch: $(git branch --show-current 2>/dev/null || echo '?')"
  echo "  Commit: $(git log -1 --oneline 2>/dev/null || echo '?')"
  echo ""

  if [ "${SKIP_PULL:-0}" != "1" ]; then
    log "📥 git pull $GIT_REMOTE $GIT_BRANCH"
    git fetch "$GIT_REMOTE"
    git pull "$GIT_REMOTE" "$GIT_BRANCH"
  else
    warn "SKIP_PULL=1"
  fi

  need_install=0
  if [ ! -d node_modules ] || [ ! -x node_modules/.bin/vite ]; then
    need_install=1
    warn "node_modules missing or incomplete — will install"
  elif git diff HEAD@{1} --name-only 2>/dev/null | grep -qE 'package(-lock)?\.json|pnpm-lock'; then
    need_install=1
  fi

  if [ "$need_install" = "1" ]; then
    log "📦 Installing dependencies..."
    if command -v pnpm >/dev/null 2>&1; then
      pnpm install --frozen-lockfile 2>/dev/null || pnpm install
    else
      npm install --legacy-peer-deps
    fi
  else
    warn "Dependencies OK — skip install"
  fi

  log "🔨 Building..."
  if command -v pnpm >/dev/null 2>&1; then
    pnpm build
  else
    npm run build
  fi
  ok "Build complete"
}

restart_service() {
  log "🔄 Restart $SERVICE"
  sudo systemctl restart "$SERVICE"
  sleep 5
  sudo systemctl is-active --quiet "$SERVICE" || fail "$SERVICE failed — check journalctl -u $SERVICE"
  ok "$SERVICE running on port $PORT"
}

health_check() {
  log "🏥 Health check"
  if curl -fsS "http://127.0.0.1:${PORT}/api/ping" >/dev/null 2>&1; then
    ok "http://127.0.0.1:${PORT}/api/ping"
  else
    warn "Port $PORT /api/ping not ready yet"
  fi
  echo ""
  echo "  Public: $PUBLIC_URL"
  if [ "$MODE" = "prod" ]; then
    echo "  Console: https://console.kornest.com/login"
  fi
  echo "  Logs: tail -30 ~/logs/${SERVICE%.service}.log"
}

# ─── Main ───────────────────────────────────────────────────────────────────

mkdir -p "$HOME/logs"

if [ "$MODE" = "prod" ]; then
  ensure_prod_repo
fi

[ -d "$REPO_DIR" ] || fail "Repo not found: $REPO_DIR"

pull_and_build

if [ "$MODE" = "dev" ]; then
  apply_env_dev
else
  apply_env_prod
  install_kornest_systemd
  patch_kornest_nginx
  cd "$REPO_DIR"
  npm run seed:platform-admin 2>/dev/null || pnpm seed:platform-admin 2>/dev/null || true
fi

restart_service
health_check

ok "Deploy complete ($MODE)"
