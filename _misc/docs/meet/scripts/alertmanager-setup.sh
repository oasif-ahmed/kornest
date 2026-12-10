#!/usr/bin/env bash
# Alertmanager via Docker on VPS (no sudo required).
# Uses Mailcow SMTP credentials from Kornest .env.
set -euo pipefail

REPO_DIR="${REPO_DIR:-$HOME/projects/kornest}"
ENV_FILE="${ENV_FILE:-$REPO_DIR/.env}"
ALERT_EMAIL="${ALERT_EMAIL:-hello.imtiaz@jetixia.com}"
CONF_DIR="${CONF_DIR:-$HOME/alertmanager}"
CONF_FILE="$CONF_DIR/alertmanager.yml"
IMAGE="${ALERTMANAGER_IMAGE:-prom/alertmanager:v0.27.0}"

if [ ! -f "$ENV_FILE" ]; then
  echo "Missing $ENV_FILE"
  exit 1
fi

# shellcheck disable=SC1090
set -a
source "$ENV_FILE"
set +a

SMTP_HOST="${ALERTMANAGER_SMTP_HOST:-mail.jetixia.com}"
SMTP_PORT="${SMTP_PORT:-587}"
SMTP_USER="${SMTP_USER:-noreply@jetixia.com}"
SMTP_FROM="${SMTP_FROM_EMAIL:-$SMTP_USER}"
SMTP_PASS="${SMTP_PASS:-}"

if [ -z "$SMTP_PASS" ]; then
  echo "SMTP_PASS is not set in $ENV_FILE"
  exit 1
fi

mkdir -p "$CONF_DIR"
SMTP_PASS_ESCAPED=${SMTP_PASS//\"/\\\"}

cat > "$CONF_FILE" <<EOF
global:
  resolve_timeout: 5m
  smtp_smarthost: "${SMTP_HOST}:${SMTP_PORT}"
  smtp_from: "${SMTP_FROM}"
  smtp_auth_username: "${SMTP_USER}"
  smtp_auth_password: "${SMTP_PASS_ESCAPED}"
  smtp_require_tls: true

route:
  receiver: kornest-email
  group_by: ["alertname", "severity"]
  group_wait: 30s
  group_interval: 5m
  repeat_interval: 4h

receivers:
  - name: kornest-email
    email_configs:
      - to: "${ALERT_EMAIL}"
        send_resolved: true
        headers:
          Subject: "[Kornest Alerts] {{ .GroupLabels.alertname }} ({{ .Status }})"

inhibit_rules:
  - source_matchers:
      - severity = critical
    target_matchers:
      - severity = warning
    equal: ["alertname"]
EOF

chmod 644 "$CONF_FILE"

docker rm -f alertmanager 2>/dev/null || true
docker pull "$IMAGE"
docker run -d \
  --name alertmanager \
  --restart unless-stopped \
  --network host \
  -v "$CONF_FILE:/etc/alertmanager/alertmanager.yml:ro" \
  "$IMAGE" \
  --config.file=/etc/alertmanager/alertmanager.yml \
  --web.listen-address=127.0.0.1:9093

sleep 3
curl -sf http://127.0.0.1:9093/-/healthy && echo "Alertmanager healthy"

echo "Prometheus sees $(curl -s http://127.0.0.1:9090/api/v1/alertmanagers | python3 -c "import json,sys; d=json.load(sys.stdin); print(len(d.get('data',{}).get('activeAlertmanagers',[])))" 2>/dev/null || echo 0) alertmanager(s) (expect 1)"

echo ""
echo "Alerts email: ${ALERT_EMAIL}"
echo "Config: ${CONF_FILE}"
echo "UI (SSH tunnel): http://127.0.0.1:9093"
