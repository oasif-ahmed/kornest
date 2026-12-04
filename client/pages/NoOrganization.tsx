import { useEffect } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { userHasOrganization } from "@/lib/authRouting";
import {
  Building2,
  LogOut,
  Mail,
  UserX,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { brandPageTitle } from "@shared/brand";

export default function NoOrganization() {
  const { user, isLoading, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    document.title = brandPageTitle("No Organization");
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (userHasOrganization(user)) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-background text-white relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/20 via-background to-background" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-primary/10 blur-[120px] rounded-lg pointer-events-none" />

      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-lg"
        >
          <div className="text-center mb-8">
            <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-lg bg-rose-500/10 border border-rose-500/20">
              <UserX className="h-10 w-10 text-rose-400" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight mb-3">
              No organization access
            </h1>
            <p className="text-muted-foreground text-sm leading-relaxed max-w-md mx-auto">
              {user?.firstName ? `${user.firstName}, your` : "Your"} account is not linked to any
              organization. You may have been removed by an admin, or your invite may have expired.
            </p>
          </div>

          <div className="rounded-lg border border-border bg-foreground/80 backdrop-blur-sm p-6 space-y-5 shadow-xl">
            <div className="flex items-start gap-4 p-4 rounded-lg bg-card/50 border border-border/50">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                <Mail className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="font-semibold text-white mb-1">Have an invitation?</h2>
                <p className="text-sm text-muted-foreground mb-3">
                  Ask your team admin to send you a new invite, then accept it to rejoin.
                </p>
                <Button asChild className="bg-primary hover:bg-primary/90 text-white gap-2">
                  <Link to="/accept-invite">
                    Accept invitation
                    <ArrowRight size={16} />
                  </Link>
                </Button>
              </div>
            </div>

            <div className="flex items-start gap-4 p-4 rounded-lg bg-card/50 border border-border/50">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-500/10">
                <Building2 className="h-5 w-5 text-violet-400" />
              </div>
              <div>
                <h2 className="font-semibold text-white mb-1">Starting fresh?</h2>
                <p className="text-sm text-muted-foreground mb-3">
                  Sign out and create a new account with a different email to set up your own organization.
                </p>
                <Button asChild variant="outline" className="border-border text-muted-foreground hover:bg-card gap-2">
                  <Link to="/signup">
                    Create new organization
                    <ArrowRight size={16} />
                  </Link>
                </Button>
              </div>
            </div>

            {user?.email && (
              <p className="text-center text-sm text-muted-foreground pt-2 border-t border-border">
                Signed in as <span className="text-muted-foreground">{user.email}</span>
              </p>
            )}
          </div>

          <div className="mt-6 flex justify-center">
            <Button
              variant="ghost"
              onClick={handleLogout}
              className="text-muted-foreground hover:text-white gap-2"
            >
              <LogOut size={16} />
              Sign out
            </Button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
