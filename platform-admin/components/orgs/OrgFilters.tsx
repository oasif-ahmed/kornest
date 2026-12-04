import { Input } from "@ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ui/select";
import { Button } from "@ui/button";
import { Search, Download, RefreshCw, RotateCcw } from "lucide-react";

interface OrgFiltersProps {
  search: string;
  plan: string;
  status: string;
  trialFilter: string;
  hasStripeSub: string;
  storageOver90: string;
  seatOverLimit: string;
  sortBy: string;
  sortOrder: string;
  onSearchChange: (value: string) => void;
  onPlanChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onTrialFilterChange: (value: string) => void;
  onHasStripeSubChange: (value: string) => void;
  onStorageOver90Change: (value: string) => void;
  onSeatOverLimitChange: (value: string) => void;
  onSortByChange: (value: string) => void;
  onSortOrderChange: (value: string) => void;
  onExportCsv: () => void;
  isExporting?: boolean;
}

const DEFAULTS = {
  search: "",
  plan: "all",
  status: "all",
  trialFilter: "all",
  hasStripeSub: "all",
  storageOver90: "all",
  seatOverLimit: "all",
  sortBy: "createdAt",
  sortOrder: "desc",
} as const;

const labelClass =
  "text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground";

const triggerClass = "h-9 w-full";

const fieldClass = "flex min-w-0 flex-1 flex-col gap-1";

