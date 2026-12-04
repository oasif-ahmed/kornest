import { ReactNode, useEffect, useState } from "react";
import { Sidebar } from "./Sidebar";
import { MobileBottomNav } from "./MobileBottomNav";
import { SidebarProvider } from "@/contexts/SidebarContext";
import { Header } from "./Header";
import { ReadOnlyBanner } from "@/components/billing/ReadOnlyBanner";
import { GlobalSearchCommand } from "@/components/search/GlobalSearchCommand";
import { FloatingChatIcon } from "@/components/support/FloatingChatIcon";
import { useAuth } from "@/hooks/useAuth";
import { Navigate } from "react-router-dom";
import { userHasOrganization } from "@/lib/authRouting";
import { cn } from "@/lib/utils";

interface MainLayoutProps {
  children: ReactNode;
  /** Hide app sidebar + header (e.g. docs focus / expand mode) */
  hideChrome?: boolean;
  /** Page manages its own scroll regions (e.g. chat message pane). */
  lockContentScroll?: boolean;
}

export function MainLayout({ children, hideChrome = false, lockContentScroll = false }: MainLayoutProps) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="size-10 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
          <p className="text-sm font-medium text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!userHasOrganization(user)) {
    return <Navigate to="/no-organization" replace />;
  }

  if (user.emailVerified === false) {
    return (
      <Navigate
        to="/verify-email-pending"
        replace
        state={{ email: user.email }}
      />
    );
  }

  return (
    <SidebarProvider>
      <div className="flex h-screen bg-background">
        {!hideChrome && <Sidebar />}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {!hideChrome && <Header onOpenSearch={() => setSearchOpen(true)} />}
          {!hideChrome && <ReadOnlyBanner />}
          <main
            className={cn(
              "flex min-h-0 flex-1 flex-col bg-background",
              lockContentScroll ? "overflow-hidden" : "overflow-y-auto",
              !hideChrome && "pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:pb-0"
            )}
          >
            {children}
          </main>
        </div>
        {!hideChrome && <MobileBottomNav />}
        {!hideChrome && <GlobalSearchCommand open={searchOpen} onOpenChange={setSearchOpen} />}
        {/* Support floating icon hidden — it only showed a message and did not work. */}
        {/* {!hideChrome && <FloatingChatIcon />} */}
      </div>
    </SidebarProvider>
  );
}
