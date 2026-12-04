/** Format byte values to human-readable strings */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/** Format ISO date to locale string */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** Human-readable plan labels */
export const PLAN_LABELS: Record<string, string> = {
  starter: "Starter",
  team: "Team",
  business: "Business",
  enterprise: "Enterprise",
};

/** Tailwind badge classes per plan */
export const PLAN_STYLES: Record<string, string> = {
  starter: "bg-muted text-foreground dark:bg-card dark:text-muted-foreground",
  team: "bg-primary/10 text-primary dark:bg-primary/10 dark:text-primary",
  business: "bg-highlight/10 text-highlight dark:bg-highlight/10 dark:text-highlight",
  enterprise: "bg-success/10 text-success dark:bg-success/10 dark:text-success",
};

/** Tailwind badge classes per subscription status */
export const STATUS_STYLES: Record<string, string> = {
  active: "bg-success/10 text-success dark:bg-success/10 dark:text-success",
  trialing: "bg-warning/10 text-warning dark:bg-warning/10 dark:text-warning",
  past_due: "bg-destructive/10 text-destructive dark:bg-destructive/10 dark:text-destructive",
  canceled: "bg-muted text-muted-foreground",
};

/** Status display labels */
export const STATUS_LABELS: Record<string, string> = {
  active: "Active",
  trialing: "Trialing",
  past_due: "Past Due",
  canceled: "Canceled",
};
