import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Loader2, ShieldX } from "lucide-react";
import { Card } from "@ui/card";
import { Button } from "@ui/button";
import { AdminSidebar } from "./AdminSidebar";
import { usePlatformAuth } from "@/hooks/usePlatformAuth";
import { BRAND_CONSOLE_NAME } from "@shared/brand";

export function AdminLayout() {
  const { user, isLoading, isAdmin, accessDenied, logout } = usePlatformAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Verifying access…</p>
        </div>
      </div>
    );
  }

  if (!user && !accessDenied) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (accessDenied || !isAdmin) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <Card className="max-w-md p-8 text-center space-y-4">
          <div className="flex justify-center">
            <div className="w-16 h-16 rounded-lg bg-red-100 dark:bg-red-950 flex items-center justify-center">
              <ShieldX className="w-8 h-8 text-red-600 dark:text-red-400" />
            </div>
          </div>
          <h2 className="text-xl font-semibold text-foreground">
            Access Denied
          </h2>
          <p className="text-muted-foreground">
            You are not authorized to access {BRAND_CONSOLE_NAME}.
            Contact your system administrator if you believe this is an error.
          </p>
          <Button variant="outline" onClick={logout}>
            Sign out and try another account
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <AdminSidebar />
      <div className="flex flex-col flex-1 overflow-hidden">
        <Outlet />
      </div>
    </div>
  );
}
