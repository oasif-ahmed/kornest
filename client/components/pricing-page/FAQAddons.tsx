import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Building2, CreditCard, LayoutGrid, Sparkles, Users } from "lucide-react";

const faqs = [
  {
    question: "How does the 30-day trial work?",
    answer:
      "New workspaces start on a 30-day Business trial automatically when you sign up — no credit card required. You get Business limits during the trial: up to 200 members, 50 GB storage, chat, docs, video meetings, leave management, and meeting recording.",
  },
  {
    question: "How are video minutes calculated?",
    answer:
      "Video minutes are pooled for your whole organization. Usage is based on meeting length multiplied by the number of participants connected during each call. Your monthly allowance resets on the 1st of each month (UTC) on free and trial workspaces, or on your Stripe billing date once you subscribe to Team or Business.",
  },
  {
    question: "How does per-seat billing work?",
    answer:
      "Team and Business are billed per active member in your workspace. Each plan has a seat cap (50 on Team, 200 on Business). Starter is free for up to 5 members. Only workspace owners and admins can start checkout or manage billing.",
  },
  {
    question: "How do I upgrade or change plans?",
    answer:
      "Go to Settings → Billing to upgrade to Team or Business (monthly or annual). You can also open the Stripe customer portal from there to update payment details or cancel. For Enterprise with 500+ members and custom limits, contact sales.",
  },
];

const upgradePaths = [
  {
    icon: Users,
    label: "Team or Business",
    detail: "Upgrade per seat from Settings → Billing. Choose monthly or annual billing.",
  },
  {
    icon: Building2,
    label: "Enterprise",
    detail: "500+ members, 100 GB storage, and higher video limits — talk to sales for custom pricing.",
  },
  {
    icon: LayoutGrid,
    label: "Plan limits",
    detail: "Seats, storage, video meetings, and modules are set by your plan. See the comparison table above.",
  },
];

const FAQAddons = () => {
  return (
    <section className="relative overflow-hidden bg-muted/20 py-12 md:py-16">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#8080800a_1px,transparent_1px),linear-gradient(to_bottom,#8080800a_1px,transparent_1px)] bg-[size:14px_24px] [mask-image:radial-gradient(ellipse_80%_60%_at_50%_50%,#000_40%,transparent_100%)]" />
      <div className="pointer-events-none absolute left-1/2 top-0 size-[700px] -translate-x-1/2 rounded-lg bg-primary/6 blur-[140px]" />

      <div className="relative z-10 mx-auto w-full max-w-9xl px-6 lg:px-8">
        <div className="mb-10 text-center md:mb-12">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-4 py-1.5 text-sm font-semibold tracking-wide text-primary shadow-sm backdrop-blur-md">
            <Sparkles className="size-3.5" />
            Billing FAQ
          </div>

          <h2 className="mb-4 text-3xl font-extrabold leading-tight tracking-tight text-foreground md:text-4xl">
            Got questions?
            <br />
            <span className="bg-gradient-to-r from-primary via-blue-500 to-primary bg-clip-text text-transparent">
              We&apos;ve got answers.
            </span>
          </h2>

          <p className="mx-auto max-w-2xl text-base leading-relaxed text-muted-foreground">
            How trials, limits, and upgrades work on Kornest — based on what the product actually does today.
          </p>
        </div>

        <div className="grid items-start gap-8 lg:grid-cols-2 lg:gap-12">
          <div className="relative flex h-full flex-col overflow-hidden rounded-lg border border-border/40 bg-card/90 p-6 shadow-xs backdrop-blur-sm md:p-7">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,hsl(var(--primary)/0.08),transparent_55%)]" />

            <div className="relative z-10 flex h-full flex-col">
              <div className="mb-5 flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold tracking-tight text-foreground">Upgrade options</h3>
                <span className="shrink-0 rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-sm font-extrabold uppercase tracking-wider text-primary">
                  Today
                </span>
              </div>

              <div className="space-y-3">
                {upgradePaths.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center gap-3 rounded-lg border border-border/40 bg-muted/30 p-3 transition-all duration-300 hover:border-primary/25 hover:bg-muted/50"
                  >
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10">
                      <item.icon className="size-4 text-primary" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-foreground">{item.label}</div>
                      <div className="text-sm text-muted-foreground">{item.detail}</div>
                    </div>
                  </div>
                ))}
              </div>

              <p className="mt-4 flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
                <CreditCard className="mt-0.5 size-4 shrink-0 text-primary" />
                Paid plans use Stripe checkout. Self-serve add-ons for extra storage or video minutes are not available yet — upgrade your plan or contact sales for higher limits.
              </p>
            </div>
          </div>

          <div className="flex h-full flex-col space-y-3">
            <Accordion type="single" collapsible defaultValue="item-0" className="space-y-3">
              {faqs.map((faq, i) => (
                <AccordionItem
                  key={faq.question}
                  value={`item-${i}`}
                  className="overflow-hidden rounded-lg border border-border/40 bg-card/70 shadow-[0_1px_3px_rgba(15,23,42,0.03)] backdrop-blur-sm transition-all duration-300 data-[state=open]:border-primary/30 data-[state=open]:bg-card data-[state=open]:shadow-[0_8px_30px_rgba(2,86,255,0.08)] data-[state=open]:[&_.faq-num]:bg-primary data-[state=open]:[&_.faq-num]:text-primary-foreground"
                >
                  <AccordionTrigger className="px-5 py-5 hover:no-underline md:px-6 [&>svg]:size-4 [&>svg]:text-muted-foreground [&[data-state=open]>svg]:text-primary">
                    <div className="flex items-center gap-4 pr-2 text-left">
                      <span className="faq-num flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-sm font-extrabold text-primary transition-colors duration-300">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="text-sm font-bold leading-snug text-foreground">{faq.question}</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="px-5 pb-5 pt-0 md:px-6">
                    <div className="ml-12 border-l-2 border-primary/30 pl-1">
                      <p className="pl-4 text-sm leading-relaxed text-muted-foreground">{faq.answer}</p>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>

            <div className="flex flex-wrap items-center gap-3 pt-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-border/30 bg-card/60 px-3 py-1.5 text-sm font-semibold text-muted-foreground backdrop-blur-sm">
                <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
                No credit card to start
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-border/30 bg-card/60 px-3 py-1.5 text-sm font-semibold text-muted-foreground backdrop-blur-sm">
                <span className="size-1.5 rounded-full bg-primary" />
                Cancel anytime on paid plans
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default FAQAddons;
