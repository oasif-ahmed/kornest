# Kornest Console — deployment

**Kornest Console** is the internal operator dashboard (`platform-admin/`). Customers never see it. Production URL: **`https://console.kornest.com`**.

## Build

Console is included in the standard production build:

```bash
pnpm build
```

Outputs:

| Artifact | Path |
|----------|------|
| Customer SPA | `dist/spa/` |
| Kornest Console | `dist/platform-admin/` |
| API server | `dist/server/node-build.mjs` |

Local dev (hot reload):

```bash
pnpm dev          # customer app + API (port 8000)
pnpm dev:admin    # console only (port 8001, proxies /api → 8000)
```

## How routing works

The production server picks the SPA by **Host** header:

| Host | Serves |
|------|--------|
| `kornest.com`, `www.kornest.com`, `app.kornest.com`, … | `dist/spa` (customer app) |
| `console.kornest.com` | `dist/platform-admin` (Kornest Console) |

Configure hosts with:

```env
CONSOLE_HOSTS=console.kornest.com
```

Comma-separated for staging, e.g. `console.kornest.com,console.kornest.jetixia.com`.

## DNS (Cloudflare)

You already have:

```
console.kornest.com  A  →  168.119.145.188  (Proxied OK for HTTPS)
```

Same origin IP as the main app — one Node process serves both SPAs.

## Nginx (if terminating TLS on VPS)

Proxy **both** customer and console hostnames to the same Node port:

```nginx
server {
    listen 443 ssl http2;
    server_name kornest.com www.kornest.com console.kornest.com;

    # ssl_certificate ...

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

**Important:** Preserve `Host` — the app uses it to choose customer vs console static files.

## VPS layout (Hetzner `168.119.145.188`)

| Item | Dev (`--dev`) | Prod (`--prod`) |
|------|---------------|-----------------|
| SSH | `imtiaz@168.119.145.188` | same |
| Repo path | `~/projects/planixia` | `~/projects/kornest` |
| systemd | `planixia.service` | `kornest.service` |
| Node port | **8000** | **8001** |
| Domains | `planixia.jetixia.com` | `kornest.com`, `www`, `console.kornest.com` |
| nginx site | `sites-enabled/planixia` → `:8000` | `sites-enabled/kornest` → `:8001` |
| Deploy | `~/deploy-planixia.sh --dev` | `~/deploy-planixia.sh --prod` |

Dev and prod are **isolated** — deploying staging does not restart or reconfigure production.

DNS (Cloudflare): `kornest.com` and `console.kornest.com` → `168.119.145.188` (proxied OK).

## Deploy commands

```bash
# Staging only (planixia.jetixia.com)
~/deploy-planixia.sh --dev

# Production (kornest.com + Kornest Console)
~/deploy-planixia.sh --prod
```

First `--prod` run bootstraps `~/projects/kornest` (clone from planixia), installs `kornest.service`, patches nginx → port 8001, and seeds console admin.

After rsync from local (no git push):

```bash
SKIP_PULL=1 ~/deploy-planixia.sh --prod
# or
SKIP_PULL=1 ~/deploy-planixia.sh --dev
```

Script source in repo: `docs/meet/scripts/deploy-planixia.sh`

## Manual / one-time

1. Install deploy script: `cp docs/meet/scripts/deploy-planixia.sh ~/deploy-planixia.sh && chmod +x ~/deploy-planixia.sh`
2. First prod: `~/deploy-planixia.sh --prod` (needs sudo for systemd + nginx)
3. Console login: **https://console.kornest.com/login**

## Security

- Console uses **`platform_admins`** collection — not customer `users`
- API: `/api/platform/*` with platform admin token headers
- Keep `robots: noindex` (set in `platform-admin/index.html`)
- Do not link Console from the public marketing site
- Restrict access by IP or VPN if desired (nginx `allow` / Cloudflare Access)

## Related

- [BRAND.md](./BRAND.md) — naming (`Kornest Console`, `console.kornest.com`)
- [KORNEST_SUBSCRIPTION_AND_ROADMAP.md](./KORNEST_SUBSCRIPTION_AND_ROADMAP.md) — platform admin features
