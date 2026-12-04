import { useState } from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { SupportArticle, SupportCategoryId } from "@shared/support";
import {
  FAQ_FILTER_CATEGORIES,
  SUPPORT_ARTICLES,
  categoryLabel,
  filterArticles,
} from "./supportData";
import { SupportSidebarCards } from "./SupportSidebarCards";

interface SupportFaqSectionProps {
  search: string;
  categoryId: SupportCategoryId | "all";
  onCategoryChange: (value: SupportCategoryId | "all") => void;
  openArticleId: string | undefined;
  onOpenArticleChange: (id: string | undefined) => void;
  onCreateTicket: () => void;
  articles?: SupportArticle[];
}

export function SupportFaqSection({
  search,
  categoryId,
  onCategoryChange,
  openArticleId,
  onOpenArticleChange,
  onCreateTicket,
  articles = SUPPORT_ARTICLES,
}: SupportFaqSectionProps) {
  const filtered = filterArticles(articles, search, categoryId);
  const [helpfulVotes, setHelpfulVotes] = useState<Record<string, "yes" | "no">>({});

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {FAQ_FILTER_CATEGORIES.map((cat) => {
          const active = categoryId === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onCategoryChange(cat.id)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-bold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "border-primary/35 bg-primary/10 text-primary shadow-sm shadow-primary/5"
                  : "border-border/60 bg-card text-muted-foreground hover:border-primary/20 hover:bg-primary/5 hover:text-primary"
              )}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="ui-panel border-primary/15 bg-card/90 lg:col-span-2">
          <div className="border-b border-primary/10 bg-primary/[0.03] px-5 py-4">
            <h2 className="text-sm font-extrabold text-foreground">Frequently asked questions</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {filtered.length} article{filtered.length === 1 ? "" : "s"}
              {categoryId !== "all" ? ` in ${categoryLabel(categoryId)}` : ""}
            </p>
          </div>

          {filtered.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-bold text-foreground">No articles match</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Try another category, or create a ticket.
              </p>
            </div>
          ) : (
            <Accordion
              type="single"
              collapsible
              value={openArticleId ?? ""}
              onValueChange={(value) => onOpenArticleChange(value || undefined)}
              className="px-2 pb-2"
            >
              {filtered.map((article) => (
                <AccordionItem
                  key={article.id}
                  value={article.id}
                  className="border-border/40 px-3 data-[state=open]:border-primary/15 data-[state=open]:bg-primary/[0.02]"
                >
                  <AccordionTrigger className="gap-3 py-4 text-left text-sm font-bold hover:no-underline hover:text-primary [&[data-state=open]]:text-primary">
                    <span className="flex min-w-0 flex-1 flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:gap-2.5">
                      <span className="min-w-0">{article.title}</span>
                      <Badge
                        variant="outline"
                        className="shrink-0 border-primary/20 bg-primary/5 font-semibold text-primary"
                      >
                        {categoryLabel(article.categoryId)}
                      </Badge>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="pb-4">
                    <p className="text-sm leading-relaxed text-muted-foreground">{article.summary}</p>
                    {/* <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/30 pt-3">
                      <span className="text-xs font-semibold text-muted-foreground">
                        Was this helpful?
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setHelpfulVotes((prev) => ({ ...prev, [article.id]: "yes" }))
                        }
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition-all duration-200",
                          helpfulVotes[article.id] === "yes"
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : "border-border/50 text-muted-foreground hover:bg-muted/50"
                        )}
                      >
                        <ThumbsUp className="size-3" />
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setHelpfulVotes((prev) => ({ ...prev, [article.id]: "no" }))
                        }
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition-all duration-200",
                          helpfulVotes[article.id] === "no"
                            ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                            : "border-border/50 text-muted-foreground hover:bg-muted/50"
                        )}
                      >
                        <ThumbsDown className="size-3" />
                        No
                      </button>
                      {helpfulVotes[article.id] && (
                        <span className="text-xs text-muted-foreground">Thanks for the feedback</span>
                      )}
                    </div> */}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          )}
        </div>

        <SupportSidebarCards onCreateTicket={onCreateTicket} />
      </div>
    </section>
  );
}
