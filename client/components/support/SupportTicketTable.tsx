import { formatDistanceToNow } from "date-fns";
import { Inbox, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/shared/EmptyState";
import { cn } from "@/lib/utils";
import type { SupportTicket } from "@shared/support";
import { TICKET_STATUS_LABELS, categoryLabel, statusBadgeClass } from "./supportData";

interface SupportTicketTableProps {
  tickets: SupportTicket[];
  isLoading?: boolean;
  onSelectTicket: (ticket: SupportTicket) => void;
  onCreateTicket: () => void;
}

export function SupportTicketTable({
  tickets,
  isLoading = false,
  onSelectTicket,
  onCreateTicket,
}: SupportTicketTableProps) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-extrabold text-foreground">My tickets</h2>
          <p className="text-xs text-muted-foreground">
            Track open requests and reply without leaving this page
          </p>
        </div>
        {tickets.length > 0 && (
          <button
            type="button"
            onClick={onCreateTicket}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-bold text-primary transition-colors duration-200 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
          >
            <Plus className="size-3.5" />
            New ticket
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="ui-panel p-8 text-center text-sm text-muted-foreground">
          Loading tickets…
        </div>
      ) : tickets.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No support tickets yet"
          description="When you contact support, your requests appear here with live status updates."
          actions={[{ label: "Create ticket", onClick: onCreateTicket }]}
        />
      ) : (
        <div className="ui-panel overflow-hidden border-primary/15 bg-card/90 p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-primary/10 bg-primary/[0.03] hover:bg-primary/[0.03]">
                <TableHead className="w-[88px]">Ticket ID</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead className="hidden md:table-cell">Category</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden sm:table-cell">Last updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tickets.map((ticket) => (
                <TableRow
                  key={ticket.id}
                  className="cursor-pointer transition-colors duration-150 hover:bg-primary/5"
                  onClick={() => onSelectTicket(ticket)}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectTicket(ticket);
                    }
                  }}
                >
                  <TableCell className="font-mono text-xs font-semibold text-primary/80">
                    #{ticket.number}
                  </TableCell>
                  <TableCell className="max-w-[200px] font-semibold sm:max-w-xs">
                    <span className="block truncate">{ticket.subject}</span>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {categoryLabel(ticket.categoryId)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={cn(
                        "font-semibold",
                        statusBadgeClass(ticket.status),
                        ticket.status === "waiting" && "animate-pulse"
                      )}
                    >
                      {TICKET_STATUS_LABELS[ticket.status]}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">
                    {formatDistanceToNow(new Date(ticket.updatedAt), { addSuffix: true })}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}
