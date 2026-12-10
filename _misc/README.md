# Kornest

**Kornest** (package name: `kornest`, repo: `tasks-sys-V2`) is a full-stack **team collaboration and planning platform** for modern organizations. It combines agile task management, real-time chat, built-in video meetings, internal docs, noticeboard, and leave/HR management in a single product.

Production branding: [Kornest — Advanced Planning Systems](https://kornest.com)

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [How the Task Board Works](#how-the-task-board-works)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
- [Scripts](#scripts)
- [Configuration](#configuration)
- [Authentication & Multi-Tenancy](#authentication--multi-tenancy)
- [Frontend Routes](#frontend-routes)
- [API Overview](#api-overview)
- [Storage & File Uploads](#storage--file-uploads)
- [Real-Time & Video](#real-time--video)
- [Subscription & Roadmap](#subscription--roadmap)
- [Deployment](#deployment)
- [Related Documentation](#related-documentation)

---

## Overview

Kornest is built for **organizations** (teams/companies). When a user signs up, an organization is created and they become the **owner**. Additional members join via invite links with roles `owner`, `admin`, or `member`.

| Concept | Description |
|---------|-------------|
| **Tenant** | Organization — all data is scoped by `organizationId` |
| **Roles** | `owner` (full control), `admin` (manage members, policies), `member` (standard access) |
| **Product UI** | `client/` → customer app at `kornest.com` / `app.kornest.com` |
| **Kornest Console** | `platform-admin/` → `console.kornest.com` (`pnpm dev:admin` on port 8001) |

---

## Key Features

### Planning & Tasks

| Feature | Route | Description |
|---------|-------|-------------|
| **Dashboard** | `/dashboard` | Overview, activity, charts, schedule calendar |
| **All Tasks** | `/tasks` | Kanban/list board tied to the **active sprint** |
| **Backlog** | `/backlog` | Groom and rank work before sprints |
| **Scrum Board** | `/scrum` | Sprint-focused board view |
| **Reports** | `/reports` | Sprint metrics and reporting |
| **Projects** | `/projects`, `/projects/:id` | Optional portfolio view with milestones (not required for the board) |

**Task capabilities:** epics, stories, tasks, bugs, sub-tasks, story points, assignees, due dates, comments, attachments, submissions, activity history, drag-and-drop, burndown charts.

### Communication

| Feature | Route | Description |
|---------|-------|-------------|
| **Chat** | `/chat` | Public/private channels, direct messages, reactions, edits, attachments |
| **Noticeboard** | `/noticeboard` | Internal announcements, channels, read/ack tracking, scheduling |
| **Docs & Planning** | `/docs`, `/docs/:id` | TipTap rich-text wiki, collections, password-protected docs |

### Video (Meetings)

| Feature | Route | Description |
|---------|-------|-------------|
| **Meetings** | `/meetings`, `/meetings/:id` | Schedule, join, and manage video calls — **single customer video entry** |
| **Room (legacy)** | `/room` | Redirects to `/meetings` — internal Agora hub retained in codebase, not sold separately |

Video features include participant grid, screen share, recording (Business+), background effects, captions, in-meeting chat, and meeting invites.

### People & HR

| Feature | Route | Description |
|---------|-------|-------------|
| **Teams** | `/teams`, `/teams/:id` | Sub-teams within the organization |
| **Leave Management** | `/leave`, `/leave/apply` | Balances, requests, multi-step approvals (manager/HR), calendar, policies, export |

### Settings & Administration

| Feature | Route | Description |
|---------|-------|-------------|
| **Settings** | `/settings` | Profile, organization, security (2FA), notifications, appearance, integrations |
| **Org Admin** | `/admin` | Org-level user and email settings (not in sidebar; direct URL for owners/admins) |

---

## How the Task Board Works

The core agile workflow is **sprint-based**, not project-based:

```
Organization → Sprints (ACTIVE) → Tasks on board
                    ↓
              Backlog (ranked work)
```

- **`/tasks`**, **`/backlog`**, and **`/scrum`** are driven by **sprints** and **organization** scope.
- **`projectId`** on a task is **optional** — a label for portfolio grouping only.
- **`/projects`** is a separate milestones/portfolio view; the board works without it.

---

## Tech Stack

| Layer | Technologies |
|-------|--------------|
| **Runtime** | Node.js, TypeScript, pnpm |
| **Frontend** | React 18, React Router 6, Vite 7 |
| **UI** | Tailwind CSS 3, Radix UI, Lucide, Framer Motion, Recharts |
| **State** | TanStack React Query, React Hook Form, Zod |
| **Backend** | Express 5, Multer, Socket.io |
| **Database** | MongoDB + Mongoose |
| **Auth** | bcrypt, email verification, 2FA, invites |
| **Rich text** | TipTap |
| **Drag & drop** | @dnd-kit |
| **Video** | Agora RTC SDK (Meetings); MediaPipe for effects |
| **Effects** | MediaPipe selfie segmentation, React Three Fiber |
| **File storage** | Hetzner Object Storage or AWS S3 (pluggable via `server/storage/`) |
| **Email** | Nodemailer |
| **Scheduling** | node-cron (task summary emails) |
| **Testing** | Vitest |

---

## Project Structure

```
tasks-sys-V2/
├── client/                      # Customer product UI (Kornest app)
│   ├── App.tsx                  # Routes and providers
│   ├── pages/                   # Dashboard, Tasks, Chat, Room, Leave, etc.
│   ├── components/              # Feature and layout components
│   │   ├── layout/              # Sidebar, Header, MainLayout
│   │   ├── tasks/               # Board, cards, sprint forms
│   │   ├── chat/                # Chat window, messages
│   │   ├── meetings/            # Video grid, controls
│   │   ├── video/               # Agora room components
│   │   ├── docs/                # TipTap editor, collections
│   │   ├── noticeboard/         # Notices, channels
│   │   └── ui/                  # shadcn/Radix primitives
│   ├── contexts/                # Auth, Socket, VideoEffects
│   ├── hooks/                   # useTasks, useAuth, useDocs, etc.
│   └── lib/                     # api.ts, utils, query keys
├── server/                      # Express API
│   ├── index.ts                 # Route registration
│   ├── node-build.ts            # Production entry
│   ├── db/                      # MongoDB connection, seed
│   ├── models/                  # Mongoose schemas
│   ├── routes/                  # auth, tasks, chat, meetings, leave, etc.
│   ├── services/                # Email, scheduler, mediasoup
│   ├── storage/                 # Hetzner/S3 abstraction
│   └── signaling.ts             # Socket.io for meetings
├── shared/                      # Shared TypeScript types
├── docs/                        # Project documentation
│   └── KORNEST_SUBSCRIPTION_AND_ROADMAP.md
├── platform-admin/              # Owner dashboard (system login via platform_admins)
├── vite.config.ts               # Client + Express dev plugin
├── index.html
└── package.json
```

---

## Prerequisites

- **Node.js** 20+ (server build targets Node 22)
- **pnpm** 10+ (`packageManager` in `package.json`)
- **MongoDB** (local or Atlas)
- **Optional:** Hetzner/S3 credentials, Agora app ID, SMTP for email

---

## Getting Started

### 1. Install dependencies

```bash
git clone <repo-url>
cd tasks-sys-V2
pnpm install
```

### 2. Environment variables

Create a `.env` file in the project root. **Do not commit secrets.**

```env
# Core
MONGODB_URI=mongodb://127.0.0.1:27017/kornest
PORT=3000
APP_URL=http://localhost:8000
FRONTEND_URL=http://localhost:8000

# Storage (Hetzner default)
STORAGE_PROVIDER=hetzner
HETZNER_ACCESS_KEY=
HETZNER_SECRET_KEY=
HETZNER_ENDPOINT=
HETZNER_BUCKET_NAME=
HETZNER_PUBLIC_URL=

# Agora video
AGORA_APP_ID=
AGORA_APP_CERTIFICATE=
VITE_AGORA_APP_ID=

# Email (optional)
SMTP_HOST=mail.jetixia.com
SMTP_PORT=587
SMTP_USER=noreply@kornest.com
SMTP_PASS=
SMTP_FROM_EMAIL=noreply@kornest.com
SMTP_FROM_NAME=Kornest
# Human inboxes (UI mailto only): support@kornest.com, sales@kornest.com

# Nav: /room hidden by default (see client/lib/navVisibility.ts CONSOLIDATED_VIDEO_HIDDEN_ROUTES)
# Prefer Admin Console → Settings for module toggles; env hides always win.
# VITE_HIDDEN_NAV_ROUTES=/room
# Optional: ignore Admin Console module toggles in dev (show full menu)
# VITE_IGNORE_PLATFORM_NAV=true
```

### 3. Run in development

```bash
pnpm dev
```

- Vite dev server runs on **port 8000** with Express API mounted as middleware (single origin).
- Open `http://localhost:8000`.

### 4. Production build

```bash
pnpm build
pnpm start
```

- Client → `dist/spa`
- Server → `dist/server/node-build.mjs`
- Default port: `3000` (override with `PORT`).

---

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Dev server (Vite + Express) on port 8000 |
| `pnpm build` | Build client and server |
| `pnpm build:client` | Vite SPA → `dist/spa` |
| `pnpm build:server` | Server bundle → `dist/server` |
| `pnpm start` | Run production server |
| `pnpm typecheck` | TypeScript check |
| `pnpm test` | Vitest |
| `pnpm format.fix` | Prettier |

---

## Configuration

| File | Purpose |
|------|---------|
| `vite.config.ts` | Client build, `@/` → `client/`, Express dev plugin |
| `vite.config.server.ts` | Server ESM bundle |
| `tailwind.config.ts` | Theme, dark mode (`class`) |
| `tsconfig.json` | Path aliases `@/*`, `@shared/*` |

---

## Authentication & Multi-Tenancy

### Signup flow

1. User registers with `organizationName` → creates **Organization** + **User** (`role: owner`).
2. Server returns `{ token, user }`; client stores in `localStorage`.
3. Invites add members with `admin` or `member` role.

### API authentication

- Client sends **`x-user-id`** on requests via `authFetch()` (`client/lib/api.ts`).
- Token is base64 `userId:timestamp` (generated at login/signup).
- All task, chat, meeting, and leave data is filtered by the user's **`organizationId`**.

### Security note

JWT/session hardening is on the roadmap before billing goes live. See [docs/KORNEST_SUBSCRIPTION_AND_ROADMAP.md](./docs/KORNEST_SUBSCRIPTION_AND_ROADMAP.md).

---

## Frontend Routes

| Path | Page | Access |
|------|------|--------|
| `/login`, `/signup`, `/forgot-password` | Auth | Public |
| `/verify-email-pending`, `/accept-invite` | Auth | Public |
| `/dashboard` | Dashboard | Authenticated |
| `/projects`, `/projects/:id` | Projects | Authenticated |
| `/backlog` | Backlog | Authenticated |
| `/tasks` | Tasks | Authenticated |
| `/scrum` | ScrumBoard | Authenticated |
| `/chat` | Chat | Authenticated |
| `/meetings`, `/meetings/:id` | Meetings, MeetingRoom | Authenticated (Team+) |
| `/room` | Redirect → `/meetings` | Authenticated (legacy URL) |
| `/teams`, `/teams/:id` | Teams | Authenticated |
| `/reports` | Reports | Authenticated |
| `/docs`, `/docs/:id` | Docs | Authenticated |
| `/noticeboard` | Noticeboard | Authenticated |
| `/leave`, `/leave/apply` | Leave | Authenticated |
| `/settings` | Settings | Authenticated |
| `/admin` | Org Admin | Authenticated (direct URL; not in sidebar) |

---

## API Overview

All routes are prefixed with `/api/`. Main groups:

| Prefix | Areas |
|--------|--------|
| `/api/auth/*` | Login, signup, profile, invites, members, 2FA, ownership transfer |
| `/api/tasks/*` | CRUD, backlog, move/reorder, comments, attachments, history |
| `/api/sprints/*` | CRUD, start/complete, burndown |
| `/api/projects/*` | CRUD, milestones |
| `/api/teams/*` | Sub-teams and members |
| `/api/channels`, `/api/messages` | Chat |
| `/api/meetings/*` | Meetings and rooms (`type: meeting \| room`) |
| `/api/agora/token` | Agora RTC token |
| `/api/docs/*` | Documents, reorder, password verify |
| `/api/notices/*` | Noticeboard |
| `/api/leave/*` | Leave balances, requests, policies, reports |
| `/api/upload` | File upload to Hetzner/S3 |
| `/api/admin/*` | Org-level admin (users, email settings, stats) |

Health check: `GET /api/ping`

---

## Storage & File Uploads

- Upload endpoint: `POST /api/upload` (multipart or base64 JSON).
- Files stored on **Hetzner Object Storage** or **AWS S3** (`server/storage/`).
- Used by task attachments, chat files, profile avatars, doc images.
- Per-file limit: **50 MB**.
- Org-level storage quotas and metering are planned — see subscription doc.

---

## Real-Time & Video

| Component | Role |
|-----------|------|
| **Socket.io** | Meeting presence, signaling, in-meeting chat, channel events |
| **Agora RTC** | Primary video for Room and Meetings |
| **Mediasoup** | Legacy SFU (being removed) |
| **MediaPipe** | Background blur/replacement in video |

Production direction: **Meetings** (`/meetings`) is the single customer video product. Legacy `/room` redirects to Meetings and is hidden from nav.

---

## Subscription & Roadmap

Billing is **not implemented yet**. Planned model:

| Plan | Highlights |
|------|------------|
| **Starter** | Free — task board, backlog, 5 seats |
| **Team** | Scrum/sprints, chat, docs, Meetings, 10 GB |
| **Business** | Leave HR, recording, 50 GB, more video minutes |
| **Enterprise** | Custom volume pricing |

Full details: **[docs/KORNEST_SUBSCRIPTION_AND_ROADMAP.md](./docs/KORNEST_SUBSCRIPTION_AND_ROADMAP.md)**

Includes: Stripe setup, free trials, promotion codes, storage metering, platform admin, and phased implementation plan.

---

## Deployment

### Node (recommended)

```bash
pnpm build
PORT=3000 node dist/server/node-build.mjs
```

Serve `dist/spa` (customer) and `dist/platform-admin` (Kornest Console) from the same Node process; host-based routing via `CONSOLE_HOSTS`. See **[docs/CONSOLE_DEPLOY.md](./docs/CONSOLE_DEPLOY.md)**.

### Environment

Set `APP_URL`, `FRONTEND_URL`, `MONGODB_URI`, storage keys, and Agora credentials in production. Rotate any secrets that were ever committed to git.

### URLs (planned production)

| App | URL |
|-----|-----|
| Customer product | `kornest.com` / `app.kornest.com` |
| Kornest Console | `console.kornest.com` |

---

## Related Documentation

| Document | Description |
|----------|-------------|
| [KORNEST_SUBSCRIPTION_AND_ROADMAP.md](./docs/KORNEST_SUBSCRIPTION_AND_ROADMAP.md) | Subscription tiers, Stripe, trials, implementation phases |
| [BRAND.md](./docs/BRAND.md) | Customer-facing brand name, domains, email, staging vs production |
| [CONSOLE_DEPLOY.md](./docs/CONSOLE_DEPLOY.md) | Kornest Console build, DNS, nginx, deploy |
| [ORGANIZATION_AND_PROJECT_IDEAS.md](./docs/ORGANIZATION_AND_PROJECT_IDEAS.md) | Org scoping and optional project grouping |
| [AGENTS.md](./AGENTS.md) | Developer guide for adding routes and pages |
| [server/storage/README.md](./server/storage/README.md) | Storage provider abstraction |

---

## License

Private — Kornest / Jetixia. All rights reserved.
