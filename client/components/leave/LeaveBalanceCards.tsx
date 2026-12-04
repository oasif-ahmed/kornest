import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { BalanceCardItem } from "./leaveTypes";
import { BALANCE_CARD_COLORS, POLICY_CATEGORY_LABELS } from "./leaveUtils";

export function LeaveBalanceCards({
  balanceCards,
  loading,
}: {
  balanceCards: BalanceCardItem[];
  loading: boolean;
}) {
  if (loading) {
    return (
      <div className="py-16 text-center text-muted-foreground text-sm font-semibold">
        Loading your leave balance...
      </div>
    );
  }

  if (balanceCards.length === 0) {
    return (
      <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg p-8 text-center">
        <p className="text-sm font-semibold text-muted-foreground">No leave policies assigned yet.</p>
        <p className="text-sm text-muted-foreground mt-2">Contact HR to assign your leave entitlements.</p>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 w-full">
      {balanceCards.map((card) => {
        const barColor = BALANCE_CARD_COLORS[card.category] ?? BALANCE_CARD_COLORS.other;
        const progress = card.total > 0 ? Math.min(100, (card.remaining / card.total) * 100) : 0;
        return (
          <Card key={card.key} className="bg-card border-border dark:border-border shadow-sm rounded-lg p-6">
            <div className="flex items-start justify-between gap-2 mb-2">
              <h3 className="text-sm font-bold text-muted-foreground dark:text-muted-foreground uppercase tracking-wider">
                {card.label}
              </h3>
              <Badge variant="outline" className="text-[9px] font-bold px-1.5 py-0 shrink-0">
                {POLICY_CATEGORY_LABELS[card.category] ?? "Other"}
              </Badge>
            </div>
            <span className="text-3xl font-extrabold text-foreground">{card.remaining}</span>
            <p className="text-sm font-semibold text-muted-foreground dark:text-muted-foreground mt-1">
              Days remaining out of {card.total}
              {card.used > 0 ? ` · ${card.used} used` : ""}
            </p>
            <div className="h-2 w-full bg-muted dark:bg-card rounded-lg overflow-hidden mt-4">
              <div className={cn("h-full rounded-lg transition-all", barColor)} style={{ width: `${progress}%` }} />
            </div>
          </Card>
        );
      })}
    </div>
  );
}
