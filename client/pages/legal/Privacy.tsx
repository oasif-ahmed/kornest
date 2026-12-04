import { Link } from "react-router-dom";
import { LegalPageLayout } from "@/components/legal/LegalPageLayout";
import { BRAND_EMAIL, BRAND_NAME } from "@shared/brand";

export default function Privacy() {
  return (
    <LegalPageLayout
      title="Privacy Policy"
      lastUpdated="July 23, 2026"
      intro={`This Privacy Policy explains how ${BRAND_NAME} ("we", "us") collects, uses, and protects information when you use our website and workspace at kornest.com.`}
      sections={[
        {
          title: "1. Who we are",
          body: (
            <p>
              {BRAND_NAME} is a team workspace product operated by Jetixia. For privacy
              requests contact{" "}
              <a href={`mailto:${BRAND_EMAIL.support}`}>{BRAND_EMAIL.support}</a>.
            </p>
          ),
        },
        {
          title: "2. Information we collect",
          body: (
            <ul>
              <li>
                <strong>Account data:</strong> name, email, organization name, role, and
                authentication credentials you provide at signup or invite acceptance.
              </li>
              <li>
                <strong>Workspace content:</strong> tasks, projects, documents, chat
                messages, meeting metadata, leave records, and files you upload to your
                organization workspace.
              </li>
              <li>
                <strong>Usage data:</strong> logins, feature usage, IP address, browser type,
                and device information used for security, billing, and product improvement.
              </li>
              <li>
                <strong>Payment data:</strong> processed by Stripe; we do not store full card
                numbers on our servers.
              </li>
            </ul>
          ),
        },
        {
          title: "3. How we use information",
          body: (
            <ul>
              <li>Provide, operate, and improve the {BRAND_NAME} service.</li>
              <li>Authenticate users and enforce organization access controls.</li>
              <li>Send transactional email (verification, invites, billing, notifications).</li>
              <li>Process subscriptions and trials through our payment provider.</li>
              <li>Detect abuse, secure the platform, and comply with legal obligations.</li>
            </ul>
          ),
        },
        {
          title: "4. Sharing",
          body: (
            <>
              <p>We do not sell your personal data. We share information only:</p>
              <ul>
                <li>With subprocessors that help us run the service (hosting, email, payments, storage).</li>
                <li>Within your organization according to roles and permissions you configure.</li>
                <li>When required by law or to protect rights, safety, and security.</li>
              </ul>
            </>
          ),
        },
        {
          title: "5. Data retention",
          body: (
            <p>
              We retain account and workspace data while your subscription is active. After
              cancellation or deletion, we remove or anonymize data within a reasonable period,
              except where retention is required for legal, billing, or security purposes.
            </p>
          ),
        },
        {
          title: "6. Security",
          body: (
            <p>
              We use industry-standard safeguards including encryption in transit (TLS),
              access controls, and isolated organization data. See our{" "}
              <Link to="/security" className="text-primary underline underline-offset-2">
                Security
              </Link>{" "}
              page for more detail.
            </p>
          ),
        },
        {
          title: "7. Your rights",
          body: (
            <p>
              Depending on your location, you may have rights to access, correct, export, or
              delete personal data. Contact{" "}
              <a href={`mailto:${BRAND_EMAIL.support}`}>{BRAND_EMAIL.support}</a> and we will
              respond within applicable timeframes.
            </p>
          ),
        },
        {
          title: "8. Cookies & analytics",
          body: (
            <p>
              We use essential cookies for authentication and session management. On production
              marketing domains we may use analytics (e.g. Google Analytics) to understand site
              usage. You can control cookies through your browser settings.
            </p>
          ),
        },
        {
          title: "9. Changes",
          body: (
            <p>
              We may update this policy from time to time. Material changes will be posted on
              this page with an updated date. Continued use after changes constitutes acceptance.
            </p>
          ),
        },
        {
          title: "10. Contact",
          body: (
            <p>
              Questions about this policy:{" "}
              <a href={`mailto:${BRAND_EMAIL.support}`}>{BRAND_EMAIL.support}</a>
            </p>
          ),
        },
      ]}
    />
  );
}
