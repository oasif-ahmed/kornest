import { useMemo, useState, type ReactNode } from "react";
import { formatDistanceToNow } from "date-fns";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  LifeBuoy,
  Plus,
  RefreshCw,
  Search,
  Ticket,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { StatCard } from "@/components/overview/StatCard";
import { PlatformSupportTicketDrawer } from "@/components/support/PlatformSupportTicketDrawer";
import { PlatformSupportFaqDialog } from "@/components/support/PlatformSupportFaqDialog";
import {
  usePlatformSupportStats,
  usePlatformSupportTickets,
  usePlatformSupportArticles,
  useCreatePlatformSupportArticle,
  useUpdatePlatformSupportArticle,
  useDeletePlatformSupportArticle,
  useDeletePlatformSupportTicket,
} from "@/hooks/usePlatformSupport";
import {
  categoryLabel,
  statusBadgeClass,
  priorityBadgeClass,
  TICKET_PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
} from "@/lib/supportLabels";
import { Card } from "@ui/card";
import { Button } from "@ui/button";
import { Badge } from "@ui/badge";
import { Input } from "@ui/input";
import { Skeleton } from "@ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ui/table";
import type { PlatformSupportArticle } from "@shared/support";
import { cn } from "@/lib/utils";

type SupportTab = "overview" | "tickets" | "faqs";

const PAGE_SIZE = 20;
const RECENT_TICKETS_LIMIT = 5;

const TAB_OPTIONS: { id: SupportTab; label: string; icon: typeof LifeBuoy }[] = [
  { id: "overview", label: "Overview", icon: LifeBuoy },
  { id: "tickets", label: "Tickets", icon: Ticket },
  { id: "faqs", label: "FAQ articles", icon: BookOpen },
];

const STATUS_FILTER_OPTIONS = [
  { id: "all", label: "All" },
  { id: "open", label: "Open" },
  { id: "in_progress", label: "In progress" },
  { id: "waiting", label: "Waiting" },
  { id: "resolved", label: "Resolved" },
  { id: "closed", label: "Closed" },
] as const;

const PRIORITY_FILTER_OPTIONS = [
  { id: "all", label: "All" },
  { id: "low", label: "Low" },
  { id: "normal", label: "Normal" },
  { id: "high", label: "High" },
  { id: "urgent", label: "Urgent" },
] as const;

function SubNavIconShell({ active, children }: { active?: boolean; children: ReactNode }) {
  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-lg transition-all duration-200 ring-1 ring-sidebar-border/50",
        active
          ? "bg-sidebar-primary/15 text-foreground ring-sidebar-primary/25 shadow-sm"
          : "bg-sidebar-accent/55 text-sidebar-foreground/70 group-hover/nav:bg-sidebar-accent group-hover/nav:text-sidebar-accent-foreground"
      )}
    >
      {children}
    </span>
  );
}

