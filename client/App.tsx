import "./global.css";

import { Toaster } from "@/components/ui/toaster";
import { createRoot } from "react-dom/client";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useEffect } from "react";
import { applyTheme, getThemePreference, watchSystemTheme } from "@/lib/theme";
import { initProductionAnalytics } from "@/lib/analytics";
import { VideoEffectsProvider } from "@/contexts/VideoEffectsContext";
import { SocketProvider } from "@/contexts/SocketContext";

// Pages - Auth
import Login from "./pages/auth/Login";
import Signup from "./pages/auth/Signup";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";
import VerifyEmailPending from "./pages/auth/VerifyEmailPending";
import AcceptInvite from "./pages/auth/AcceptInvite";

// Pages - Landing Page
import Index from "./pages/Index";
import Pricing from "./pages/Pricing";
import HowItWorks from "./pages/HowItWorks";
import Features from "./pages/Features";
import Product from "./pages/Product";
import Privacy from "./pages/legal/Privacy";
import Terms from "./pages/legal/Terms";
import Security from "./pages/legal/Security";
import About from "./pages/marketing/About";
import Blog from "./pages/marketing/Blog";
import Careers from "./pages/marketing/Careers";
import Changelog from "./pages/marketing/Changelog";

// Pages - Main App
import Dashboard from "./pages/Dashboard";
import Tasks from "./pages/Tasks";
import Chat from "./pages/Chat";
import Meetings from "./pages/Meetings";
import MeetingRoom from "./pages/MeetingRoom";
import Teams from "./pages/Teams";
import Settings from "./pages/Settings";
import Backlog from "./pages/Backlog";
import Reports from "./pages/Reports";
import Docs from "./pages/Docs";
import TeamDetail from "./pages/TeamDetail";
import Projects from "./pages/Projects";
import ProjectDetail from "./pages/ProjectDetail";
import Noticeboard from "./pages/Noticeboard";
import LeaveManagement from "./pages/LeaveManagement";
import ApplyLeave from "./pages/ApplyLeave";
import SupportCenter from "./pages/SupportCenter";
import NoOrganization from "./pages/NoOrganization";

import NotFound from "./pages/NotFound";
import { useNavVisibility } from "@/lib/navVisibility";
import { FeatureGate } from "@/components/billing/FeatureGate";
import { OrgRemovalListener } from "@/components/auth/OrgRemovalListener";

function NavGuard({ children, path }: { children: React.ReactNode, path: string }) {
  const { isNavRouteVisible, isLoading } = useNavVisibility();
  if (isLoading) return null;
  if (!isNavRouteVisible(path)) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000, // 1 minute
      retry: 1,
    },
  },
});

function AppContent() {
  // Initialize theme from localStorage on mount
  useEffect(() => {
    applyTheme(getThemePreference());
    return watchSystemTheme(() => {});
  }, []);

  return (
    <Routes>
      {/* Auth Routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/verify-email-pending" element={<VerifyEmailPending />} />
      <Route path="/accept-invite" element={<AcceptInvite />} />
      <Route path="/no-organization" element={<NoOrganization />} />

      {/* Main App Routes */}
      <Route path="/dashboard" element={<NavGuard path="/dashboard"><Dashboard /></NavGuard>} />
      <Route path="/projects" element={<NavGuard path="/projects"><Projects /></NavGuard>} />
      <Route path="/projects/:id" element={<NavGuard path="/projects"><ProjectDetail /></NavGuard>} />
      <Route path="/tasks" element={<NavGuard path="/tasks"><Tasks /></NavGuard>} />
      <Route path="/backlog" element={<NavGuard path="/backlog"><Backlog /></NavGuard>} />
      <Route path="/scrum" element={<Navigate to="/tasks" replace />} />
      <Route path="/chat" element={<NavGuard path="/chat"><FeatureGate module="chat"><Chat /></FeatureGate></NavGuard>} />
      <Route path="/meetings" element={<NavGuard path="/meetings"><FeatureGate module="rooms"><Meetings /></FeatureGate></NavGuard>} />
      <Route path="/meetings/:id" element={<NavGuard path="/meetings"><FeatureGate module="rooms"><MeetingRoom /></FeatureGate></NavGuard>} />
      <Route path="/room" element={<Navigate to="/meetings" replace />} />
      <Route path="/room/*" element={<Navigate to="/meetings" replace />} />
      <Route path="/teams" element={<NavGuard path="/teams"><Teams /></NavGuard>} />
      <Route path="/teams/:id" element={<NavGuard path="/teams"><TeamDetail /></NavGuard>} />
      <Route path="/settings" element={<NavGuard path="/settings"><Settings /></NavGuard>} />
      <Route path="/reports" element={<NavGuard path="/reports"><FeatureGate module="reports"><Reports /></FeatureGate></NavGuard>} />
      <Route path="/docs" element={<NavGuard path="/docs"><FeatureGate module="docs"><Docs /></FeatureGate></NavGuard>} />
      <Route path="/docs/:id" element={<NavGuard path="/docs"><FeatureGate module="docs"><Docs /></FeatureGate></NavGuard>} />
      <Route path="/noticeboard" element={<NavGuard path="/noticeboard"><FeatureGate module="noticeboard"><Noticeboard /></FeatureGate></NavGuard>} />
      <Route path="/noticeboard/:id" element={<NavGuard path="/noticeboard"><FeatureGate module="noticeboard"><Noticeboard /></FeatureGate></NavGuard>} />
      <Route path="/leave" element={<NavGuard path="/leave"><FeatureGate module="leave"><LeaveManagement /></FeatureGate></NavGuard>} />
      <Route path="/leave/apply" element={<NavGuard path="/leave"><FeatureGate module="leave"><ApplyLeave /></FeatureGate></NavGuard>} />
      <Route path="/support" element={<NavGuard path="/support"><SupportCenter /></NavGuard>} />

      {/* Landing Pages */}
      <Route path="/" element={<Index />} />
      <Route path="/pricing" element={<Pricing />} />
      <Route path="/how-it-works" element={<HowItWorks />} />
      <Route path="/features" element={<Features />} />
      <Route path="/product" element={<Product />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/security" element={<Security />} />
      <Route path="/about" element={<About />} />
      <Route path="/blog" element={<Blog />} />
      <Route path="/careers" element={<Careers />} />
      <Route path="/changelog" element={<Changelog />} />

      {/* 404 */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

import { AuthProvider } from "@/contexts/AuthContext";
import { OnboardingProvider } from "@/contexts/OnboardingContext";
import { OnboardingWizardHost } from "@/components/onboarding/OnboardingTour";

function AnalyticsBootstrap() {
  useEffect(() => {
    initProductionAnalytics();
  }, []);
  return null;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <OnboardingProvider>
        <SocketProvider>
          <VideoEffectsProvider>
            <TooltipProvider>
              <Toaster />
              <Sonner />
              <BrowserRouter>
                <AnalyticsBootstrap />
                <OrgRemovalListener />
                <OnboardingWizardHost />
                <AppContent />
              </BrowserRouter>
            </TooltipProvider>
          </VideoEffectsProvider>
        </SocketProvider>
      </OnboardingProvider>
    </AuthProvider>
  </QueryClientProvider>
);

// Create root only once
const rootElement = document.getElementById("root");
if (rootElement && !rootElement.hasChildNodes()) {
  createRoot(rootElement).render(<App />);
}
