import { Link } from "react-router-dom";
import { Eye } from "lucide-react";
import { Badge } from "@ui/badge";
import { Button } from "@ui/button";
import { Skeleton } from "@ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ui/table";
import {
  formatBytes,
  formatDate,
  PLAN_LABELS,
  PLAN_STYLES,
  STATUS_LABELS,
  STATUS_STYLES,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PlatformOrg } from "@/hooks/usePlatformOrgs";

interface OrgTableProps {
  orgs: PlatformOrg[];
  isLoading?: boolean;
}

const COL_WIDTHS = {
  name: "w-[26%]",
  plan: "w-[12%]",
  status: "w-[12%]",
  seats: "w-[14%]",
  storage: "w-[14%]",
  created: "w-[12%]",
  actions: "w-[10%]",
} as const;

const headClass =
  "px-4 py-3 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground";

function OrgTableHeader() {
  return (
    <TableHeader>
      <TableRow className="border-border/50 bg-muted/40 hover:bg-muted/40">
        <TableHead className={cn(COL_WIDTHS.name, headClass)}>Name</TableHead>
        <TableHead className={cn(COL_WIDTHS.plan, headClass)}>Plan</TableHead>
        <TableHead className={cn(COL_WIDTHS.status, headClass)}>Status</TableHead>
        <TableHead className={cn(COL_WIDTHS.seats, headClass)}>Seats</TableHead>
        <TableHead className={cn(COL_WIDTHS.storage, headClass)}>Storage</TableHead>
        <TableHead className={cn(COL_WIDTHS.created, headClass)}>Created</TableHead>
        <TableHead className={cn(COL_WIDTHS.actions, headClass, "text-right")}>
          Actions
        </TableHead>
      </TableRow>
    </TableHeader>
  );
}

export function OrgTable({ orgs, isLoading }: OrgTableProps) {
  if (isLoading) {
    return (
      <div className="overflow-hidden rounded-lg border border-border/60 bg-card/40">
        <Table className="table-fixed w-full">
          <OrgTableHeader />
          <TableBody>
            {Array.from({ length: 5 }).map((_, i) => (
              <TableRow key={i} className="border-border/40">
                {Object.values(COL_WIDTHS).map((width, j) => (
                  <TableCell key={j} className={cn(width, "px-4 py-3.5")}>
                    <Skeleton className="h-5 w-full" />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  if (orgs.length === 0) {
    return (
      <div className="rounded-lg border border-border/60 bg-card/40 p-12 text-center">
        <p className="text-muted-foreground">No organizations found.</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border/60 bg-card/40">
      <Table className="table-fixed w-full">
        <OrgTableHeader />
        <TableBody>
          {orgs.map((org) => {
            const seatsOver = org.seatCount > org.seatLimit;
            const storageOver =
              org.storageUsedBytes > org.storageLimitBytes &&
              org.storageLimitBytes > 0;
            const storagePercent =
              org.storageLimitBytes > 0
                ? (org.storageUsedBytes / org.storageLimitBytes) * 100
                : 0;

            // Trial status calculation
            let trialBadge = null;
            if (org.status === "trialing" && org.trialEndsAt) {
              const daysLeft = Math.ceil(
                (new Date(org.trialEndsAt).getTime() - Date.now()) /
                  (1000 * 60 * 60 * 24)
              );
              if (daysLeft > 0) {
                trialBadge = (
                  <Badge
                    variant="outline"
                    className="shrink-0 border-warning/30 bg-warning/10 text-warning"
                  >
                    {daysLeft}d left
                  </Badge>
                );
              } else {
                trialBadge = (
                  <Badge
                    variant="outline"
                    className="shrink-0 border-destructive/30 bg-destructive/10 text-destructive"
                  >
                    Expired
                  </Badge>
                );
              }
            }

            return (
              <TableRow
                key={org.id}
                className="border-border/40 transition-colors hover:bg-muted/30"
              >
                <TableCell
                  className={cn(COL_WIDTHS.name, "align-top px-4 py-3.5")}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="break-words font-medium leading-snug text-foreground">
                      {org.name}
                    </span>
                    {trialBadge}
                  </div>
                </TableCell>
                <TableCell
                  className={cn(COL_WIDTHS.plan, "align-top px-4 py-3.5")}
                >
                  <Badge
                    className={cn(
                      "max-w-full whitespace-normal break-words text-sm font-semibold",
                      PLAN_STYLES[org.plan] ?? PLAN_STYLES.starter
                    )}
                  >
                    {PLAN_LABELS[org.plan] ?? org.plan}
                  </Badge>
                </TableCell>
                <TableCell
                  className={cn(COL_WIDTHS.status, "align-top px-4 py-3.5")}
                >
                  <Badge
                    className={cn(
                      "max-w-full whitespace-normal break-words text-sm font-semibold",
                      STATUS_STYLES[org.status] ?? STATUS_STYLES.active
                    )}
                  >
                    {STATUS_LABELS[org.status] ?? org.status}
                  </Badge>
                </TableCell>
                <TableCell
                  className={cn(COL_WIDTHS.seats, "align-top px-4 py-3.5")}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "tabular-nums text-sm",
                        seatsOver
                          ? "font-bold text-destructive"
                          : "text-muted-foreground"
                      )}
                    >
                      {org.seatCount}/{org.seatLimit}
                    </span>
                    {seatsOver && (
                      <Badge
                        variant="outline"
                        className="h-5 shrink-0 border-destructive/20 bg-destructive/5 py-0 text-destructive"
                      >
                        Over limit
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell
                  className={cn(COL_WIDTHS.storage, "align-top px-4 py-3.5")}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "break-words tabular-nums text-sm",
                        storageOver || storagePercent > 90
                          ? "font-bold text-destructive"
                          : "text-muted-foreground"
                      )}
                    >
                      {formatBytes(org.storageUsedBytes)}
                    </span>
                    {(storageOver || storagePercent > 90) && (
                      <Badge
                        variant="outline"
                        className="h-5 shrink-0 border-destructive/20 bg-destructive/5 py-0 text-destructive"
                      >
                        {storagePercent > 100 ? "Full" : ">90%"}
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell
                  className={cn(
                    COL_WIDTHS.created,
                    "align-top break-words px-4 py-3.5 text-sm text-muted-foreground"
                  )}
                >
                  {formatDate(org.createdAt)}
                </TableCell>
                <TableCell
                  className={cn(
                    COL_WIDTHS.actions,
                    "align-top px-4 py-3.5 text-right"
                  )}
                >
                  <Button variant="ghost" size="sm" className="h-8 px-2" asChild>
                    <Link
                      to={`/orgs/${org.id}`}
                      className="inline-flex items-center gap-1 whitespace-nowrap text-primary"
                    >
                      <Eye size={16} />
                      View
                    </Link>
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
