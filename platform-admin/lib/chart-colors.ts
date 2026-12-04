/** Semantic chart palette — maps to --chart-N tokens in global.css */
export const CHART_PALETTE = Array.from(
  { length: 8 },
  (_, index) => `hsl(var(--chart-${index + 1}))`,
);

export const CHART_COLORS = {
  primary: "hsl(var(--primary))",
  muted: "hsl(var(--muted-foreground))",
  border: "hsl(var(--border))",
  success: "hsl(var(--success))",
  warning: "hsl(var(--warning))",
  highlight: "hsl(var(--highlight))",
  destructive: "hsl(var(--destructive))",
  surface: "hsl(var(--muted))",
} as const;

export const CHART_TOOLTIP_STYLE = {
  borderRadius: "8px",
  border: `1px solid ${CHART_COLORS.border}`,
  boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
  backgroundColor: "hsl(var(--card))",
  color: "hsl(var(--foreground))",
};
