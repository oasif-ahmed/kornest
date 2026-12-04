import { Newspaper } from "lucide-react";
import { Link } from "react-router-dom";
import { MarketingPageLayout } from "@/components/marketing/MarketingPageLayout";

export default function Blog() {
  return (
    <MarketingPageLayout
      eyebrow="Company"
      title="Blog"
      intro="Product news, guides, and updates from the Kornest team."
    >
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/60 bg-muted/20 px-6 py-16 text-center">
        <div className="flex size-14 items-center justify-center rounded-full bg-muted/60 text-muted-foreground">
          <Newspaper className="size-7" aria-hidden />
        </div>
        <h2 className="mt-6 text-lg font-semibold text-foreground">No posts yet</h2>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground leading-relaxed">
          We&apos;re preparing our first articles. Posts will be published here once our editorial
          workflow is live in Kornest Console.
        </p>
        <p className="mt-6 text-sm text-muted-foreground">
          In the meantime, see the{" "}
          <Link to="/changelog" className="text-primary underline underline-offset-2">
            changelog
          </Link>{" "}
          for shipped updates.
        </p>
      </div>
    </MarketingPageLayout>
  );
}
