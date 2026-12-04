import { useEffect, type ReactNode } from "react";
import Navbar from "@/components/landing-page/Navbar";
import Footer from "@/components/landing-page/Footer";
import { brandPageTitle } from "@shared/brand";
import { cn } from "@/lib/utils";

type MarketingPageLayoutProps = {
  title: string;
  eyebrow?: string;
  intro?: string;
  lastUpdated?: string;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
};

export function MarketingPageLayout({
  title,
  eyebrow,
  intro,
  lastUpdated,
  children,
  className,
  contentClassName,
}: MarketingPageLayoutProps) {
  useEffect(() => {
    document.title = brandPageTitle(title);
  }, [title]);

  return (
    <div
      className={cn(
        "min-h-screen bg-background text-foreground font-sans selection:bg-primary/20",
        className
      )}
    >
      <Navbar compact />
      <main
        className={cn(
          "mx-auto w-full max-w-3xl px-6 pt-20 pb-12 lg:px-8",
          contentClassName
        )}
      >
        {eyebrow ? (
          <p className="text-sm text-muted-foreground mb-2">{eyebrow}</p>
        ) : null}
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{title}</h1>
        {intro ? (
          <p className="mt-4 text-muted-foreground leading-relaxed">{intro}</p>
        ) : null}
        {lastUpdated ? (
          <p className="mt-2 text-xs text-muted-foreground">Last updated: {lastUpdated}</p>
        ) : null}
        <div className={cn(intro || lastUpdated ? "mt-12" : "mt-8")}>{children}</div>
      </main>
      <Footer />
    </div>
  );
}
