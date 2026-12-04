import { Link } from "react-router-dom";
import { MarketingPageLayout } from "@/components/marketing/MarketingPageLayout";
import { BRAND_EMAIL, BRAND_NAME, BRAND_TAGLINE } from "@shared/brand";

export default function About() {
  return (
    <MarketingPageLayout
      eyebrow="Company"
      title={`About ${BRAND_NAME}`}
      intro={`${BRAND_NAME} is a company operating system for product teams and agencies — ${BRAND_TAGLINE.toLowerCase()}.`}
    >
      <div className="space-y-10 text-sm leading-relaxed text-muted-foreground">
        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-foreground tracking-tight">Our mission</h2>
          <p>
            Most teams juggle a dozen disconnected tools for tasks, chat, docs, meetings, and HR.
            {BRAND_NAME} brings that work into one calm workspace so founders and ops leads can ship
            without tool fatigue.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-foreground tracking-tight">Who we serve</h2>
          <p>
            We built {BRAND_NAME} for agencies and product teams of roughly 15–75 people — teams
            that need agile project management, internal communication, and lightweight HR in one
            place, without enterprise complexity or pricing.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-foreground tracking-tight">What&apos;s included</h2>
          <ul className="list-disc ml-4 space-y-2">
            <li>Tasks, backlog, sprints, and project workspaces</li>
            <li>Team chat and docs</li>
            <li>Video meetings and rooms</li>
            <li>Noticeboard and leave management (Business plan)</li>
            <li>Per-seat billing with a 30-day Business trial on signup</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-foreground tracking-tight">Get in touch</h2>
          <p>
            Questions or partnership inquiries:{" "}
            <a href={`mailto:${BRAND_EMAIL.support}`} className="text-primary underline underline-offset-2">
              {BRAND_EMAIL.support}
            </a>
            {" · "}
            Sales:{" "}
            <a href={`mailto:${BRAND_EMAIL.sales}`} className="text-primary underline underline-offset-2">
              {BRAND_EMAIL.sales}
            </a>
          </p>
          <p>
            Ready to try it?{" "}
            <Link to="/signup" className="text-primary underline underline-offset-2">
              Start free
            </Link>{" "}
            or see{" "}
            <Link to="/pricing" className="text-primary underline underline-offset-2">
              pricing
            </Link>
            .
          </p>
        </section>
      </div>
    </MarketingPageLayout>
  );
}
