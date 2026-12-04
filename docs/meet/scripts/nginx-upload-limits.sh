#!/usr/bin/env bash
# Raise nginx body size + timeouts for Kornest recording uploads.
set -euo pipefail

CONF="/etc/nginx/sites-available/kornest"
BACKUP="${CONF}.bak.$(date +%F-%H%M%S)"

if [ ! -f "$CONF" ]; then
  echo "Missing $CONF"
  exit 1
fi

sudo cp "$CONF" "$BACKUP"
echo "Backup: $BACKUP"

# Idempotent: skip if already configured
if grep -q 'location /api/upload' "$CONF"; then
  echo "Upload location already present in $CONF"
else
  sudo sed -i '/server_name kornest.jetixia.com;/a\
\
    client_max_body_size 500M;\
\
    location /api/upload {\
        client_max_body_size 500M;\
        proxy_pass http://localhost:8000;\
        proxy_http_version 1.1;\
        proxy_set_header Host $host;\
        proxy_set_header X-Real-IP $remote_addr;\
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\
        proxy_set_header X-Forwarded-Proto $scheme;\
        proxy_connect_timeout 300s;\
        proxy_send_timeout 300s;\
        proxy_read_timeout 300s;\
    }' "$CONF"
  echo "Added /api/upload location block"
fi

# Raise default body size on server block if missing
if ! grep -q 'client_max_body_size' "$CONF"; then
  sudo sed -i '/server_name kornest.jetixia.com;/a\    client_max_body_size 500M;' "$CONF"
fi

sudo nginx -t
sudo systemctl reload nginx
echo "Nginx reloaded. Recording uploads up to 500MB should work (Cloudflare max ~100MB still applies)."