export function OrgFilters({
  search,
  plan,
  status,
  trialFilter,
  hasStripeSub,
  storageOver90,
  seatOverLimit,
  sortBy,
  sortOrder,
  onSearchChange,
  onPlanChange,
  onStatusChange,
  onTrialFilterChange,
  onHasStripeSubChange,
  onStorageOver90Change,
  onSeatOverLimitChange,
  onSortByChange,
  onSortOrderChange,
  onExportCsv,
  isExporting = false,
}: OrgFiltersProps) {
  const hasActiveFilters =
    search !== DEFAULTS.search ||
    plan !== DEFAULTS.plan ||
    status !== DEFAULTS.status ||
    trialFilter !== DEFAULTS.trialFilter ||
    hasStripeSub !== DEFAULTS.hasStripeSub ||
    storageOver90 !== DEFAULTS.storageOver90 ||
    seatOverLimit !== DEFAULTS.seatOverLimit ||
    sortBy !== DEFAULTS.sortBy ||
    sortOrder !== DEFAULTS.sortOrder;

  const handleClearFilters = () => {
    onSearchChange(DEFAULTS.search);
    onPlanChange(DEFAULTS.plan);
    onStatusChange(DEFAULTS.status);
    onTrialFilterChange(DEFAULTS.trialFilter);
    onHasStripeSubChange(DEFAULTS.hasStripeSub);
    onStorageOver90Change(DEFAULTS.storageOver90);
    onSeatOverLimitChange(DEFAULTS.seatOverLimit);
    onSortByChange(DEFAULTS.sortBy);
    onSortOrderChange(DEFAULTS.sortOrder);
  };

  return (
    <div className="relative overflow-hidden rounded-lg border border-border/60 bg-gradient-to-br from-card via-card to-primary/5 p-3.5 shadow-sm">
      <div
        className="pointer-events-none absolute -right-10 -top-12 size-32 rounded-full bg-primary/10 blur-3xl"
        aria-hidden
      />

      <div className="relative flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search
              className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              id="org-search"
              placeholder="Search organizations by name…"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="h-9 border-border/60 bg-background/80 pl-9"
            />
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onExportCsv}
            disabled={isExporting}
            className="h-9 shrink-0 gap-1.5 border-border/60"
          >
            {isExporting ? (
              <RefreshCw size={14} className="animate-spin" />
            ) : (
              <Download size={14} />
            )}
            {isExporting ? "Exporting…" : "Export CSV"}
          </Button>
        </div>

        <div className="flex w-full items-end gap-2">
          <div className={fieldClass}>
            <label htmlFor="plan-filter" className={labelClass}>
              Plan
            </label>
            <Select value={plan} onValueChange={onPlanChange}>
              <SelectTrigger className={triggerClass} id="plan-filter">
                <SelectValue placeholder="All plans" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All plans</SelectItem>
                <SelectItem value="starter">Starter</SelectItem>
                <SelectItem value="team">Team</SelectItem>
                <SelectItem value="business">Business</SelectItem>
                <SelectItem value="enterprise">Enterprise</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className={fieldClass}>
            <label htmlFor="status-filter" className={labelClass}>
              Status
            </label>
            <Select value={status} onValueChange={onStatusChange}>
              <SelectTrigger className={triggerClass} id="status-filter">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="trialing">Trialing</SelectItem>
                <SelectItem value="past_due">Past Due</SelectItem>
                <SelectItem value="canceled">Canceled</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className={fieldClass}>
            <label htmlFor="trial-filter" className={labelClass}>
              Trial Expiry
            </label>
            <Select value={trialFilter} onValueChange={onTrialFilterChange}>
              <SelectTrigger className={triggerClass} id="trial-filter">
                <SelectValue placeholder="All trials" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All trials</SelectItem>
                <SelectItem value="expiring-7d">Expiring (7 days)</SelectItem>
                <SelectItem value="expiring-14d">Expiring (14 days)</SelectItem>
                <SelectItem value="expiring-30d">Expiring (30 days)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className={fieldClass}>
            <label htmlFor="billing-filter" className={labelClass}>
              Billing Type
            </label>
            <Select value={hasStripeSub} onValueChange={onHasStripeSubChange}>
              <SelectTrigger className={triggerClass} id="billing-filter">
                <SelectValue placeholder="All billing" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All billing</SelectItem>
                <SelectItem value="yes">Paid (Stripe)</SelectItem>
                <SelectItem value="no">Free / No Stripe</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className={fieldClass}>
            <label htmlFor="storage-filter" className={labelClass}>
              Storage
            </label>
            <Select value={storageOver90} onValueChange={onStorageOver90Change}>
              <SelectTrigger className={triggerClass} id="storage-filter">
                <SelectValue placeholder="All storage" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All storage</SelectItem>
                <SelectItem value="yes">Storage &gt; 90%</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className={fieldClass}>
            <label htmlFor="seats-filter" className={labelClass}>
              Seats
            </label>
            <Select value={seatOverLimit} onValueChange={onSeatOverLimitChange}>
              <SelectTrigger className={triggerClass} id="seats-filter">
                <SelectValue placeholder="All seats" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All seats</SelectItem>
                <SelectItem value="yes">Seats over limit</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className={fieldClass}>
            <label htmlFor="sort-by" className={labelClass}>
              Sort By
            </label>
            <Select value={sortBy} onValueChange={onSortByChange}>
              <SelectTrigger className={triggerClass} id="sort-by">
                <SelectValue placeholder="Created Date" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="createdAt">Created Date</SelectItem>
                <SelectItem value="storageUsed">Storage Used</SelectItem>
                <SelectItem value="trialEndsAt">Trial Expiration</SelectItem>
                <SelectItem value="plan">Plan</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className={fieldClass}>
            <label htmlFor="sort-order" className={labelClass}>
              Order
            </label>
            <Select value={sortOrder} onValueChange={onSortOrderChange}>
              <SelectTrigger className={triggerClass} id="sort-order">
                <SelectValue placeholder="Descending" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="desc">Descending</SelectItem>
                <SelectItem value="asc">Ascending</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleClearFilters}
            disabled={!hasActiveFilters}
            className="h-9 shrink-0 gap-1.5 text-warning"
          >
            <RotateCcw size={14} />
            Clear filters
          </Button>
        </div>
      </div>
    </div>
  );
}
