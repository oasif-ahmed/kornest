# Meet — Deploy Workflow (code vs server secrets)

## The rule

| What | Where it lives | Updated by |
|------|----------------|------------|
| **Bug fixes, SFU auth, cleanup** | Git repo (`server/`, `client/`) | `git push` → pull on VPS → `pnpm build` |
| **Secrets & server IP** | VPS `.env` only | Manual once, or `systemctl edit` EnvironmentFile |
| **Template / documentation** | `.env.example` in repo | Developers copy when setting up |

**Never put production secrets in git.**  
**Never run `sed` on `.env` in deploy scripts** — that overwrites operator changes.

---

## Why manual VPS `sed` was wrong

The commands in `10-VPS-COMMANDS.md` block 4 were for **one-time bootstrap** only.  
If `.env` is tracked in git (this repo had `!.env` in `.gitignore`), a push could overwrite server values.

**Fix applied in repo:**
- `.env` is gitignored
- `.env.example` documents all Meet variables (placeholders only)
- Production startup validates `MEDIASOUP_ANNOUNCED_IP`, `AUTH_SECRET`, `MONGODB_URI`

---

## First-time server setup

```bash
cd /path/to/kornest
cp .env.example .env
nano .env   # set MEDIASOUP_ANNOUNCED_IP, AUTH_SECRET, TURN_*, MONGODB_URI, APP_URL
```

Use your Hetzner IPv4:
```bash
curl -4 -s ifconfig.me
```

---

## Every deploy (safe — does not touch .env)

Use **`~/deploy-planixia.sh`** with the target environment:

```bash
# Staging — planixia.jetixia.com only (port 8000)
~/deploy-planixia.sh --dev

# Production — kornest.com + console.kornest.com (port 8001)
~/deploy-planixia.sh --prod
```

Each mode uses its own repo directory, `.env`, port, and systemd unit — dev deploys never affect production.

Legacy manual flow (same repo path):

```bash
cd ~/projects/planixia   # dev only
git pull
pnpm install   # or npm install --legacy-peer-deps
pnpm build     # or npm run build
sudo systemctl restart planixia.service
```

---

## Optional: systemd EnvironmentFile (instead of .env in app dir)

```ini
# /etc/systemd/system/kornest.service.d/override.conf
[Service]
EnvironmentFile=/etc/kornest/production.env
```

Then secrets live in `/etc/kornest/production.env` (mode 600), completely outside the git tree.

---

## What Phase 1 changed in code (not on VPS manually)

1. Room ID normalization — `shared/meet.ts`
2. SFU socket authorization — `server/lib/sfuAuth.ts`
3. Full MediaSoup cleanup — `server/services/mediasoup.ts`
4. No hardcoded announced IP — reads `MEDIASOUP_ANNOUNCED_IP` only
5. Production env validation — `server/lib/validateProductionEnv.ts`
6. Client uses same room id normalization — `useSFU.ts`, `MeetingRoom.tsx`

After merge: **pull + build + restart** on VPS. Ensure `.env` already has correct `MEDIASOUP_ANNOUNCED_IP`.
