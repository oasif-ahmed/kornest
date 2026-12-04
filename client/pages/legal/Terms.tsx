import { Link } from "react-router-dom";
import { LegalPageLayout } from "@/components/legal/LegalPageLayout";
import { BRAND_EMAIL, BRAND_NAME } from "@shared/brand";

export default function Terms() {
  return (
    <LegalPageLayout
      title="Terms of Service"
      lastUpdated="July 23, 2026"
      intro={`These Terms of Service ("Terms") govern your access to and use of ${BRAND_NAME}. By creating an account or using the service, you agree to these Terms.`}
      sections={[
        {
          title: "1. The service",
          body: (
            <p>
              {BRAND_NAME} provides a multi-module team workspace including project
              management, chat, documents, meetings, noticeboard, and leave management. Features
              vary by subscription plan. We may update or discontinue features with reasonable
              notice where practicable.
            </p>
          ),
        },
        {
          title: "2. Accounts & organizations",
          body: (
            <ul>
              <li>You must provide accurate registration information and keep credentials secure.</li>
              <li>
                Organization owners and admins are responsible for invites, roles, and content
                created within their workspace.
              </li>
              <li>
                You must be at least 16 years old (or the minimum age required in your
                jurisdiction) to use the service.
              </li>
            </ul>
          ),
        },
        {
          title: "3. Acceptable use",
          body: (
            <>
              <p>You agree not to:</p>
              <ul>
                <li>Violate laws or infringe others&apos; intellectual property or privacy rights.</li>
                <li>Upload malware, spam, or abusive content.</li>
                <li>Attempt unauthorized access to systems, accounts, or data.</li>
                <li>Reverse engineer or resell the service except as expressly permitted.</li>
                <li>Use the service to store or transmit illegal content.</li>
              </ul>
            </>
          ),
        },
        {
          title: "4. Your content",
          body: (
            <p>
              You retain ownership of content you submit. You grant {BRAND_NAME} a limited
              license to host, process, and display that content solely to provide the service
              to you and your organization members. You are responsible for ensuring you have
              rights to the content you upload.
            </p>
          ),
        },
        {
          title: "5. Subscriptions & billing",
          body: (
            <ul>
              <li>
                Paid plans, trials, and seat limits are described on our{" "}
                <Link to="/pricing" className="text-primary underline underline-offset-2">
                  Pricing
                </Link>{" "}
                page.
              </li>
              <li>
                Subscriptions renew automatically unless cancelled before the renewal date.
                Billing is handled by Stripe subject to their terms.
              </li>
              <li>
                Free trials convert to paid plans unless cancelled before the trial ends, as
                shown in your account and checkout flow.
              </li>
              <li>Fees are non-refundable except where required by law or stated in writing.</li>
            </ul>
          ),
        },
        {
          title: "6. Availability & support",
          body: (
            <p>
              We aim for high availability but do not guarantee uninterrupted service. Support is
              available at{" "}
              <a href={`mailto:${BRAND_EMAIL.support}`}>{BRAND_EMAIL.support}</a> for paid
              customers according to your plan.
            </p>
          ),
        },
        {
          title: "7. Termination",
          body: (
            <p>
              You may cancel at any time through account settings or by contacting support. We
              may suspend or terminate access for material breach of these Terms, non-payment, or
              risk to the platform. Upon termination, your right to use the service ends; export
              data before cancellation where possible.
            </p>
          ),
        },
        {
          title: "8. Disclaimers",
          body: (
            <p>
              THE SERVICE IS PROVIDED &quot;AS IS&quot; WITHOUT WARRANTIES OF MERCHANTABILITY,
              FITNESS FOR A PARTICULAR PURPOSE, OR NON-INFRINGEMENT TO THE MAXIMUM EXTENT
              PERMITTED BY LAW.
            </p>
          ),
        },
        {
          title: "9. Limitation of liability",
          body: (
            <p>
              TO THE MAXIMUM EXTENT PERMITTED BY LAW, {BRAND_NAME.toUpperCase()} AND ITS
              OPERATORS WILL NOT BE LIABLE FOR INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR
              PUNITIVE DAMAGES, OR ANY LOSS OF PROFITS, DATA, OR GOODWILL. OUR TOTAL LIABILITY
              FOR ANY CLAIM RELATING TO THE SERVICE IS LIMITED TO THE AMOUNT YOU PAID US IN THE
              TWELVE MONTHS BEFORE THE CLAIM.
            </p>
          ),
        },
        {
          title: "10. Privacy",
          body: (
            <p>
              Our collection and use of personal data is described in the{" "}
              <Link to="/privacy" className="text-primary underline underline-offset-2">
                Privacy Policy
              </Link>
              , which is incorporated into these Terms.
            </p>
          ),
        },
        {
          title: "11. Changes to Terms",
          body: (
            <p>
              We may modify these Terms. We will post the updated version on this page. Material
              changes may also be communicated by email or in-product notice. Continued use after
              the effective date constitutes acceptance.
            </p>
          ),
        },
        {
          title: "12. Contact",
          body: (
            <p>
              Legal and billing questions:{" "}
              <a href={`mailto:${BRAND_EMAIL.support}`}>{BRAND_EMAIL.support}</a>
              {" · "}
              Enterprise sales:{" "}
              <a href={`mailto:${BRAND_EMAIL.sales}`}>{BRAND_EMAIL.sales}</a>
            </p>
          ),
        },
      ]}
    />
  );
}
