import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { History, RefreshCw, Search } from "lucide-react";
import { Card } from "@ui/card";
import { Button } from "@ui/button";
import { Badge } from "@ui/badge";
import { Input } from "@ui/input";
import { Skeleton } from "@ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ui/table";
import { AdminHeader } from "@/components/layout/AdminHeader";
import {
  usePlatformActivityLogs,
  type ActivityFeedType,
} from "@/hooks/usePlatformActivityLogs";
import { usePlatformOrgs } from "@/hooks/usePlatformOrgs";
import {
  PLATFORM_ACTIVITY_ACTIONS,
  USER_ACTIVITY_ACTIONS,
  activityActionClass,
  formatActivityDetailReadable,
} from "@/lib/activityFormat";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 50;

export default function ActivityLog() {
  const [feedType, setFeedType] = useState<ActivityFeedType>("user");
  const [organizationId, setOrganizationId] = useState("all");
  const [action, setAction] = useState("all");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);

  const filters = useMemo(
    () => ({
      type: feedType,
      organizationId: organizationId === "all" ? "" : organizationId,
      action,
      search,
      page,
      limit: PAGE_SIZE,
    }),
    [feedType, organizationId, action, search, page]
  );

  const { data, isLoading, isFetching, refetch, isError } =
    usePlatformActivityLogs(filters);

  const { data: orgsData } = usePlatformOrgs({ page: 1, limit: 200 });

  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const actionOptions =
    feedType === "user" ? USER_ACTIVITY_ACTIONS : PLATFORM_ACTIVITY_ACTIONS;

  const applySearch = () => {
    setPage(1);
    setSearch(searchInput.trim());
  };

  const switchFeed = (next: ActivityFeedType) => {
    setFeedType(next);
    setAction("all");
    setPage(1);
  };

  return (
    <>
      <AdminHeader title="Activity Log" />
      <main className="flex-1 overflow-y-auto p-8 space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
              <History className="size-5 text-primary" />
              Organization activity
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              User actions inside each org (invites, roles, logins, plan changes).
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw size={16} className={isFetching ? "animate-spin mr-2" : "mr-2"} />
            Refresh
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={feedType === "user" ? "default" : "outline"}
            onClick={() => switchFeed("user")}
          >
            User activity
          </Button>
          <Button
            size="sm"
            variant={feedType === "platform" ? "default" : "outline"}
            onClick={() => switchFeed("platform")}
          >
            Platform overrides
          </Button>
        </div>

        <Card className="p-4 border-border bg-card">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
            <div className="space-y-1.5 flex-1 min-w-[180px]">
              <label className="text-xs font-medium text-muted-foreground">Organization</label>
              <Select
                value={organizationId}
                onValueChange={(v) => {
                  setOrganizationId(v);
                  setPage(1);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All organizations" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All organizations</SelectItem>
                  {(orgsData?.orgs ?? []).map((org) => (
                    <SelectItem key={org.id} value={org.id}>
                      {org.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 min-w-[160px]">
              <label className="text-xs font-medium text-muted-foreground">Action</label>
              <Select
                value={action}
                onValueChange={(v) => {
                  setAction(v);
                  setPage(1);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {actionOptions.map((a) => (
                    <SelectItem key={a.value} value={a.value}>
                      {a.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 flex-[1.2] min-w-[200px]">
              <label className="text-xs font-medium text-muted-foreground">
                {feedType === "user" ? "User / email" : "Admin email"}
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    className="pl-8"
                    placeholder={
                      feedType === "user" ? "Search actor or target…" : "Search by admin…"
                    }
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") applySearch();
                    }}
                  />
                </div>
                <Button type="button" variant="secondary" onClick={applySearch}>
                  Search
                </Button>
              </div>
            </div>
          </div>
        </Card>

        <Card className="border-border bg-card overflow-hidden">
          {isLoading ? (
            <div className="p-4 space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : isError ? (
            <div className="p-8 text-center text-sm text-destructive">
              Failed to load activity logs.
            </div>
          ) : !data?.activity?.length ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              {feedType === "user"
                ? "No user activity yet. Events appear when members invite, join, change roles, log in, or change plans."
                : "No platform override records match these filters."}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <TableHead>Organization</TableHead>
                      <TableHead>{feedType === "user" ? "Actor" : "Administrator"}</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Details</TableHead>
                      <TableHead>Timestamp</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.activity.map((act) => {
                      const actorLabel =
                        feedType === "user"
                          ? act.actorName ||
                            act.actorEmail ||
                            act.adminEmail ||
                            "System"
                          : act.adminEmail ||
                            act.actorName ||
                            act.actorEmail ||
                            "—";
                      const detail = formatActivityDetailReadable(
                        act.action,
                        act.details,
                        act.targetEmail
                      );

                      return (
                        <TableRow key={act.id} className="hover:bg-muted/10">
                          <TableCell className="font-medium text-sm">
                            {act.organizationId ? (
                              <Link
                                to={`/orgs/${act.organizationId}`}
                                className="text-primary hover:underline"
                              >
                                {act.organizationName || "Unknown org"}
                              </Link>
                            ) : (
                              "—"
                            )}
                          </TableCell>
                          <TableCell className="text-sm text-foreground">
                            <div>{actorLabel}</div>
                            {feedType === "user" && act.actorEmail && act.actorName ? (
                              <div className="text-xs text-muted-foreground">{act.actorEmail}</div>
                            ) : null}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={cn(
                                "capitalize font-bold text-xs",
                                activityActionClass(act.action)
                              )}
                            >
                              {act.action.replace(/_/g, " ")}
                            </Badge>
                          </TableCell>
                          <TableCell
                            className="text-muted-foreground text-sm max-w-[280px] truncate"
                            title={detail}
                          >
                            {detail}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                            {new Date(act.createdAt).toLocaleString()}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
                <p className="text-xs text-muted-foreground">
                  {total} event{total === 1 ? "" : "s"} · page {page} of {totalPages}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1 || isFetching}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages || isFetching}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </Card>
      </main>
    </>
  );
}
