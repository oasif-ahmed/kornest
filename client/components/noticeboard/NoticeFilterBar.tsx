import { cn } from "@/lib/utils";
import { ShieldAlert, Pin, EyeOff } from "lucide-react";
import { NOTICE_TYPES } from "./noticeTypes";

interface NoticeFilterBarProps {
  selectedFilter: string;
  onFilterChange: (filter: string) => void;
  selectedNoticeType?: string;
  onNoticeTypeChange?: (noticeType: string) => void;
}

export default function NoticeFilterBar({
  selectedFilter,
  onFilterChange,
  selectedNoticeType = "all",
  onNoticeTypeChange,
}: NoticeFilterBarProps) {
  const filters = [
    { id: "all", label: "All", icon: null },
    { id: "urgent", label: "Urgent", icon: ShieldAlert, iconClass: "text-rose-500" },
    { id: "pinned", label: "Pinned", icon: Pin, iconClass: "text-amber-500" },
    { id: "unread", label: "Unread", icon: EyeOff, iconClass: "text-muted-foreground" },
  ];

  return (
    <div className="flex flex-col gap-2.5">
      {/* Primary Status Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-0 flex-1 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex w-max items-center gap-1 rounded-xl border border-border/40 bg-muted/30 p-1">
            {filters.map((filter) => {
              const isActive = selectedFilter === filter.id;
              const Icon = filter.icon;

              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => onFilterChange(filter.id)}
                  className={cn(
                    "flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-semibold transition-all",
                    isActive
                      ? "bg-card text-primary shadow-sm ring-1 ring-border/20"
                      : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  )}
                >
                  {Icon && <Icon className={cn("size-3.5 shrink-0", filter.iconClass)} />}
                  <span>{filter.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Notice Type Filters */}
      {onNoticeTypeChange && (
        <div className="min-w-0 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex w-max items-center gap-1 rounded-xl border border-border/40 bg-muted/20 p-1">
            <button
              type="button"
              onClick={() => onNoticeTypeChange("all")}
              className={cn(
                "shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs sm:text-sm font-semibold transition-all",
                selectedNoticeType === "all"
                  ? "bg-card text-primary shadow-sm ring-1 ring-border/20"
                  : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
              )}
            >
              All types
            </button>
            {NOTICE_TYPES.map((type) => (
              <button
                key={type.value}
                type="button"
                onClick={() => onNoticeTypeChange(type.value)}
                className={cn(
                  "shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs sm:text-sm font-semibold transition-all",
                  selectedNoticeType === type.value
                    ? "bg-card text-primary shadow-sm ring-1 ring-border/20"
                    : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                )}
              >
                {type.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

