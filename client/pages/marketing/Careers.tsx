import { MarketingPageLayout } from "@/components/marketing/MarketingPageLayout";
import { BRAND_EMAIL, BRAND_NAME } from "@shared/brand";

export default function Careers() {
  return (
    <MarketingPageLayout
      eyebrow="Company"
      title="Careers"
      intro={`We're an early-stage team building ${BRAND_NAME}. We're not running a public job board yet — but we're always interested in hearing from strong builders.`}
    >
      <div className="space-y-8 text-sm leading-relaxed text-muted-foreground">
        <section className="rounded-xl border border-border/60 bg-card/50 p-6">
          <h2 className="text-lg font-semibold text-foreground">No open roles listed</h2>
          <p className="mt-2">
            We&apos;re focused on our first customer cohort and core product quality. When we open
            specific roles, they&apos;ll appear here.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">Interested anyway?</h2>
          <p>
            Send a short note and your portfolio or GitHub to{" "}
            <a
              href={`mailto:${BRAND_EMAIL.sales}?subject=Careers%20at%20Kornest`}
              className="text-primary underline underline-offset-2"
            >
              {BRAND_EMAIL.sales}
            </a>
            . We read every message.
          </p>
        </section>
      </div>
    </MarketingPageLayout>
  );
}
