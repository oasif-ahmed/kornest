import { useEffect } from "react";
import { useSocket } from "@/contexts/SocketContext";
import { useAuth } from "@/hooks/useAuth";

/**
 * When the user is removed from their organization while online,
 * force logout and full page redirect to login.
 */
export function OrgRemovalListener() {
  const { on, off } = useSocket();
  const { logout, isAuthenticated } = useAuth();

  useEffect(() => {
    if (!isAuthenticated) return;

    const handleOrgRemoved = () => {
      logout();
      window.location.replace("/login?removed=1");
    };

    on("user:org-removed", handleOrgRemoved);
    return () => off("user:org-removed", handleOrgRemoved);
  }, [isAuthenticated, logout, on, off]);

  return null;
}
