# Kornest — Brand & Naming Guide

## Customer-facing brand

| Context | Use |
|---------|-----|
| **Product name** | **Kornest** (capital K, rest lowercase) |
| **Video meetings** | **Kornest Meet** |
| **Kornest Console** | **Kornest Console** |
| **Legal footer** | `© {year} Kornest. All rights reserved.` |

Do **not** use legacy names in user-visible copy: Booking Desk, Jettask, DevConnect, Fusion Starter.

## Code reference

Import shared constants from `@shared/brand`:

```typescript
import { BRAND_NAME, brandPageTitle, brandCopyright } from "@shared/brand";
```

| Constant | Purpose |
|----------|---------|
| `BRAND_NAME` | UI labels, email headers, TOTP issuer |
| `BRAND_TAGLINE` | Meta descriptions, hero subcopy |
| `BRAND_MEET_NAME` | Meeting invitation emails |
| `brandPageTitle("Settings")` | Browser tab titles |
| `brandCopyright()` | Footers and email footers |

Logo assets live in `public/branding/` (`kornest-logo-*.svg`, `kornest-icon-*.svg`). Use the shared `<Logo />` component.

## Internal vs customer-facing

| Name | Where | Customer-visible? |
|------|-------|-------------------|
| **Kornest** | UI, emails, marketing, domains | Yes |
| `kornest` | npm package, MongoDB db name, env prefixes | No |
| `tasks-sys-V2` | Git repo folder | No |
| Jetixia | Company / infra operator, staging mail host | No (infra only) |

## Domains & environments

| Environment | App URL | Notes |
|-------------|---------|-------|
| **Production** | `https://kornest.com` or `https://app.kornest.com` | Set `APP_URL` in `.env` |
| **Kornest Console** | `https://console.kornest.com` | Operator dashboard; `CONSOLE_HOSTS` |
| **Staging** | `https://kornest.jetixia.com` | Same codebase; different `APP_URL` |
| **Local dev** | `http://localhost:8080` | Default Fusion/Vite port |

Staging uses the **same customer brand** (Kornest). Only infrastructure hostnames differ — never show "Jetixia" or "Booking Desk" in the product UI on staging.

## Email

| Setting | Production default | Override |
|---------|-------------------|----------|
| From name | `Kornest` | `SMTP_FROM_NAME` |
| From address | `noreply@kornest.com` | `SMTP_FROM_EMAIL` |
| Support | `support@kornest.com` | inbox or alias |
| Sales contact | `sales@kornest.com` | inbox or alias |

SMTP host/credentials may point at Jetixia Mailcow on staging; the **From name** must still read "Kornest" to end users.

## Related files

- `shared/brand.ts` — constants
- `shared/email.config.ts` — SMTP defaults
- `index.html` — default page title and OG tags
- `client/components/shared/Logo.tsx` — logo component
- `.env.example` — `APP_URL` staging vs production comment

## Sales & marketing docs

Repo root: `docs/kornest/`

- `docs/kornest/KORNEST_SALES_CONTEXT.md` — internal sales reference
- `docs/kornest/KORNEST_MARKETING_ONE_PAGER.md` — external one-pager
