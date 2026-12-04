import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { SupportArticle, SupportCategoryId } from "@shared/support";
import { POPULAR_TOPICS, SUPPORT_ARTICLES, searchArticlesTypeahead } from "./supportData";

interface SupportHeroProps {
  search: string;
  onSearchChange: (value: string) => void;
  onSelectArticle: (article: SupportArticle) => void;
  onPopularTopic: (topic: { categoryId: SupportCategoryId; query: string }) => void;
  articles?: SupportArticle[];
}

export function SupportHero({
  search,
  onSearchChange,
  onSelectArticle,
  onPopularTopic,
  articles = SUPPORT_ARTICLES,
}: SupportHeroProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const suggestions = useMemo(
    () => searchArticlesTypeahead(articles, search),
    [articles, search]
  );

  const showDropdown = open && search.trim().length > 0;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        target?.isContentEditable
      ) {
        return;
      }
      if (event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    setActiveIndex(0);
  }, [search]);

  return (
    <section className="relative overflow-hidden">
      {/* <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/50 via-primary/20 to-transparent" />
      <div className="pointer-events-none absolute -right-20 -top-24 size-56 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute -left-16 bottom-0 size-40 rounded-full bg-primary/5 blur-3xl" /> */}

      <div className="relative flex flex-col gap-5">
        <div className="max-w-2xl">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-primary/80">
            Support Center
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground md:text-3xl">
            How can we <span className="text-primary">help you today?</span>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground md:text-[15px]">
            Search docs and FAQs first — escalate to a ticket when you still need us.
          </p>
        </div>

        <div className="relative w-full max-w-2xl">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-primary/60" />
          <Input
            ref={inputRef}
            value={search}
            onChange={(e) => {
              onSearchChange(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => {
              // Delay so suggestion clicks register
              window.setTimeout(() => setOpen(false), 150);
            }}
            onKeyDown={(e) => {
              if (!showDropdown || suggestions.length === 0) return;
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((i) => (i + 1) % suggestions.length);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((i) => (i - 1 + suggestions.length) % suggestions.length);
              } else if (e.key === "Enter") {
                e.preventDefault();
                const article = suggestions[activeIndex];
                if (article) {
                  onSelectArticle(article);
                  setOpen(false);
                }
              } else if (e.key === "Escape") {
                setOpen(false);
                inputRef.current?.blur();
              }
            }}
            placeholder="Search documentation, tickets, or FAQs…"
            className="h-12 rounded-xl border-primary/20 bg-background pl-10 pr-16 text-sm shadow-sm transition-all duration-200 placeholder:text-muted-foreground focus-visible:border-primary/40 focus-visible:ring-primary/25"
            aria-label="Search help"
            aria-autocomplete="list"
            aria-expanded={showDropdown}
            role="combobox"
          />
          <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 items-center rounded-md border border-primary/20 bg-primary/5 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary/70 sm:inline-flex">
            /
          </kbd>

          {showDropdown && (
            <div
              className="absolute left-0 right-0 top-[calc(100%+6px)] z-20 overflow-hidden rounded-xl border border-primary/15 bg-popover shadow-lg shadow-primary/5 animate-in fade-in-0 zoom-in-95 duration-150"
              role="listbox"
            >
              {suggestions.length === 0 ? (
                <p className="px-4 py-3 text-sm text-muted-foreground">
                  No matches — try a popular topic below or create a ticket.
                </p>
              ) : (
                <ul className="max-h-64 overflow-y-auto py-1">
                  {suggestions.map((article, index) => (
                    <li key={article.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={index === activeIndex}
                        className={cn(
                          "flex w-full flex-col gap-0.5 px-4 py-2.5 text-left transition-colors duration-150",
                          index === activeIndex
                            ? "border-l-2 border-primary bg-primary/10 text-foreground"
                            : "border-l-2 border-transparent hover:bg-primary/5"
                        )}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          onSelectArticle(article);
                          setOpen(false);
                        }}
                        onMouseEnter={() => setActiveIndex(index)}
                      >
                        <span className="text-sm font-semibold">{article.title}</span>
                        <span className="line-clamp-1 text-xs text-muted-foreground">
                          {article.summary}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">Popular:</span>
          {POPULAR_TOPICS.map((topic) => (
            <button
              key={topic.label}
              type="button"
              onClick={() => onPopularTopic(topic)}
              className="rounded-full border border-primary/15 bg-primary/5 px-3 py-1 text-xs font-bold text-primary/90 transition-all duration-200 hover:border-primary/30 hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
            >
              {topic.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
