import { Navigate } from "react-router-dom";
import { PlatformLoginForm } from "@/components/auth/PlatformLoginForm";
import { usePlatformAuth } from "@/hooks/usePlatformAuth";

export default function Login() {
  const { user, isAdmin } = usePlatformAuth();

  // Already authenticated as admin → redirect to overview
  if (user && isAdmin) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      {/* Subtle background gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-primary/5 pointer-events-none" />
      <div className="relative z-10">
        <PlatformLoginForm />
      </div>
    </div>
  );
}
