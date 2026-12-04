# Hetzner Object Storage — Kornest org files

Kornest stores **all org uploads** in **Hetzner Object Storage** (S3-compatible API), not on the VPS disk and not on a **Storage Box**.

| Use | Service |
|-----|---------|
| Images, chat files, docs, **meeting recordings** | **Object Storage** ✅ |
| MongoDB backups, manual archives | Storage Box (optional, ops only) |
| App + database | VPS disk |

---

## 1. Create bucket (Hetzner Console)

1. **Object Storage** → create bucket (e.g. `kornest`)
2. Create **access key** + secret (S3 credentials)
3. Note **endpoint** (e.g. `https://fsn1.your-objectstorage.com`)
4. Set **public URL** if you serve files directly (bucket URL or custom domain)

---

## 2. Server `.env`

```env
STORAGE_PROVIDER=hetzner
HETZNER_ACCESS_KEY=your-key
HETZNER_SECRET_KEY=your-secret
HETZNER_ENDPOINT=https://fsn1.your-objectstorage.com
HETZNER_BUCKET_NAME=kornest
HETZNER_PUBLIC_URL=https://kornest.fsn1.your-objectstorage.com
```

Production boot **fails** if these are missing (`validateObjectStorageEnv`).

---

## 3. Verify

```bash
curl -s https://kornest.jetixia.com/api/health/storage | jq .
```

Expected:

```json
{
  "status": "ok",
  "provider": "hetzner",
  "bucket": "kornest",
  "pathPrefix": "orgs/{organizationId}/uploads/"
}
```

---

## 4. How files are stored

| Step | What happens |
|------|----------------|
| Upload | `POST /api/upload` → `StorageService` → S3 `putObject` |
| Key | `orgs/{orgId}/uploads/{uuid}.ext` (general) |
| Meeting recordings | `kornest-meeting/orgs/{orgId}/{uuid}.webm` |
| Ledger | `OrganizationFile` in MongoDB (`source`: task, chat, meeting, …) |
| Quota | `org.usage.storageUsedBytes` += file size |
| Meeting record | Stop recording → auto-upload `source=meeting` → same bucket |

Logs (meeting uploads):

```bash
sudo journalctl -u kornest -f | grep meet.recording
```

---

## 5. Plan storage limits

| Plan | Quota |
|------|-------|
| Starter | 500 MB |
| Team | 10 GB |
| Business | 50 GB |

Shown in **Settings → Billing → Storage**. Over quota → `413 Storage quota exceeded`.

---

## 6. Storage Box (do not use for app uploads)

Storage Box (SFTP/WebDAV) is **not** wired into Kornest. Using it would require mounting on the VPS and rewriting `server/storage/`. Keep Storage Box for **backups only**.

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| `status: degraded` on `/api/health/storage` | Set all `HETZNER_*` vars, restart app |
| Upload 500 | Check bucket name, credentials, endpoint region |
| Recording upload fails | Business plan + `recording` module; check quota in Billing |
| File 404 in browser | `HETZNER_PUBLIC_URL` must match how objects are exposed |
