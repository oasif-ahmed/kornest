#!/usr/bin/env bash
# Grafana datasources via API (no sudo). Adds Prometheus + Alertmanager.
set -euo pipefail

GRAFANA_URL="${GRAFANA_URL:-http://127.0.0.1:9091}"
GRAFANA_USER="${GRAFANA_USER:-admin}"
GRAFANA_PASS="${GRAFANA_PASS:-admin}"

auth="${GRAFANA_USER}:${GRAFANA_PASS}"

add_ds() {
  local payload="$1"
  local code
  code=$(curl -s -o /tmp/grafana_ds_out -w "%{http_code}" -u "$auth" \
    -H "Content-Type: application/json" \
    -X POST "${GRAFANA_URL}/api/datasources" \
    -d "$payload")
  if [ "$code" = "200" ] || [ "$code" = "409" ]; then
    echo "OK ($code): $(python3 -c "import json; print(json.load(open('/tmp/grafana_ds_out')).get('name','exists'))" 2>/dev/null || echo done)"
  else
    echo "FAILED ($code): $(cat /tmp/grafana_ds_out)"
    return 1
  fi
}

echo "Adding Prometheus datasource..."
add_ds '{"name":"Prometheus","type":"prometheus","uid":"prometheus","url":"http://127.0.0.1:9090","access":"proxy","isDefault":true,"jsonData":{"timeInterval":"15s"}}'

echo "Adding Alertmanager datasource..."
add_ds '{"name":"Alertmanager","type":"alertmanager","uid":"alertmanager","url":"http://127.0.0.1:9093","access":"proxy","jsonData":{"implementation":"prometheus","handleGrafanaManagedAlerts":false}}'

echo "Enabling Alertmanager plugin (requires Grafana restart to take effect)..."
curl -s -u "$auth" -X POST "${GRAFANA_URL}/api/plugins/alertmanager/settings" \
  -H "Content-Type: application/json" \
  -d '{"enabled":true}' >/dev/null || true

echo ""
echo "Grafana datasources ready."
echo "  Dashboard: Kornest Meet (alerts table + summary at bottom)"
echo "  Alerting UI: ${GRAFANA_URL}/alerting/list"
echo ""
echo "If Alertmanager datasource shows 'plugin unavailable', run once on VPS:"
echo "  sudo systemctl restart grafana-server"
