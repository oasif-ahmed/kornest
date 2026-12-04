import { LegalPageLayout } from "@/components/legal/LegalPageLayout";
import { BRAND_EMAIL, BRAND_NAME } from "@shared/brand";

export default function Security() {
  return (
    <LegalPageLayout
      title="Security"
      lastUpdated="July 23, 2026"
      intro={`${BRAND_NAME} is built for teams that trust us with their work. This page summarizes how we protect your data and workspace.`}
      sections={[
        {
          title: "Infrastructure",
          body: (
            <ul>
              <li>
                Production workloads run on dedicated cloud infrastructure in the EU (Hetzner)
                with network isolation and monitored uptime.
              </li>
              <li>
                File uploads are stored in Hetzner Object Storage (S3-compatible), separate from
                application servers.
              </li>
              <li>
                Database access is restricted to application services; customer data is not stored
                on developer laptops.
              </li>
            </ul>
          ),
        },
        {
          title: "Encryption",
          body: (
            <ul>
              <li>
                All traffic between your browser and {BRAND_NAME} uses TLS (HTTPS).
              </li>
              <li>
                WebRTC media for meetings is encrypted in transit between participants.
              </li>
              <li>
                Passwords are hashed; we never store plain-text passwords.
              </li>
            </ul>
          ),
        },
        {
          title: "Authentication & access",
          body: (
            <ul>
              <li>Email verification for new accounts.</li>
              <li>Organization-scoped data — users only see workspaces they belong to.</li>
              <li>Role-based permissions (owner, admin, member) within each organization.</li>
              <li>
                Platform operator access (Kornest Console) is separate from customer accounts and
                audited.
              </li>
              <li>Optional two-factor authentication (TOTP) where enabled in settings.</li>
            </ul>
          ),
        },
        {
          title: "Email & communications",
          body: (
            <p>
              Transactional email is sent from verified @{BRAND_EMAIL.noreply.split("@")[1]}{" "}
              addresses via our mail infrastructure (SPF, DKIM, DMARC configured). We do not send
              marketing email without consent.
            </p>
          ),
        },
        {
          title: "Payments",
          body: (
            <p>
              Subscription billing is processed by Stripe. Card details are collected and stored
              by Stripe, not on {BRAND_NAME} servers. We receive only tokens and billing metadata
              needed for your account.
            </p>
          ),
        },
        {
          title: "Backups & recovery",
          body: (
            <p>
              Database backups are performed on a regular schedule. We maintain procedures to
              restore service after infrastructure failures. Organization export features may be
              available depending on your plan.
            </p>
          ),
        },
        {
          title: "Monitoring & incident response",
          body: (
            <p>
              We monitor application health, errors, and security-relevant events. If we become
              aware of a data breach affecting your organization, we will notify affected
              customers without undue delay as required by applicable law.
            </p>
          ),
        },
        {
          title: "Your responsibilities",
          body: (
            <ul>
              <li>Use strong, unique passwords and enable 2FA where available.</li>
              <li>Review organization members and roles regularly.</li>
              <li>Do not share login credentials or API tokens.</li>
              <li>Report suspected abuse or vulnerabilities promptly.</li>
            </ul>
          ),
        },
        {
          title: "Report a security issue",
          body: (
            <p>
              If you discover a vulnerability or security concern, contact{" "}
              <a href={`mailto:${BRAND_EMAIL.support}`}>{BRAND_EMAIL.support}</a> with details.
              Please do not publicly disclose issues before we have had a reasonable opportunity
              to investigate.
            </p>
          ),
        },
      ]}
    />
  );
}
