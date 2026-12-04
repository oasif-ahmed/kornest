import { Link } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Sparkles } from "lucide-react";
import { getModuleLabel } from "@/lib/planFeatures";

interface UpgradeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  module?: string;
  title?: string;
  description?: string;
}

export function UpgradeModal({
  open,
  onOpenChange,
  module,
  title,
  description,
}: UpgradeModalProps) {
  const featureName = module ? getModuleLabel(module) : "this feature";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/20">
            <Sparkles className="h-6 w-6 text-primary" />
          </div>
          <DialogTitle className="text-center">
            {title ?? `Upgrade to unlock ${featureName}`}
          </DialogTitle>
          <DialogDescription className="text-center">
            {description ??
              `${featureName} is not included on your current plan. Upgrade to Team or higher to get access.`}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button asChild className="w-full bg-primary hover:bg-primary/90">
            <Link to="/pricing" onClick={() => onOpenChange(false)}>
              View plans
            </Link>
          </Button>
          <Button variant="ghost" className="w-full" onClick={() => onOpenChange(false)}>
            Not now
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
