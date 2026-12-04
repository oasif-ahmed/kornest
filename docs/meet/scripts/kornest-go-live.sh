#!/usr/bin/env bash
# Put Kornest live on kornest.com / www.kornest.com
set -euo pipefail

REPO_DIR="${REPO_DIR:-$HOME/projects/kornest}"
SRC="$REPO_DIR/docs/meet/nginx/kornest.conf"
CONF="/etc/nginx/sites-available/kornest"
ENV_FILE="$REPO_DIR/.env"
EMAIL="${CERTBOT_EMAIL:-hello.imtiaz@jetixia.com}"

if [ ! -f "$SRC" ]; then
  echo "Missing $SRC — copy config to VPS or git pull first."
  exit 1
fi

sudo cp "$SRC" "$CONF"
sudo ln -sf "$CONF" /etc/nginx/sites-enabled/kornest
sudo nginx -t
sudo systemctl reload nginx
echo "HTTP nginx live for kornest.com"

# SSL (works with Cloudflare if ACME can reach origin; if fail, set DNS to DNS-only temporarily)
if sudo certbot --nginx -d kornest.com -d www.kornest.com \
  --non-interactive --agree-tos -m "$EMAIL" --redirect; then
  echo "SSL OK"
else
  echo "Certbot failed. In Cloudflare: set A/AAAA for kornest.com + www to DNS only (grey cloud),"
  echo "re-run: sudo certbot --nginx -d kornest.com -d www.kornest.com"
  echo "then turn orange cloud back on. SSL mode: Full (strict)."
fi

# App URL + CORS: primary brand kornest, keep old domain working
if [ -f "$ENV_FILE" ]; then
  if grep -q '^APP_URL=' "$ENV_FILE"; then
    sed -i 's|^APP_URL=.*|APP_URL=https://kornest.com|' "$ENV_FILE"
  else
    echo 'APP_URL=https://kornest.com' >> "$ENV_FILE"
  fi

  if grep -q '^CORS_ORIGIN=' "$ENV_FILE"; then
    sed -i 's|^CORS_ORIGIN=.*|CORS_ORIGIN=https://kornest.com,https://www.kornest.com,https://kornest.jetixia.com|' "$ENV_FILE"
  else
    echo 'CORS_ORIGIN=https://kornest.com,https://www.kornest.com,https://kornest.jetixia.com' >> "$ENV_FILE"
  fi

  echo "Updated APP_URL + CORS_ORIGIN in .env"
  if sudo -n systemctl restart kornest.service 2>/dev/null; then
    echo "kornest restarted"
  else
    echo "Restart app: sudo systemctl restart kornest"
  fi
fi

echo ""
echo "Verify:"
echo "  curl -sI -H 'Host: kornest.com' http://127.0.0.1/ | head -5"
echo "  https://kornest.com"
echo ""
echo "Cloudflare checklist:"
echo "  - Remove Cloudflare Pages custom domain for kornest.com if present"
echo "  - SSL/TLS mode: Full (strict)"
echo "  - WebSockets enabled (Network)"