function FilterTabList({
  label,
  options,
  value,
  onChange,
  ariaLabel,
}: {
  label: string;
  options: readonly { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
  ariaLabel: string;
}) {
  return (
    <div className="space-y-2">
      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-primary/70">
        {label}
      </p>
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-lg border border-primary/15 bg-primary/5 p-1 shadow-sm shadow-primary/5"
      >
        {options.map((option) => {
          const isActive = value === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(option.id)}
              className={cn(
                "inline-flex items-center rounded-md px-3 py-2 text-sm font-semibold transition-all",
                isActive
                  ? "bg-background text-primary shadow-sm ring-1 ring-primary/25"
                  : "text-muted-foreground hover:bg-primary/10 hover:text-primary"
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function Support() {
  const [tab, setTab] = useState<SupportTab>("overview");
  const [ticketPage, setTicketPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [faqDialogOpen, setFaqDialogOpen] = useState(false);
  const [editingArticle, setEditingArticle] = useState<PlatformSupportArticle | null>(null);

  const ticketFilters = useMemo(
    () => ({
      page: ticketPage,
      limit: PAGE_SIZE,
      status: statusFilter === "all" ? "" : statusFilter,
      priority: priorityFilter === "all" ? "" : priorityFilter,
      search,
    }),
    [ticketPage, statusFilter, priorityFilter, search]
  );

  const {
    data: stats,
    isLoading: statsLoading,
    refetch: refetchStats,
    isFetching: statsFetching,
  } = usePlatformSupportStats();

  const {
    data: ticketsData,
    isLoading: ticketsLoading,
    refetch: refetchTickets,
    isFetching: ticketsFetching,
  } = usePlatformSupportTickets(ticketFilters);

  const {
    data: recentTicketsData,
    isLoading: recentTicketsLoading,
    refetch: refetchRecentTickets,
    isFetching: recentTicketsFetching,
  } = usePlatformSupportTickets({ page: 1, limit: RECENT_TICKETS_LIMIT });

  const {
    data: faqsData,
    isLoading: faqsLoading,
    refetch: refetchFaqs,
    isFetching: faqsFetching,
  } = usePlatformSupportArticles();

  const createArticle = useCreatePlatformSupportArticle();
  const updateArticle = useUpdatePlatformSupportArticle();
  const deleteArticle = useDeletePlatformSupportArticle();
  const deleteTicket = useDeletePlatformSupportTicket();

  const totalTicketPages = ticketsData
    ? Math.max(1, Math.ceil(ticketsData.total / PAGE_SIZE))
    : 1;

  const applySearch = () => {
    setTicketPage(1);
    setSearch(searchInput.trim());
  };

  const openTicket = (id: string) => {
    setSelectedTicketId(id);
    setDrawerOpen(true);
  };

  const handleFaqSubmit = async (input: Parameters<typeof createArticle.mutateAsync>[0]) => {
    try {
      if (editingArticle) {
        await updateArticle.mutateAsync({ articleId: editingArticle.id, ...input });
        toast.success("FAQ article updated");
      } else {
        await createArticle.mutateAsync(input);
        toast.success("FAQ article created");
      }
      setFaqDialogOpen(false);
      setEditingArticle(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save article");
    }
  };

  const handleDeleteTicket = async (ticket: { id: string; number: number; subject: string }) => {
    if (
      !window.confirm(
        `Delete ticket #${ticket.number} "${ticket.subject}"? This cannot be undone.`
      )
    ) {
      return;
    }
    try {
      await deleteTicket.mutateAsync(ticket.id);
      if (selectedTicketId === ticket.id) {
        setDrawerOpen(false);
        setSelectedTicketId(null);
      }
      toast.success("Ticket deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete ticket");
    }
  };

  const handleDeleteFaq = async (article: PlatformSupportArticle) => {
    if (!window.confirm(`Delete "${article.title}"? This cannot be undone.`)) return;
    try {
      await deleteArticle.mutateAsync(article.id);
      toast.success("FAQ article deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete article");
    }
  };

  const isRefreshing =
    tab === "overview"
      ? statsFetching || recentTicketsFetching
      : tab === "tickets"
        ? ticketsFetching
        : faqsFetching;

  const handleRefresh = () => {
    refetchStats();
    refetchTickets();
    refetchRecentTickets();
    refetchFaqs();
  };

  return (
    <>
      <AdminHeader title="Support" />
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="shrink-0 space-y-6 border-b border-primary/10 bg-primary/[0.02] px-8 py-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
                <LifeBuoy className="size-5 text-primary" />
                Support management
              </h2>
              <p className="text-sm text-muted-foreground mt-1">
                Monitor tickets across organizations and manage customer FAQ content.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isRefreshing}>
              <RefreshCw size={16} className={isRefreshing ? "animate-spin mr-2" : "mr-2"} />
              Refresh
            </Button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1">
          <aside className="flex w-[220px] shrink-0 flex-col border-r border-sidebar-border/60 bg-sidebar/40 text-sidebar-foreground">
            <div className="px-3 py-5">
              <p className="px-2 text-[10px] font-bold uppercase tracking-[0.14em] text-primary/60">
                Sections
              </p>
            </div>
            <nav className="flex flex-col gap-1 px-3 pb-6" aria-label="Support sections">
              {TAB_OPTIONS.map((option) => {
                const isActive = tab === option.id;
                const Icon = option.icon;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setTab(option.id)}
                    className={cn(
                      "group/nav relative flex w-full items-center gap-2.5 overflow-hidden rounded-lg px-2 py-2 text-left text-[13px] leading-6 transition-all duration-200 ease-out",
                      "outline-none ring-sidebar-ring focus-visible:ring-2",
                      isActive
                        ? "bg-gradient-to-r from-sidebar-primary/14 via-sidebar-accent/50 to-sidebar-accent/20 font-medium text-foreground shadow-sm ring-1 ring-sidebar-primary/20"
                        : "text-sidebar-foreground/70 hover:bg-sidebar-accent/45 hover:text-sidebar-accent-foreground"
                    )}
                  >
                    {isActive ? (
                      <span
                        className="absolute bottom-2 left-0 top-2 w-0.5 rounded-full bg-sidebar-primary-foreground/90"
                        aria-hidden
                      />
                    ) : null}
                    <SubNavIconShell active={isActive}>
                      <Icon className="size-4" />
                    </SubNavIconShell>
                    <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          <div className="min-w-0 flex-1 overflow-y-auto p-8 space-y-6">
        {tab === "overview" ? (
          statsLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-28" />
              ))}
            </div>
          ) : stats ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  label="Total tickets"
                  value={stats.total}
                  icon={<Ticket size={20} />}
                />
                <StatCard
                  label="Open / active"
                  value={stats.open}
                  icon={<LifeBuoy size={20} />}
                  className={stats.open > 0 ? "border-primary/20" : undefined}
                />
                <StatCard
                  label="Urgent & high (open)"
                  value={stats.urgentOpen}
                  icon={<Ticket size={20} />}
                  className={stats.urgentOpen > 0 ? "border-warning/30" : undefined}
                />
                <StatCard
                  label="Published FAQs"
                  value={stats.publishedArticleCount}
                  icon={<BookOpen size={20} />}
                />
              </div>

              <Card className="border-primary/15 bg-card p-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary/70 mb-4">
                  Tickets by status
                </p>
                <div className="flex flex-wrap gap-2">
                  {(["open", "in_progress", "waiting", "resolved", "closed"] as const).map(
                    (status) => (
                      <Badge
                        key={status}
                        variant="outline"
                        className={cn("px-3 py-1.5 font-semibold", statusBadgeClass(status))}
                      >
                        {TICKET_STATUS_LABELS[status]}: {stats.byStatus[status] ?? 0}
                      </Badge>
                    )
                  )}
                </div>
              </Card>

              <Card className="border-primary/15 bg-card overflow-hidden">
                <div className="flex flex-col gap-3 border-b border-primary/10 bg-primary/[0.03] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary/70">
                      Recent tickets
                    </p>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      Last {RECENT_TICKETS_LIMIT} updated across all organizations
                    </p>
                  </div>
                  <Button variant="outline" size="sm" className="border-primary/20 hover:bg-primary/5" onClick={() => setTab("tickets")}>
                    View all
                  </Button>
                </div>
                {recentTicketsLoading ? (
                  <div className="p-8">
                    <Skeleton className="h-40 w-full" />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow className="border-primary/10 bg-primary/[0.03] hover:bg-primary/[0.03]">
                        <TableHead>Ticket</TableHead>
                        <TableHead>Organization</TableHead>
                        <TableHead>Requester</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Updated</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(recentTicketsData?.tickets ?? []).length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                            No support tickets yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        recentTicketsData?.tickets.map((ticket) => (
                          <TableRow
                            key={ticket.id}
                            className="cursor-pointer transition-colors hover:bg-primary/5"
                            onClick={() => openTicket(ticket.id)}
                          >
                            <TableCell>
                              <div>
                                <p className="font-mono text-xs font-semibold text-primary/80">
                                  #{ticket.number}
                                </p>
                                <p className="font-medium line-clamp-1">{ticket.subject}</p>
                                <p className="text-xs text-muted-foreground">
                                  {categoryLabel(ticket.categoryId)}
                                </p>
                              </div>
                            </TableCell>
                            <TableCell className="max-w-[160px]">
                              <p className="truncate font-medium">{ticket.organizationName}</p>
                            </TableCell>
                            <TableCell className="max-w-[180px]">
                              <p className="truncate">{ticket.userName}</p>
                              <p className="truncate text-xs text-muted-foreground">
                                {ticket.userEmail}
                              </p>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className={cn("font-semibold", statusBadgeClass(ticket.status))}
                              >
                                {TICKET_STATUS_LABELS[ticket.status]}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right text-sm text-muted-foreground whitespace-nowrap">
                              {formatDistanceToNow(new Date(ticket.updatedAt), { addSuffix: true })}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                )}
              </Card>
            </div>
          ) : null
        ) : null}

        {tab === "tickets" ? (
          <div className="space-y-4">
            <Card className="border-primary/15 bg-card space-y-4 p-4">
              <div className="flex w-full flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="w-full max-w-md shrink-0 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-primary/70">
                    Search
                  </p>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Subject or ticket #…"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && applySearch()}
                      className="border-primary/20 bg-primary/5 focus-visible:border-primary/40 focus-visible:ring-primary/25"
                    />
                    <Button
                      variant="secondary"
                      size="icon"
                      className="border-primary/15 bg-primary/10 text-primary hover:bg-primary/15"
                      onClick={applySearch}
                    >
                      <Search className="size-4" />
                    </Button>
                  </div>
                </div>

                <div className="w-full shrink-0 lg:w-auto">
                  <FilterTabList
                    label="Status"
                    ariaLabel="Filter by status"
                    options={STATUS_FILTER_OPTIONS}
                    value={statusFilter}
                    onChange={(v) => {
                      setStatusFilter(v);
                      setTicketPage(1);
                    }}
                  />
                </div>
              </div>

              <FilterTabList
                label="Priority"
                ariaLabel="Filter by priority"
                options={PRIORITY_FILTER_OPTIONS}
                value={priorityFilter}
                onChange={(v) => {
                  setPriorityFilter(v);
                  setTicketPage(1);
                }}
              />
            </Card>

            <Card className="border-primary/15 bg-card overflow-hidden">
              {ticketsLoading ? (
                <div className="p-8">
                  <Skeleton className="h-48 w-full" />
                </div>
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow className="border-primary/10 bg-primary/[0.03] hover:bg-primary/[0.03]">
                        <TableHead>Ticket</TableHead>
                        <TableHead>Organization</TableHead>
                        <TableHead>Requester</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Priority</TableHead>
                        <TableHead className="text-right">Updated</TableHead>
                        <TableHead className="text-right w-[72px]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(ticketsData?.tickets ?? []).length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                            No support tickets yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        ticketsData?.tickets.map((ticket) => (
                          <TableRow
                            key={ticket.id}
                            className="cursor-pointer transition-colors hover:bg-primary/5"
                            onClick={() => openTicket(ticket.id)}
                          >
                            <TableCell>
                              <div>
                                <p className="font-mono text-xs font-semibold text-primary/80">
                                  #{ticket.number}
                                </p>
                                <p className="font-medium line-clamp-1">{ticket.subject}</p>
                                <p className="text-xs text-muted-foreground">
                                  {categoryLabel(ticket.categoryId)}
                                </p>
                              </div>
                            </TableCell>
                            <TableCell className="max-w-[160px]">
                              <p className="truncate font-medium">{ticket.organizationName}</p>
                            </TableCell>
                            <TableCell className="max-w-[180px]">
                              <p className="truncate">{ticket.userName}</p>
                              <p className="truncate text-xs text-muted-foreground">
                                {ticket.userEmail}
                              </p>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className={cn("font-semibold", statusBadgeClass(ticket.status))}
                              >
                                {TICKET_STATUS_LABELS[ticket.status]}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className={cn("font-semibold", priorityBadgeClass(ticket.priority))}
                              >
                                {TICKET_PRIORITY_LABELS[ticket.priority]}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right text-sm text-muted-foreground whitespace-nowrap">
                              {formatDistanceToNow(new Date(ticket.updatedAt), { addSuffix: true })}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                disabled={deleteTicket.isPending}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleDeleteTicket(ticket);
                                }}
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>

                  {ticketsData && ticketsData.total > PAGE_SIZE ? (
                    <div className="flex items-center justify-between border-t border-primary/10 px-4 py-3">
                      <p className="text-sm text-muted-foreground">
                        {ticketsData.total} ticket{ticketsData.total === 1 ? "" : "s"}
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={ticketPage <= 1}
                          onClick={() => setTicketPage((p) => p - 1)}
                        >
                          <ChevronLeft className="size-4" />
                        </Button>
                        <span className="text-sm tabular-nums">
                          {ticketPage} / {totalTicketPages}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={ticketPage >= totalTicketPages}
                          onClick={() => setTicketPage((p) => p + 1)}
                        >
                          <ChevronRight className="size-4" />
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </Card>
          </div>
        ) : null}

        {tab === "faqs" ? (
          <div className="space-y-4">
            <div className="flex justify-end">
              <Button
                className="shadow-md shadow-primary/15"
                onClick={() => {
                  setEditingArticle(null);
                  setFaqDialogOpen(true);
                }}
              >
                <Plus className="mr-2 size-4" />
                New article
              </Button>
            </div>

            <Card className="border-primary/15 bg-card overflow-hidden">
              {faqsLoading ? (
                <div className="p-8">
                  <Skeleton className="h-48 w-full" />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="border-primary/10 bg-primary/[0.03] hover:bg-primary/[0.03]">
                      <TableHead>Title</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Sort</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(faqsData?.articles ?? []).length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                          No FAQ articles yet. Create one or customers will see static fallback
                          content until articles exist in the database.
                        </TableCell>
                      </TableRow>
                    ) : (
                      faqsData?.articles.map((article) => (
                        <TableRow key={article.id} className="hover:bg-primary/5">
                          <TableCell>
                            <p className="font-medium line-clamp-1">{article.title}</p>
                            <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                              {article.summary}
                            </p>
                          </TableCell>
                          <TableCell>{categoryLabel(article.categoryId)}</TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={
                                article.isPublished
                                  ? "border-success/30 bg-success/10 text-success"
                                  : "border-warning/30 bg-warning/10 text-warning"
                              }
                            >
                              {article.isPublished ? "Published" : "Draft"}
                            </Badge>
                          </TableCell>
                          <TableCell className="tabular-nums">{article.sortOrder}</TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                className="border-primary/20 hover:bg-primary/5"
                                onClick={() => {
                                  setEditingArticle(article);
                                  setFaqDialogOpen(true);
                                }}
                              >
                                Edit
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                onClick={() => handleDeleteFaq(article)}
                                disabled={deleteArticle.isPending}
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              )}
            </Card>
          </div>
        ) : null}
          </div>
        </div>
      </main>

      <PlatformSupportTicketDrawer
        ticketId={selectedTicketId}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
      />

      <PlatformSupportFaqDialog
        open={faqDialogOpen}
        onOpenChange={(open) => {
          setFaqDialogOpen(open);
          if (!open) setEditingArticle(null);
        }}
        article={editingArticle}
        onSubmit={handleFaqSubmit}
        isSubmitting={createArticle.isPending || updateArticle.isPending}
      />
    </>
  );
}
