import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Badge } from "@ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ui/table";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

interface RecentSignup {
  id: string;
  name: string;
  ownerName: string;
  ownerEmail: string;
  signupType: "email" | "oauth-google" | "oauth-github" | "unknown";
  signupLabel: string;
  createdAt: string;
}

interface RecentSignupsTableProps {
  orgs: RecentSignup[];
}

const SIGNUP_BADGE: Record<RecentSignup["signupType"], string> = {
  email: "border-success/25 bg-success/10 text-success",
  "oauth-google": "border-primary/25 bg-primary/10 text-primary",
  "oauth-github": "border-border/60 bg-muted text-foreground",
  unknown: "border-warning/25 bg-warning/10 text-warning-foreground",
};

export function RecentSignupsTable({ orgs }: RecentSignupsTableProps) {
  if (orgs.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No recent signups.
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border/60 bg-card/40">
      <Table className="table-fixed w-full">
        <TableHeader>
          <TableRow className="border-border/50 bg-muted/40 hover:bg-muted/40">
            <TableHead className="w-[22%] px-4 py-3 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Name
            </TableHead>
            <TableHead className="w-[28%] px-4 py-3 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Email
            </TableHead>
            <TableHead className="w-[38%] px-4 py-3 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Organization
            </TableHead>
            <TableHead className="w-[12%] px-4 py-3 text-right text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orgs.map((org) => {
            const isOAuth =
              org.signupType === "oauth-google" ||
              org.signupType === "oauth-github";
            const missingOwner = org.ownerName === "—";

            return (
              <TableRow
                key={org.id}
                className="border-border/40 transition-colors hover:bg-muted/30"
              >
                <TableCell className="w-[22%] align-top px-4 py-3.5">
                  <div className="break-words font-medium leading-snug text-foreground">
                    {org.ownerName}
                  </div>
                  {missingOwner && (
                    <p className="mt-0.5 break-words text-sm leading-snug text-warning">
                      No owner linked — open View to inspect
                    </p>
                  )}
                </TableCell>
                <TableCell className="w-[28%] align-top px-4 py-3.5 text-muted-foreground">
                  {org.ownerEmail !== "—" ? (
                    <a
                      href={`mailto:${org.ownerEmail}`}
                      className="break-all leading-snug hover:text-primary hover:underline"
                    >
                      {org.ownerEmail}
                    </a>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell className="w-[38%] align-top px-4 py-3.5">
                  <div className="break-words font-medium leading-snug text-foreground">
                    {org.name}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <Badge
                      className={cn(
                        "shrink-0 border text-[10px] font-semibold",
                        SIGNUP_BADGE[org.signupType]
                      )}
                    >
                      {isOAuth ? org.signupLabel : "Email signup"}
                    </Badge>
                    <span className="break-words text-sm text-muted-foreground">
                      {formatDate(org.createdAt)}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="w-[12%] align-top px-4 py-3.5 text-right">
                  <Link
                    to={`/orgs/${org.id}`}
                    className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-primary hover:underline"
                  >
                    View
                    <ArrowRight size={14} />
                  </Link>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
