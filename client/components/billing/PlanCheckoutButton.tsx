import { Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useCreateCheckout, CheckoutInterval, CheckoutPlan } from "@/hooks/useCheckout";
import { useToast } from "@/hooks/use-toast";

interface PlanCheckoutButtonProps {
  plan: CheckoutPlan;
  interval: CheckoutInterval;
  label: string;
  className?: string;
  variant?: "default" | "outline" | "primary";
}

export function PlanCheckoutButton({
  plan,
  interval,
  label,
  className,
  variant = "default",
}: PlanCheckoutButtonProps) {
  const { user } = useAuth();
  const checkout = useCreateCheckout();
  const { toast } = useToast();

  const canManageBilling = user?.role === "owner" || user?.role === "admin";

  const handleClick = () => {
    checkout.mutate(
      { plan, interval },
      {
        onError: (error) => {
          toast({
            title: "Checkout failed",
            description: error instanceof Error ? error.message : "Please try again",
            variant: "destructive",
          });
        },
      }
    );
  };

  if (!user) {
    return (
      <Button asChild className={className}>
        <Link to="/signup">{label}</Link>
      </Button>
    );
  }

  if (!canManageBilling) {
    return (
      <Button asChild variant="outline" className={className}>
        <Link to="/settings?tab=billing">Ask your admin to upgrade</Link>
      </Button>
    );
  }

  const variantClass =
    variant === "primary"
      ? "bg-primary text-primary-foreground hover:bg-primary/90"
      : variant === "outline"
        ? "bg-transparent text-primary border-[1.5px] border-primary hover:bg-primary/5"
        : "bg-primary/10 text-primary hover:bg-primary/20";

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={checkout.isPending}
      className={cn(
        "w-full h-[42px] flex items-center justify-center rounded-lg font-bold text-[14px] transition-colors disabled:opacity-60",
        variantClass,
        className
      )}
    >
      {checkout.isPending ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin mr-2" />
          Redirecting…
        </>
      ) : (
        label
      )}
    </button>
  );
}
