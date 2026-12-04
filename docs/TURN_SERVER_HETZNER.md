# TURN Server Setup on Hetzner VPS

This guide sets up **coturn** (TURN/STUN server) on a Hetzner VPS so video, voice, and screen share work when participants are on different networks or regions.

---

## 1. Prerequisites

- A Hetzner VPS (Ubuntu 22.04 or 24.04 recommended)
- SSH access and your VPS public IP (e.g. `95.217.x.x`)
- A domain pointing to that IP (optional but recommended for TLS; e.g. `turn.kornest.jetixia.com`)

---

## 2. Install coturn on the VPS

SSH into your Hetzner VPS, then run:

```bash
# Update and install coturn
sudo apt update
sudo apt install -y coturn

# Enable coturn to run on boot
sudo systemctl enable coturn
```

---

## 3. Configure coturn

Edit the main config:

```bash
sudo nano /etc/turnserver.conf
```

Use the config below. Replace:

- `YOUR_VPS_PUBLIC_IP` → your VPS public IP (e.g. `95.217.123.45`)
- `your-secret-auth-secret` → a long random string (e.g. `openssl rand -hex 32`)
- If you have a domain for the VPS: set `cert` and `pkey` and use `turns:` in your app (optional).

**Minimal config (listening on public IP, no TLS):**

```ini
# Listen on your VPS public IP (replace with your actual IP)
listening-ip=0.0.0.0
relay-ip=YOUR_VPS_PUBLIC_IP
external-ip=YOUR_VPS_PUBLIC_IP

# Ports (default)
listening-port=3478
tls-listening-port=5349

# Auth: long-term credentials (username + password)
lt-cred-mech
user=kornest:your-secret-auth-secret

# Security
fingerprint
no-multicast-peers
no-cli
```

**If you have a domain and TLS certs (optional, for `turns:`):**

```ini
listening-ip=0.0.0.0
relay-ip=YOUR_VPS_PUBLIC_IP
external-ip=YOUR_VPS_PUBLIC_IP
listening-port=3478
tls-listening-port=5349

# TLS (only if you have certs; e.g. from Let's Encrypt)
# cert=/etc/letsencrypt/live/turn.kornest.jetixia.com/fullchain.pem
# pkey=/etc/letsencrypt/live/turn.kornest.jetixia.com/privkey.pem

lt-cred-mech
user=kornest:your-secret-auth-secret
fingerprint
no-multicast-peers
no-cli
```

Save and exit (`Ctrl+O`, `Enter`, `Ctrl+X`).

---

## 4. Run coturn

Coturn is often disabled by default. Enable and start it:

```bash
# Create override so coturn runs (Ubuntu/Debian)
echo 'TURNSERVER_ENABLED=1' | sudo tee /etc/default/coturn

# Start
sudo systemctl start coturn
sudo systemctl status coturn
```

If you see “active (running)”, coturn is up.

---

## 5. Open firewall ports on the VPS

Allow TURN/STUN and the relay range:

```bash
# UFW (if you use it)
sudo ufw allow 3478/udp
sudo ufw allow 3478/tcp
sudo ufw allow 5349/udp
sudo ufw allow 5349/tcp
# Relay port range (coturn default)
sudo ufw allow 49152:65535/udp
sudo ufw reload
```

On Hetzner Cloud, also open the same ports in the **Firewall** in the Cloud Console (or via API): **3478, 5349** (UDP/TCP) and **49152–65535** (UDP).

---

## 6. Add credentials to your app `.env`

On the **machine where your Node app runs** (not necessarily the VPS where coturn runs), set:

```env
# TURN server (Hetzner VPS – replace with your VPS IP and secret)
TURN_URI=turn:YOUR_VPS_PUBLIC_IP:3478
TURN_USERNAME=kornest
TURN_CREDENTIAL=your-secret-auth-secret
```

- `TURN_URI`: same IP and port as in coturn (`turn:` for non-TLS, or `turns:your-domain.com:5349` if you use TLS).
- `TURN_USERNAME` / `TURN_CREDENTIAL`: same as the `user=username:password` in coturn.

If you use a **domain** and TLS:

```env
TURN_URI=turns:turn.kornest.jetixia.com:5349
TURN_USERNAME=kornest
TURN_CREDENTIAL=your-secret-auth-secret
```

Restart your app so it picks up the new env vars.

---

## 7. Test TURN

1. **From the VPS:**  
   `sudo systemctl status coturn` and check that ports 3478 (and 5349 if TLS) are listening:  
   `sudo ss -ulnp | grep turn`

2. **From the browser:**  
   Join a meeting from two different networks (e.g. phone hotspot and home WiFi). If video/audio/screen share work, TURN is in use when needed.

3. **Optional:** Use a [TURN checker](https://webrtc.github.io/samples/src/content/peerconnection/trickle-ice/) and add your TURN server to see if the relay candidate appears.

---

## Quick reference

| Item        | Example |
|------------|---------|
| VPS IP     | `95.217.x.x` |
| TURN_URI   | `turn:95.217.x.x:3478` |
| USERNAME   | `kornest` (must match coturn `user=`) |
| CREDENTIAL | Same secret as in coturn `user=kornest:SECRET` |
| Ports      | 3478, 5349, 49152–65535/udp |

After this, your app will use this TURN server when direct peer-to-peer fails (e.g. different networks/regions).
