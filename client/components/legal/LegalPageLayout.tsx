import { useEffect } from "react";
import Navbar from "@/components/landing-page/Navbar";
import Footer from "@/components/landing-page/Footer";
import { brandPageTitle } from "@shared/brand";

export type LegalSection = {
  id?: string;
  title: string;
  body: React.ReactNode;
};

type LegalPageLayoutProps = {
  title: string;
  intro: string;
  lastUpdated: string;
  sections: LegalSection[];
};

export function LegalPageLayout({
  title,
  intro,
  lastUpdated,
  sections,
}: LegalPageLayoutProps) {
  useEffect(() => {
    document.title = brandPageTitle(title);
  }, [title]);

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary/20">
      <Navbar compact />
      <main className="mx-auto w-full max-w-3xl px-6 pt-20 pb-12 lg:px-8">
        <p className="text-sm text-muted-foreground mb-2">Legal</p>
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{title}</h1>
        <p className="mt-4 text-muted-foreground leading-relaxed">{intro}</p>
        <p className="mt-2 text-xs text-muted-foreground">Last updated: {lastUpdated}</p>

        <div className="mt-12 space-y-10">
          {sections.map((section) => (
            <section key={section.id ?? section.title} id={section.id}>
              <h2 className="text-xl font-semibold tracking-tight">{section.title}</h2>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_li]:ml-4 [&_li]:list-disc [&_ul]:space-y-2">
                {section.body}
              </div>
            </section>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
