import { useEffect } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster as Sonner } from "sonner";
import { TooltipProvider } from "@ui/tooltip";
import { PlatformAuthProvider } from "@/contexts/PlatformAuthContext";
import { AdminLayout } from "@/components/layout/AdminLayout";

// Pages
import Login from "@/pages/Login";
import Overview from "@/pages/Overview";
import OrgList from "@/pages/OrgList";
import OrgDetail from "@/pages/OrgDetail";
import Billing from "@/pages/Billing";
import Trials from "@/pages/Trials";
import PlatformUsers from "@/pages/PlatformUsers";
import Profile from "@/pages/Profile";
import Settings from "@/pages/Settings";
import ActivityLog from "@/pages/ActivityLog";
import Support from "@/pages/Support";
import NotFound from "@/pages/NotFound";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      retry: 1,
    },
  },
});

function ThemeInit() {
  useEffect(() => {
    const theme = localStorage.getItem("theme");
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else if (theme === "light") {
      document.documentElement.classList.remove("dark");
    } else {
      const prefersDark = window.matchMedia(
        "(prefers-color-scheme: dark)"
      ).matches;
      if (prefersDark) {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
    }
  }, []);
  return null;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <PlatformAuthProvider>
        <TooltipProvider>
          <ThemeInit />
          <Sonner position="top-right" richColors />
          <BrowserRouter>
            <Routes>
              {/* Public */}
              <Route path="/login" element={<Login />} />

              {/* Protected — AdminLayout handles auth guard */}
              <Route element={<AdminLayout />}>
                <Route path="/" element={<Overview />} />
                <Route path="/orgs" element={<OrgList />} />
                <Route path="/orgs/:id" element={<OrgDetail />} />
                <Route path="/activity" element={<ActivityLog />} />
                <Route path="/billing" element={<Billing />} />
                <Route path="/trials" element={<Trials />} />
                <Route path="/support" element={<Support />} />
                <Route path="/users" element={<PlatformUsers />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/settings" element={<Settings />} />
              </Route>

              {/* 404 */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </PlatformAuthProvider>
    </QueryClientProvider>
  );
}
