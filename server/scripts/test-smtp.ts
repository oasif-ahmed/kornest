/**
 * Send test emails from Kornest mailboxes via Mailcow SMTP.
 *
 * Usage (on VPS with .env or inline secrets):
 *   TEST_EMAIL_TO=imtiaz@jetixia.com pnpm test:smtp
 *
 * Optional per-mailbox passwords (default: SMTP_PASS):
 *   NOREPLY_PASS=... SUPPORT_PASS=... SALES_PASS=...
 */
import "dotenv/config";
import nodemailer from "nodemailer";
import { BRAND_NAME } from "../../shared/brand";

const TO = (process.env.TEST_EMAIL_TO || "imtiaz@jetixia.com").trim();
const HOST = process.env.SMTP_HOST || "mail.jetixia.com";
const PORT = parseInt(process.env.SMTP_PORT || "587", 10);
const SECURE = process.env.SMTP_SECURE === "true";

const MAILBOXES = [
  {
    address: process.env.NOREPLY_EMAIL || "noreply@kornest.com",
    pass: process.env.NOREPLY_PASS || process.env.SMTP_PASS,
    label: "App / transactional",
  },
  {
    address: process.env.SUPPORT_EMAIL || "support@kornest.com",
    pass: process.env.SUPPORT_PASS || process.env.SMTP_PASS,
    label: "Support inbox",
  },
  {
    address: process.env.SALES_EMAIL || "sales@kornest.com",
    pass: process.env.SALES_PASS || process.env.SMTP_PASS,
    label: "Sales / pricing CTAs",
  },
];

async function sendTest(from: string, pass: string, label: string) {
  const transporter = nodemailer.createTransport({
    host: HOST,
    port: PORT,
    secure: SECURE,
    auth: { user: from, pass },
    tls: { rejectUnauthorized: process.env.SMTP_TLS_REJECT_UNAUTHORIZED !== "false" },
  });

  const subject = `[${BRAND_NAME} test] ${from}`;
  const html = `
    <div style="font-family: sans-serif; padding: 24px;">
      <h2>${BRAND_NAME} SMTP test</h2>
      <p><strong>From:</strong> ${from}</p>
      <p><strong>Role:</strong> ${label}</p>
      <p><strong>SMTP host:</strong> ${HOST}:${PORT}</p>
      <p>If you received this, Mailcow delivery for <code>${from}</code> is working.</p>
    </div>
  `;

  await transporter.sendMail({
    from: `"${BRAND_NAME}" <${from}>`,
    to: TO,
    subject,
    html,
  });

  console.log(`✓ Sent from ${from} → ${TO}`);
}

async function main() {
  if (!process.env.SMTP_PASS && !process.env.NOREPLY_PASS) {
    console.error("Set SMTP_PASS (or NOREPLY_PASS / SUPPORT_PASS / SALES_PASS) in .env");
    process.exit(1);
  }

  console.log(`Sending ${MAILBOXES.length} test emails to ${TO} via ${HOST}:${PORT}…`);

  for (const box of MAILBOXES) {
    if (!box.pass) {
      console.error(`✗ Missing password for ${box.address}`);
      process.exit(1);
    }
    try {
      await sendTest(box.address, box.pass, box.label);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`✗ Failed ${box.address}: ${msg}`);
      process.exit(1);
    }
  }

  console.log("Done — check inbox (and spam) at", TO);
}

main();
