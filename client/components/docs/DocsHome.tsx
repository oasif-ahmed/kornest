import { useMemo } from "react";
import {
  FileText,
  Folder,
  AlertCircle,
  BookOpen,
  Plus,
  Layout,
  History,
  Sparkles,
  CalendarDays,
  ArrowRight,
  LayoutTemplate,
} from "lucide-react";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Doc } from "@/hooks/useDocs";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import { MetricsStrip } from "@/components/dashboard/MetricsStrip";
import { MetricsMobilePills } from "@/components/dashboard/MetricsMobilePills";

interface DocsHomeProps {
  docs: Doc[];
  onCreate: (
    parentId?: string | null,
    isCollection?: boolean,
    opts?: { templateId?: string }
  ) => void;
  onCreateFromTemplate?: () => void;
  onSelectDoc: (id: string) => void;
}

export function DocsHome({ docs, onCreate, onCreateFromTemplate, onSelectDoc }: DocsHomeProps) {
  const stats = useMemo(() => {
    const totalDocs = docs.filter((d) => !d.isCollection).length;
    const collections = docs.filter((d) => d.isCollection).length;
    const needsReview = docs.filter((d) => !d.isCollection && d.status === "in-progress").length;
    const templatesUsed = new Set(docs.map((d) => d.template).filter(Boolean)).size;
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const updatedThisWeek = docs.filter(
      (d) => !d.isCollection && new Date(d.updatedAt).getTime() >= weekAgo
    ).length;

    return [
      {
        label: "Total documents",
        value: totalDocs,
        icon: FileText,
        color: "text-primary",
        bg: "bg-primary/10",
        update:
          totalDocs === 0
            ? "Create your first document"
            : `${updatedThisWeek} updated this week`,
      },
      {
        label: "Collections",
        value: collections,
        icon: Folder,
        color: "text-amber-500",
        bg: "bg-amber-500/10",
        update:
          collections === 0
            ? "Group related docs into folders"
            : `${collections} collection${collections === 1 ? "" : "s"} in workspace`,
      },
      {
        label: "Needs review",
        value: needsReview,
        icon: AlertCircle,
        color: "text-destructive",
        bg: "bg-destructive/10",
        update:
          needsReview === 0
            ? "Nothing marked in progress"
            : `${needsReview} in-progress document${needsReview === 1 ? "" : "s"}`,
      },
      {
        label: "Templates used",
        value: templatesUsed,
        icon: BookOpen,
        color: "text-emerald-500",
        bg: "bg-emerald-500/10",
        update:
          templatesUsed === 0
            ? "No templates applied yet"
            : `${templatesUsed} template type${templatesUsed === 1 ? "" : "s"} in use`,
      },
    ];
  }, [docs]);

  const recentDocs = useMemo(() => {
    return [...docs]
      .filter((d) => !d.isCollection)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 5);
  }, [docs]);

  const highlights = useMemo(() => {
    const activeDocs = docs.filter((d) => !d.isCollection).slice(0, 3);
    const placeholders = [
      {
        templateId: "prd" as const,
        title: "Product Requirements (PRD)",
        description: "Goals, requirements, metrics, and rollout notes in one document.",
        icon: Layout,
        color: "text-primary",
        bg: "bg-primary/5",
      },
      {
        templateId: "tech-spec" as const,
        title: "Technical Spec",
        description: "Architecture, APIs, risks, and linked tickets for execution.",
        icon: FileText,
        color: "text-violet-500",
        bg: "bg-violet-500/5",
      },
      {
        templateId: "meeting-notes" as const,
        title: "Meeting Notes",
        description: "Agenda, notes, actions, and follow-ups for recurring team syncs.",
        icon: History,
        color: "text-emerald-500",
        bg: "bg-emerald-500/5",
      },
    ];

    return activeDocs.length >= 3
      ? activeDocs.map((d, i) => ({
          id: d.id,
          title: d.title,
          description: d.tags?.join(", ") || "No description available",
          icon: d.icon || placeholders[i].icon,
          color: placeholders[i].color,
          bg: placeholders[i].bg,
        }))
      : placeholders;
  }, [docs]);

  const collections = useMemo(() => {
    return docs
      .filter((d) => d.isCollection)
      .map((c) => ({
        ...c,
        docCount: docs.filter((d) => !d.isCollection && d.parentId === c.id).length,
      }))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 6);
  }, [docs]);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="relative z-10 flex flex-1 flex-col gap-4 p-4 max-md:gap-5 md:gap-6 md:p-6 lg:gap-7 lg:p-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/50 via-violet-500/20 to-emerald-500/30" />

          <div className="relative flex flex-col gap-4 md:gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
            <div className="min-w-0 flex-1">
              <div className="mb-3 flex flex-wrap items-center gap-2 lg:mb-4">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm font-bold uppercase tracking-wider text-primary">
                  <Sparkles className="size-3.5" />
                  Knowledge base
                </span>
              </div>

              <h1 className="text-xl font-extrabold tracking-tight text-foreground max-md:leading-tight md:text-2xl lg:text-[2rem] lg:leading-tight">
                Your team knowledge is taking shape
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm font-medium text-muted-foreground lg:text-base">
                Now that documents already exist, the home view should help people quickly find active
                plans, open recently edited notes, and jump into the right folder without feeling lost.
              </p>
            </div>

            <div className="grid w-full shrink-0 grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:w-auto lg:flex-row">
              {onCreateFromTemplate && (
                <Button
                  variant="outline"
                  onClick={onCreateFromTemplate}
                  className="h-10 w-full gap-2 border-border/60 bg-background/80 px-4 text-sm font-semibold shadow-sm backdrop-blur-sm hover:bg-muted hover:text-primary sm:h-11 lg:min-w-[11rem] lg:px-5"
                >
                  <LayoutTemplate size={16} />
                  New from template
                </Button>
              )}
              <Button
                onClick={() => onCreate(null, false)}
                className="h-10 w-full gap-2 bg-primary px-4 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95 sm:h-11 lg:min-w-[11rem] lg:px-5"
              >
                <Plus size={16} />
                New document
                <ArrowRight className="size-3.5 opacity-70" />
              </Button>
            </div>
          </div>
        </motion.div>

        {/* Metrics strip */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="md:hidden"
        >
          <MetricsMobilePills
            title="Library pulse"
            metrics={[
              {
                label: "Documents",
                value: stats[0].value,
                icon: FileText,
                accent: "primary",
                hint: stats[0].update,
              },
              {
                label: "Collections",
                value: stats[1].value,
                icon: Folder,
                accent: "amber",
                hint: stats[1].update,
              },
              {
                label: "Needs review",
                value: stats[2].value,
                icon: AlertCircle,
                accent: "rose",
                hint: stats[2].update,
              },
              {
                label: "Templates",
                value: stats[3].value,
                icon: BookOpen,
                accent: "emerald",
                hint: stats[3].update,
              },
            ]}
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="hidden md:block"
        >
          <MetricsStrip
            title="Library pulse"
            metrics={[
              {
                label: "Documents",
                value: stats[0].value,
                icon: FileText,
                accent: "primary",
                hint: stats[0].update,
              },
              {
                label: "Collections",
                value: stats[1].value,
                icon: Folder,
                accent: "amber",
                hint: stats[1].update,
              },
              {
                label: "Needs review",
                value: stats[2].value,
                icon: AlertCircle,
                accent: "rose",
                hint: stats[2].update,
              },
              {
                label: "Templates",
                value: stats[3].value,
                icon: BookOpen,
                accent: "emerald",
                hint: stats[3].update,
              },
            ]}
          />
        </motion.div>

        <div className="flex min-h-0 flex-1 flex-col gap-6 xl:flex-row xl:gap-7">
          <div className="flex min-w-0 flex-1 flex-col gap-6">
            {/* Highlights */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 }}
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px" />

              <div className="relative">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-muted-foreground">Starting points</p>
                    <h2 className="text-xl font-extrabold tracking-tight text-foreground">
                      Pick up where your team works most
                    </h2>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 md:gap-4">
                {highlights.map((item, i) => (
                  <article
                    key={i}
                    className="group cursor-pointer overflow-hidden rounded-lg border border-border/40 bg-card/80 p-5 transition-all hover:border-primary/25 hover:shadow-[0_12px_30px_rgba(15,23,42,0.08)]"
                    onClick={() => {
                      if ("id" in item && item.id) {
                        onSelectDoc(item.id);
                      } else if ("templateId" in item && item.templateId) {
                        onCreate(null, false, { templateId: item.templateId });
                      }
                    }}
                  >
                    <div
                      className={cn(
                        "mb-4 flex size-11 items-center justify-center rounded-lg transition-transform group-hover:scale-105",
                        item.bg
                      )}
                    >
                      {typeof item.icon === "string" ? (
                        <span className="text-xl">{item.icon}</span>
                      ) : (
                        <item.icon className={cn("size-5", item.color)} />
                      )}
                    </div>
                    <h3 className="mb-2 font-extrabold text-foreground">{item.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{item.description}</p>
                  </article>
                ))}
              </div>
            </motion.div>

            {/* Collections */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="ui-panel"
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/40 via-violet-500/20 to-transparent" />

              <div className="relative flex flex-col gap-2 border-b border-border/30 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between md:px-6 md:py-5">
                <h2 className="text-lg font-extrabold tracking-tight text-foreground md:text-xl">Organized by collection</h2>
                <Button variant="link" className="h-auto p-0 text-sm font-semibold text-primary">
                  View all collections
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 md:grid-cols-2 md:gap-4 md:p-6 lg:grid-cols-3">
                {collections.length > 0 ? (
                  collections.map((collection) => (
                    <article
                      key={collection.id}
                      className="group cursor-pointer overflow-hidden rounded-lg border border-border/40 bg-card/80 p-5 transition-all hover:border-primary/25 hover:shadow-[0_12px_30px_rgba(15,23,42,0.08)]"
                      onClick={() => onSelectDoc(collection.id)}
                    >
                      <div className="flex items-center gap-4">
                        <div className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 transition-colors group-hover:bg-amber-500/20">
                          <Folder className="size-6 text-amber-500" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="truncate font-extrabold text-foreground">{collection.title}</h4>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                            <span>{collection.docCount} documents</span>
                            <span className="text-border">•</span>
                            <span>
                              {formatDistanceToNow(new Date(collection.updatedAt), {
                                addSuffix: true,
                              })}
                            </span>
                          </div>
                        </div>
                      </div>
                    </article>
                  ))
                ) : (
                  <div className="col-span-full rounded-lg border border-dashed border-border/50 bg-muted/20 py-10 text-center">
                    <Folder className="mx-auto mb-3 size-8 text-muted-foreground/30" />
                    <p className="text-sm text-muted-foreground">No collections created yet</p>
                    <Button
                      variant="link"
                      className="mt-1 h-auto p-0 text-sm text-primary"
                      onClick={() => onCreate(null, true)}
                    >
                      Create your first collection
                    </Button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>

          {/* Recently edited */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 }}
            className="flex w-full flex-col gap-4 xl:w-[340px] xl:shrink-0"
          >
            <div className="flex items-center justify-between px-1">
              <h2 className="text-base font-extrabold text-foreground md:text-lg">Recently edited</h2>
              <Button variant="link" className="h-auto p-0 text-sm font-semibold text-primary">
                Open recent
              </Button>
            </div>

            <div className="ui-panel">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/40 via-violet-500/20 to-transparent" />
              <ScrollArea className="h-full max-h-[420px] xl:max-h-[calc(100vh-240px)]">
                <div className="divide-y divide-border/30">
                  {recentDocs.length > 0 ? (
                    recentDocs.map((doc) => (
                      <div
                        key={doc.id}
                        className="group cursor-pointer p-4 transition-colors hover:bg-muted/30"
                        onClick={() => onSelectDoc(doc.id)}
                      >
                        <div className="flex items-start gap-4">
                          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border/40 bg-muted/40 transition-colors group-hover:border-primary/20 group-hover:bg-primary/10">
                            <span className="text-lg">{doc.icon || "📄"}</span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4 className="truncate text-sm font-bold leading-tight text-foreground">
                              {doc.title}
                            </h4>
                            <p className="mt-0.5 text-sm text-muted-foreground">
                              {formatDistanceToNow(new Date(doc.updatedAt), {
                                addSuffix: true,
                              })}
                            </p>
                            <p className="mt-1.5 truncate text-sm text-muted-foreground">
                              Edited by {doc.lastEditedBy?.name || "System"} • in{" "}
                              {doc.parentId ? "Collection" : "General"}
                            </p>
                            {doc.status === "in-progress" && (
                              <div className="mt-2 flex items-center gap-1.5">
                                <div className="size-1.5 animate-pulse rounded-full bg-primary" />
                                <span className="text-sm font-semibold tracking-wide text-primary">
                                  ACTIVE NOW
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-8 text-center text-sm text-muted-foreground">
                      No documents edited recently
                    </div>
                  )}
                </div>
              </ScrollArea>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
