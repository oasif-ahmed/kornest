import { Check, Copy, LifeBuoy, Plus } from "lucide-react";
import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useSupportStatus } from "@/hooks/useSupport";
import { SUPPORT_CONTACT_EMAIL } from "./supportData";
import { cn } from "@/lib/utils";

interface SupportSidebarCardsProps {
  onCreateTicket: () => void;
}

export function SupportSidebarCards({ onCreateTicket }: SupportSidebarCardsProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const { data: systemStatus } = useSupportStatus();

  const status = systemStatus?.status ?? "operational";
  const label = systemStatus?.label ?? "All systems operational";
  const updatedAt = systemStatus?.updatedAt;

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_CONTACT_EMAIL);
      setCopied(true);
      toast({ title: "Email copied", description: SUPPORT_CONTACT_EMAIL });
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast({
        variant: "destructive",
        title: "Couldn’t copy",
        description: "Copy the address manually or use mailto.",
      });
    }
  };

  const dotClass =
    status === "operational"
      ? "bg-success"
      : status === "degraded"
        ? "bg-warning"
        : "bg-destructive";

  const pingClass =
    status === "operational"
      ? "bg-success/40"
      : status === "degraded"
        ? "bg-warning/40"
        : "bg-destructive/40";

  return (
    <aside className="flex flex-col gap-4">
      <div className="ui-panel border-primary/15 bg-card/90 p-4 transition-all duration-200">
        <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.14em] text-primary/70">
          System status
        </p>
        <div className="flex items-center gap-2.5">
          <span className="relative flex size-2.5">
            {status === "operational" && (
              <span
                className={cn(
                  "absolute inline-flex size-full animate-ping rounded-full opacity-75",
                  pingClass
                )}
              />
            )}
            <span className={cn("relative inline-flex size-2.5 rounded-full", dotClass)} />
          </span>
          <div>
            <p className="text-sm font-bold text-foreground">{label}</p>
            <p className="text-xs text-muted-foreground">
              {updatedAt
                ? `Updated ${formatDistanceToNow(new Date(updatedAt), { addSuffix: true })}`
                : "Updated just now"}
            </p>
          </div>
        </div>
      </div>

      <div className="ui-panel flex flex-col gap-4 border-primary/15 bg-gradient-to-br from-card via-card to-primary/5 p-4 transition-all duration-200">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary shadow-sm shadow-primary/10">
            <LifeBuoy className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-foreground">Need direct help?</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              Browse FAQs first — create a ticket if you’re still stuck.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-primary/15 bg-primary/5 px-3 py-2">
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
            {SUPPORT_CONTACT_EMAIL}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 shrink-0 gap-1.5 px-2 text-primary hover:bg-primary/10 hover:text-primary"
            onClick={copyEmail}
          >
            {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>

        <Button type="button" className="w-full gap-2 shadow-md shadow-primary/15" onClick={onCreateTicket}>
          <Plus className="size-4" />
          Create ticket
        </Button>
      </div>
    </aside>
  );
}
