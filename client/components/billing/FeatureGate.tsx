import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { usePlanFeatures } from "@/hooks/usePlanFeatures";
import { getModuleLabel } from "@/lib/planFeatures";
import { Button } from "@/components/ui/button";
import { Lock, Sparkles } from "lucide-react";
import { Loader2 } from "lucide-react";

interface FeatureGateProps {
  module: string;
  children: ReactNode;
}

export function FeatureGate({ module, children }: FeatureGateProps) {
  const { hasModule, isLoading, plan } = usePlanFeatures();

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center p-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (hasModule(module)) {
    return <>{children}</>;
  }

  const label = getModuleLabel(module);

  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <div className="max-w-md text-center space-y-4">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-lg bg-muted dark:bg-card">
          <Lock className="h-8 w-8 text-muted-foreground" />
        </div>
        <h2 className="text-xl font-bold text-foreground">{label} is locked</h2>
        <p className="text-sm text-muted-foreground dark:text-muted-foreground">
          Your <span className="font-semibold capitalize">{plan}</span> plan does not include{" "}
          {label.toLowerCase()}. Upgrade to Team or Business to unlock it.
        </p>
        <Button asChild className="bg-primary hover:bg-primary/90">
          <Link to="/pricing">
            <Sparkles size={16} className="mr-2" />
            View plans
          </Link>
        </Button>
      </div>
    </div>
  );
}
