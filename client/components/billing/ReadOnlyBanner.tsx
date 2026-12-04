import { Link } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { usePlanFeatures } from "@/hooks/usePlanFeatures";

export function ReadOnlyBanner() {
  const { isReadOnly, isTrialGraceReadOnly, status } = usePlanFeatures();

  if (!isReadOnly) return null;

  const message = isTrialGraceReadOnly
    ? "Your 30-day trial has ended. This workspace is read-only for 7 more days — upgrade to keep full access, or it will move to the Starter plan automatically."
    : status === "past_due"
      ? "Payment is past due. This workspace is read-only until billing is resolved."
      : "This workspace is read-only. Upgrade or renew your plan to make changes.";

  return (
    <div className="shrink-0 border-b border-amber-200 bg-amber-50 px-4 py-2.5 dark:border-amber-900/50 dark:bg-amber-950/40">
      <div className="flex items-center justify-center gap-2 text-sm font-medium text-amber-800 dark:text-amber-200">
        <AlertTriangle size={16} className="shrink-0" />
        <span>{message}</span>
        <Link
          to="/pricing"
          className="ml-1 underline underline-offset-2 hover:text-amber-900 dark:hover:text-amber-100"
        >
          View plans
        </Link>
      </div>
    </div>
  );
}
