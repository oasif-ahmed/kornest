import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { useProfile } from "@/hooks/useProfile";
import { useAuth } from "@/hooks/useAuth";
import {
  useTeamMembers,
  useTeamInvites,
  useSendInvite,
  useCancelInvite,
} from "@/hooks/useTeam";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { motion } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { authFetch } from "@/lib/api";
import {
  Settings as SettingsIcon,
  User,
  Bell,
  Shield,
  Palette,
  Globe,
  Camera,
  Mail,
  Lock,
  Smartphone,
  Moon,
  Sun,
  Monitor,
  Volume2,
  MessageSquare,
  Calendar,
  Save,
  LogOut,
  Trash2,
  Link,
  CheckCircle,
  XCircle,
  ExternalLink,
  Loader2,
  Building2,
  Users,
  UserPlus,
  Key,
  QrCode,
  Copy,
  Check,
  CreditCard,
  AtSign,
  MapPin,
  UserCircle,
  ScrollText,
  ChevronLeft,
  ChevronRight,
  Megaphone,
} from "lucide-react";
import { BillingSettings } from "@/components/settings/BillingSettings";
import { cn } from "@/lib/utils";
import { DevRestartSetupPanel } from "@/components/onboarding/DevRestartSetupPanel";
import {
  applyTheme,
  getThemePreference,
  type ThemePreference,
} from "@/lib/theme";
import {
  useOrgActivity,
  type OrgActivityActionFilter,
} from "@/hooks/useOrgActivity";
import { format } from "date-fns";

const SETTINGS_INPUT = "border-border/60 bg-muted/30";

const ACTIVITY_FILTERS: { value: OrgActivityActionFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "sprint", label: "Sprint" },
  { value: "task", label: "Task" },
  { value: "agile", label: "Agile" },
];

function summarizeActivityDetails(details: Record<string, unknown> | null | undefined): string {
  if (!details || typeof details !== "object") return "—";
  const parts: string[] = [];
  for (const [k, v] of Object.entries(details)) {
    if (v == null || v === "") continue;
    if (typeof v === "object") {
      parts.push(`${k}: ${JSON.stringify(v)}`);
    } else {
      parts.push(`${k}: ${String(v)}`);
    }
    if (parts.length >= 3) break;
  }
  return parts.length ? parts.join(" · ") : "—";
}

function OrgActivitySettingsPanel() {
  const [actionFilter, setActionFilter] = useState<OrgActivityActionFilter>("all");
  const [page, setPage] = useState(1);
  const limit = 25;
  const { data, isLoading, isError, error } = useOrgActivity({
    page,
    limit,
    action: actionFilter,
    enabled: true,
  });

  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <SettingsPanel>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
            <ScrollText size={18} className="text-primary" />
            Organization activity
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Audit trail for sprint, task, and agile admin actions
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ACTIVITY_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => {
                setActionFilter(f.value);
                setPage(1);
              }}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors",
                actionFilter === f.value
                  ? "border-primary/30 bg-primary/10 text-primary"
                  : "border-border/40 bg-muted/30 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Loading activity…
        </div>
      ) : isError ? (
        <p className="rounded-lg border border-rose-500/20 bg-rose-500/5 px-4 py-8 text-center text-sm text-rose-600">
          {error instanceof Error ? error.message : "Failed to load activity"}
        </p>
      ) : !data?.activity?.length ? (
        <p className="rounded-lg border border-dashed border-border/50 bg-muted/20 py-12 text-center text-sm text-muted-foreground">
          No activity logged yet for this filter.
        </p>
      ) : (
        <>
          <div className="overflow-hidden rounded-lg border border-border/40">
            <div className="hidden grid-cols-[140px_1fr_140px_1.4fr] gap-3 border-b border-border/40 bg-muted/30 px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:grid">
              <span>Time</span>
              <span>Actor</span>
              <span>Action</span>
              <span>Details</span>
            </div>
            <ul className="divide-y divide-border/30">
              {data.activity.map((row) => (
                <li
                  key={row.id}
                  className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[140px_1fr_140px_1.4fr] sm:items-start sm:gap-3"
                >
                  <span className="tabular-nums text-muted-foreground">
                    {row.createdAt
                      ? format(new Date(row.createdAt), "MMM d, HH:mm")
                      : "—"}
                  </span>
                  <span className="min-w-0 truncate font-medium text-foreground">
                    {row.actorName || row.actorEmail || "System"}
                  </span>
                  <span className="font-mono text-xs font-semibold text-primary">
                    {row.action}
                  </span>
                  <span className="min-w-0 truncate text-xs text-muted-foreground">
                    {summarizeActivityDetails(row.details)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {total} event{total === 1 ? "" : "s"} · page {page} of {totalPages}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={14} />
                Prev
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
                <ChevronRight size={14} />
              </Button>
            </div>
          </div>
        </>
      )}
    </SettingsPanel>
  );
}

function SettingsPanel({
  children,
  className,
  accent = "default",
}: {
  children: React.ReactNode;
  className?: string;
  accent?: "default" | "danger";
}) {
  return (
    <div
      className={cn(
        "ui-panel ui-panel-padding",
        accent === "danger" && "border-rose-500/20",
        className
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r",
          accent === "danger"
            ? "from-rose-500/50 via-rose-500/15 to-transparent"
            : "from-primary/40 via-violet-500/20 to-transparent"
        )}
      />
      <div className="relative">{children}</div>
    </div>
  );
}

function PasswordChangeIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 280 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-auto w-full max-w-[280px] lg:max-w-[320px]", className)}
      aria-hidden
    >
      <circle cx="140" cy="100" r="88" fill="hsl(var(--primary) / 0.06)" />
      <circle cx="140" cy="100" r="64" fill="hsl(var(--primary) / 0.04)" stroke="hsl(var(--border))" strokeWidth="1" strokeDasharray="4 4" />

      <rect x="72" y="72" width="136" height="96" rx="16" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1.5" />
      <path
        d="M92 72 V58 C92 42.536 104.536 30 120 30 H160 C175.464 30 188 42.536 188 58 V72"
        stroke="hsl(var(--primary))"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx="140" cy="118" r="14" fill="hsl(var(--primary) / 0.12)" stroke="hsl(var(--primary) / 0.45)" strokeWidth="2" />
      <circle cx="140" cy="118" r="6" fill="hsl(var(--primary))" />
      <rect x="96" y="140" width="88" height="12" rx="6" fill="hsl(var(--muted))" stroke="hsl(var(--border))" strokeWidth="1" />
      <rect x="102" y="143" width="18" height="6" rx="3" fill="hsl(var(--primary) / 0.55)" />
      <rect x="124" y="143" width="18" height="6" rx="3" fill="hsl(var(--primary) / 0.35)" />
      <rect x="146" y="143" width="18" height="6" rx="3" fill="hsl(var(--primary) / 0.2)" />
      <rect x="168" y="143" width="10" height="6" rx="3" fill="hsl(var(--muted-foreground) / 0.25)" />

      <rect x="16" y="48" width="48" height="36" rx="10" fill="hsl(var(--muted) / 0.55)" stroke="hsl(var(--border))" strokeWidth="1" />
      <circle cx="28" cy="66" r="4" fill="hsl(var(--muted-foreground) / 0.35)" />
      <rect x="38" y="64" width="18" height="4" rx="2" fill="hsl(var(--muted-foreground) / 0.25)" />
      <rect x="38" y="72" width="14" height="4" rx="2" fill="hsl(var(--muted-foreground) / 0.2)" />

      <rect x="216" y="40" width="48" height="48" rx="12" fill="hsl(var(--primary) / 0.1)" stroke="hsl(var(--primary) / 0.3)" strokeWidth="1.5" />
      <path
        d="M232 64 L240 72 L256 54"
        stroke="hsl(var(--primary))"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <path
        d="M24 120 L40 120 M240 108 L256 108"
        stroke="hsl(var(--primary))"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.35"
      />
    </svg>
  );
}

const SETTINGS_NAV = [
  { value: "profile", label: "Profile", icon: User, description: "Personal details & avatar" },
  // { value: "organization", label: "Organization", icon: Building2, description: "Team & workspace" },
  { value: "billing", label: "Billing", icon: CreditCard, description: "Plan & invoices" },
  { value: "security", label: "Security", icon: Key, description: "Password & 2FA" },
  { value: "notifications", label: "Notifications", icon: Bell, description: "Alerts & email" },
  { value: "appearance", label: "Appearance", icon: Palette, description: "Theme & locale" },
  { value: "privacy", label: "Privacy", icon: Shield, description: "Visibility & data" },
  {
    value: "activity",
    label: "Activity",
    icon: ScrollText,
    description: "Org audit log",
    adminOnly: true,
  },
  // { value: "integrations", label: "Integrations", icon: Link, description: "Connected apps" },
] as const;

export default function Settings() {
  const { toast } = useToast();
  const { user } = useAuth();
  const userId = user?.id;
  const isOrgAdmin = user?.role === "owner" || user?.role === "admin";
  const [searchParams, setSearchParams] = useSearchParams();

  const membersQuery = useTeamMembers(userId);
  const invitesQuery = useTeamInvites(userId);
  const sendInviteMutation = useSendInvite();
  const cancelInviteMutation = useCancelInvite();

  const teamMembers = Array.isArray(membersQuery.data)
    ? membersQuery.data
    : Array.isArray((membersQuery.data as any)?.members)
      ? (membersQuery.data as any).members
      : [];
  const pendingInvites = Array.isArray(invitesQuery.data)
    ? invitesQuery.data
    : Array.isArray((invitesQuery.data as any)?.invites)
      ? (invitesQuery.data as any).invites
      : [];

  const settingsNav = SETTINGS_NAV.filter(
    (item) => !("adminOnly" in item && item.adminOnly) || isOrgAdmin
  );

  const [activeTab, setActiveTab] = useState(() => {
    const tab = searchParams.get("tab") || "profile";
    if (tab === "activity" && !(user?.role === "owner" || user?.role === "admin")) {
      return "profile";
    }
    return tab;
  });
  const [theme, setTheme] = useState<ThemePreference>(() => getThemePreference());

  useEffect(() => {
    if (activeTab === "activity" && !isOrgAdmin) {
      setActiveTab("profile");
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set("tab", "profile");
        return next;
      });
    }
  }, [activeTab, isOrgAdmin, setSearchParams]);

  useEffect(() => {
    const syncTheme = () => setTheme(getThemePreference());
    syncTheme();

    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const onStorage = (e: StorageEvent) => {
      if (e.key === "theme") syncTheme();
    };
    window.addEventListener("storage", onStorage);

    return () => {
      observer.disconnect();
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const handleThemeChange = (preference: ThemePreference) => {
    applyTheme(preference);
    setTheme(preference);
  };

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab) setActiveTab(tab);
  }, [searchParams]);

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    if (tab === "profile") {
      searchParams.delete("tab");
      setSearchParams(searchParams, { replace: true });
    } else {
      setSearchParams({ tab }, { replace: true });
    }
  };
  const [avatarUrl, setAvatarUrl] = useState<string>("");
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast({
          title: "File too large",
          description: "Please select an image under 5MB",
          variant: "destructive",
        });
        return;
      }
      const reader = new FileReader();
      reader.onloadend = async () => {
        const newAvatarUrl = reader.result as string;
        setAvatarUrl(newAvatarUrl);

        // Sync with global profile hook for immediate Header update
        updateProfile({ ...profile, avatarUrl: newAvatarUrl });

        // PERSIST TO SERVER IMMEDIATELY
        try {
          await authFetch("/api/auth/profile", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...profile,
              avatarUrl: newAvatarUrl,
            }),
          });

          toast({
            title: "Avatar updated",
            description: "Your profile picture has been changed and saved",
          });
        } catch (err) {
          console.error("Failed to persist avatar:", err);
          toast({
            title: "Update failed",
            description: "Profile picture was updated locally but failed to save to cloud",
            variant: "destructive",
          });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Profile settings
  const { profile: globalProfile, updateProfile, revalidate: revalidateProfile } = useProfile();

  const [profile, setProfile] = useState(globalProfile);

  // Sync local profile state with global profile when it changes (e.g. after a refresh or update from another component)
  useEffect(() => {
    if (globalProfile) {
      setProfile(prev => ({
        ...prev,
        firstName: globalProfile.firstName,
        lastName: globalProfile.lastName,
        email: globalProfile.email,
        phone: globalProfile.phone,
        bio: globalProfile.bio,
        timezone: globalProfile.timezone,
      }));
      setAvatarUrl(globalProfile.avatarUrl);
    }
  }, [globalProfile]);

  // Notification settings
  const [notifications, setNotifications] = useState({
    emailNotifications: true,
    pushNotifications: true,
    soundEnabled: true,
    messageNotifications: true,
    meetingReminders: true,
    taskUpdates: true,
    weeklyDigest: false,
    leaveEmail: true,
    noticeDigestEmail: true,
  });

  // Privacy settings
  const [privacy, setPrivacy] = useState({
    profileVisible: true,
    showOnlineStatus: true,
    allowDirectMessages: true,
    twoFactorEnabled: false,
  });

  // Security & 2FA
  const [isSetup2FAOpen, setIsSetup2FAOpen] = useState(false);
  const [twoFactorMethod, setTwoFactorMethod] = useState<"email" | "authenticator">("email");
  const [twoFactorSetupData, setTwoFactorSetupData] = useState<{
    secret?: string;
    qrCodeUrl?: string;
    method: string;
  } | null>(null);
  const [verificationCode, setVerificationCode] = useState("");
  const [isVerifying2FA, setIsVerifying2FA] = useState(false);
  const [isDisabling2FA, setIsDisabling2FA] = useState(false);

  // Organization & Team
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "member">("member");
  const [copiedInviteLink, setCopiedInviteLink] = useState(false);

  useEffect(() => {
    fetchUserSecurityStatus();
    revalidateProfile(); // Centralized revalidation
    loadNotificationSettings();
  }, [revalidateProfile]);

  // Timezone detection is now handled by useProfile hook

  const loadNotificationSettings = () => {
    const cached = localStorage.getItem("notifications");
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        setNotifications(prev => ({ ...prev, ...parsed }));
      } catch (e) {
        console.error("Failed to parse cached notifications:", e);
      }
    }
  };

  // Removed loadProfileData as it's now handled by useProfile hook

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const handleChangePassword = async () => {
    if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
      toast({ variant: "destructive", title: "Missing fields", description: "Please fill in all password fields." });
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast({ variant: "destructive", title: "Passwords do not match", description: "New password and confirmation must match." });
      return;
    }
    const hasUpper = /[A-Z]/.test(passwordForm.newPassword);
    const hasLower = /[a-z]/.test(passwordForm.newPassword);
    if (passwordForm.newPassword.length < 6 || !hasUpper || !hasLower) {
      toast({
        variant: "destructive",
        title: "Weak password",
        description: "Password must be at least 6 characters and include both uppercase and lowercase letters (e.g. Oasif123).",
      });
      return;
    }

    setIsChangingPassword(true);
    try {
      const res = await authFetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to change password");
      }
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      toast({ title: "Password updated", description: "Your password has been changed successfully." });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Password change failed",
        description: error instanceof Error ? error.message : "Failed to change password",
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const fetchUserSecurityStatus = async () => {
    try {
      const response = await authFetch("/api/auth/me");
      const data = await response.json();
      if (data.twoFactorEnabled) {
        setPrivacy(prev => ({ ...prev, twoFactorEnabled: true }));
      }
    } catch (error) {
      console.error("Failed to fetch user status:", error);
    }
  };

  const handleSaveProfile = async () => {
    try {
      const response = await authFetch("/api/auth/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...profile,
          avatarUrl,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to save profile");
      }

      toast({
        title: "Profile updated",
        description: "Your changes have been saved successfully.",
      });

      // Update global profile hook to sync Header and other components
      updateProfile({ ...profile, avatarUrl });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to save profile. Please try again.",
      });
    }
  };

  const handleSaveNotifications = async () => {
    localStorage.setItem("notifications", JSON.stringify(notifications));
    try {
      await authFetch("/api/leave/notification-preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leaveEmail: notifications.leaveEmail,
          noticeDigestEmail: notifications.noticeDigestEmail,
        }),
      });
    } catch (error) {
      console.error("Failed to save leave notification preference:", error);
    }
    toast({
      title: "Notifications updated",
      description: "Your notification preferences have been saved.",
    });
  };

  // 2FA handlers
  const handleSetup2FA = async () => {
    try {
      const response = await authFetch("/api/auth/2fa/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ method: twoFactorMethod }),
      });

      const data = await response.json();
      setTwoFactorSetupData(data);

      if (twoFactorMethod === "email") {
        toast({
          title: "Code Sent",
          description: "A verification code has been sent to your email.",
        });
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to setup 2FA",
      });
    }
  };

  const handleVerify2FA = async () => {
    setIsVerifying2FA(true);
    try {
      const response = await authFetch(`/api/auth/2fa/verify?method=${twoFactorMethod}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: verificationCode }),
      });

      if (!response.ok) {
        throw new Error("Invalid code");
      }

      const data = await response.json();
      setPrivacy(prev => ({ ...prev, twoFactorEnabled: true }));
      setIsSetup2FAOpen(false);
      setTwoFactorSetupData(null);
      setVerificationCode("");

      toast({
        title: "2FA Enabled",
        description: "Two-factor authentication is now active.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Invalid verification code",
      });
    } finally {
      setIsVerifying2FA(false);
    }
  };

  const handleDisable2FA = async () => {
    setIsDisabling2FA(true);
    try {
      const response = await authFetch("/api/auth/2fa", { method: "DELETE" });
      if (response.ok) {
        setPrivacy(prev => ({ ...prev, twoFactorEnabled: false }));
        toast({
          title: "2FA Disabled",
          description: "Two-factor authentication has been disabled.",
        });
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to disable 2FA",
      });
    } finally {
      setIsDisabling2FA(false);
    }
  };

  // Invite handlers
  const handleSendInvite = async () => {
    if (!inviteEmail) return;

    try {
      await sendInviteMutation.mutateAsync({ email: inviteEmail, role: inviteRole });
      toast({
        title: "Invite Sent",
        description: `An invitation has been sent to ${inviteEmail}`,
      });
      setInviteEmail("");
      setIsInviteOpen(false);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to send invite",
      });
    }
  };

  const handleCancelInvite = async (inviteId: string) => {
    try {
      await cancelInviteMutation.mutateAsync(inviteId);
      toast({
        title: "Invite Cancelled",
        description: "The invitation has been cancelled.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to cancel invite",
      });
    }
  };

  const container = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const item = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 }
  };

  return (
    <MainLayout>
      <div className="ui-shell-page">
        <div className="ui-shell-bg" />

        <div className="ui-shell-inner pb-10 md:pb-12">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <h1 className="flex items-center gap-3 text-2xl font-extrabold tracking-tight text-foreground md:text-3xl">
              <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10">
                <SettingsIcon className="text-primary" size={20} />
              </div>
              Settings
            </h1>
            <p className="mt-1 text-muted-foreground">Manage your account, workspace, and preferences</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Tabs value={activeTab} onValueChange={handleTabChange}>
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-8">
                <aside className="w-full shrink-0 lg:w-56 xl:w-64">
                  <TabsList className="flex h-auto w-full gap-1 rounded-lg border border-border/40 bg-card/60 p-2 backdrop-blur-sm max-lg:flex-row max-lg:overflow-x-auto max-lg:[-ms-overflow-style:none] max-lg:[scrollbar-width:none] max-lg:[&::-webkit-scrollbar]:hidden lg:flex-col">
                    {settingsNav.map(({ value, label, icon: Icon, description }) => (
                      <TabsTrigger
                        key={value}
                        value={value}
                        className={cn(
                          "h-auto rounded-lg transition-all",
                          "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                          "data-[state=active]:border data-[state=active]:border-primary/20 data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none",
                          "max-lg:shrink-0 max-lg:flex-row max-lg:items-center max-lg:justify-center max-lg:gap-2 max-lg:px-3 max-lg:py-2",
                          "lg:w-full lg:justify-start lg:gap-3 lg:px-3 lg:py-2.5 lg:text-left"
                        )}
                      >
                        <Icon size={16} className="shrink-0" />
                        <span className="flex min-w-0 flex-col items-start gap-0.5 max-lg:flex-row max-lg:items-center">
                          <span className="text-sm font-bold leading-none max-lg:whitespace-nowrap">{label}</span>
                          <span className="hidden text-[10px] font-medium text-muted-foreground xl:inline">
                            {description}
                          </span>
                        </span>
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </aside>

                <div className="relative min-w-0 flex-1">
                  <div className="pointer-events-none absolute -inset-2 rounded-lg bg-[radial-gradient(ellipse_at_top_right,hsl(var(--primary)/0.05),transparent_55%)] lg:-inset-4" />
                  <div className="relative space-y-6 lg:space-y-7 [&_[role=tabpanel]]:mt-0">
                    <TabsContent value="profile">
                      <motion.div
                        variants={container}
                        initial="hidden"
                        animate="show"
                        className="space-y-6"
                      >
                        {/* Profile hero */}
                        <motion.div variants={item}>
                          <SettingsPanel className="overflow-visible p-0">
                            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_0%_0%,hsl(var(--primary)/0.12),transparent_55%)]" />
                            <div className="relative flex flex-col gap-6 p-6 md:p-8 lg:flex-row lg:items-center lg:justify-between">
                              <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
                                <input
                                  ref={avatarInputRef}
                                  type="file"
                                  accept="image/*"
                                  onChange={handleAvatarChange}
                                  className="hidden"
                                />
                                <div className="relative shrink-0">
                                  <div className="absolute -inset-1 rounded-lg bg-gradient-to-br from-primary/40 via-violet-500/20 to-transparent opacity-80 blur-sm" />
                                  <Avatar className="relative size-28 ring-4 ring-card md:size-32">
                                    <AvatarImage src={avatarUrl} className="object-cover" />
                                    <AvatarFallback className="bg-primary text-3xl font-bold text-primary-foreground">
                                      {(profile.firstName?.[0] || "") + (profile.lastName?.[0] || "") || "U"}
                                    </AvatarFallback>
                                  </Avatar>
                                  <button
                                    type="button"
                                    onClick={() => avatarInputRef.current?.click()}
                                    className="absolute bottom-1 right-1 flex size-9 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105"
                                    title="Change avatar"
                                  >
                                    <Camera size={16} />
                                  </button>
                                </div>

                                <div className="min-w-0 text-center sm:text-left">
                                  <p className="text-sm font-semibold uppercase tracking-wider text-primary">
                                    Your profile
                                  </p>
                                  <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-foreground md:text-3xl">
                                    {profile.firstName} {profile.lastName}
                                  </h2>
                                  <p className="mt-1 flex items-center justify-center gap-1.5 text-sm text-muted-foreground sm:justify-start">
                                    <Mail size={14} className="shrink-0 text-primary/70" />
                                    <span className="truncate">{profile.email}</span>
                                  </p>
                                </div>
                              </div>

                              <Button
                                variant="outline"
                                className="h-11 shrink-0 border-border/60 bg-card/80 px-5 text-sm font-semibold shadow-sm backdrop-blur-sm hover:bg-muted/50"
                                onClick={() => avatarInputRef.current?.click()}
                              >
                                <Camera size={16} className="mr-2" />
                                Change photo
                              </Button>
                            </div>
                          </SettingsPanel>
                        </motion.div>

                        {/* Form sections */}
                        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-stretch">
                          <motion.div variants={item} className="h-full">
                            <SettingsPanel className="flex h-full flex-col">
                              <div className="mb-6 flex min-h-[4.5rem] items-start gap-3">
                                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary/15 to-violet-500/10 text-primary">
                                  <UserCircle size={20} />
                                </div>
                                <div>
                                  <h3 className="text-base font-bold text-foreground">Identity</h3>
                                  <p className="text-sm text-muted-foreground">How your name appears across the workspace</p>
                                </div>
                              </div>

                              <div className="space-y-4">
                                <div className="space-y-2">
                                  <Label className="text-muted-foreground">First Name</Label>
                                  <Input
                                    value={profile.firstName}
                                    onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                                    className={SETTINGS_INPUT}
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label className="text-muted-foreground">Last Name</Label>
                                  <Input
                                    value={profile.lastName}
                                    onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
                                    className={SETTINGS_INPUT}
                                  />
                                </div>
                              </div>
                            </SettingsPanel>
                          </motion.div>

                          <motion.div variants={item} className="h-full">
                            <SettingsPanel className="flex h-full flex-col">
                              <div className="mb-8 flex min-h-[4.5rem] items-start gap-3">
                                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary/15 to-violet-500/10 text-primary">
                                  <AtSign size={20} />
                                </div>
                                <div>
                                  <h3 className="text-base font-bold text-foreground">Contact</h3>
                                  <p className="text-sm text-muted-foreground">Reach you for updates and notifications</p>
                                </div>
                              </div>

                              <div className="space-y-4">
                                <div className="space-y-2 pt-0.5">
                                  <Label className="text-muted-foreground flex items-center gap-2">
                                    <Mail size={14} />
                                    Email
                                  </Label>
                                  <Input
                                    type="email"
                                    value={profile.email}
                                    onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                                    className={cn(SETTINGS_INPUT, "cursor-not-allowed opacity-70")}
                                    disabled
                                  />
                                </div>
                                <div className="space-y-2 pt-3">
                                  <Label className="text-muted-foreground flex items-center gap-2">
                                    <Smartphone size={14} />
                                    Phone
                                  </Label>
                                  <Input
                                    value={profile.phone}
                                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                                    className={SETTINGS_INPUT}
                                  />
                                </div>
                              </div>
                            </SettingsPanel>
                          </motion.div>
                        </div>

                        <motion.div variants={item}>
                          <SettingsPanel>
                            <div className="mb-6 flex items-start gap-3">
                              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary/15 to-violet-500/10 text-primary">
                                <MapPin size={20} />
                              </div>
                              <div>
                                <h3 className="text-base font-bold text-foreground">About & region</h3>
                                <p className="text-sm text-muted-foreground">Bio and timezone for summaries and scheduling</p>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                              <div className="space-y-2 md:col-span-2">
                                <Label className="text-muted-foreground">Bio</Label>
                                <textarea
                                  value={profile.bio}
                                  onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                                  rows={3}
                                  placeholder="Tell us about yourself..."
                                  className="w-full resize-none rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                                />
                              </div>

                              <div className="space-y-2 md:col-span-2">
                                <Label className="text-muted-foreground flex items-center gap-2">
                                  <Globe size={14} />
                                  Timezone
                                </Label>
                                <Select
                                  value={profile.timezone}
                                  onValueChange={(value) => setProfile({ ...profile, timezone: value })}
                                >
                                  <SelectTrigger className={SETTINGS_INPUT}>
                                    <SelectValue placeholder="Select timezone" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="UTC">UTC (Coordinated Universal Time)</SelectItem>
                                    <SelectItem value="Asia/Dubai">Dubai (GST)</SelectItem>
                                    <SelectItem value="Asia/Riyadh">Riyadh (AST)</SelectItem>
                                    <SelectItem value="Asia/Dhaka">Dhaka (BST)</SelectItem>
                                    <SelectItem value="Asia/Kolkata">Kolkata (IST)</SelectItem>
                                    <SelectItem value="Asia/Singapore">Singapore (SGT)</SelectItem>
                                    <SelectItem value="Asia/Tokyo">Tokyo (JST)</SelectItem>
                                    <SelectItem value="Europe/London">London (GMT/BST)</SelectItem>
                                    <SelectItem value="Europe/Paris">Paris (CET/CEST)</SelectItem>
                                    <SelectItem value="Europe/Berlin">Berlin (CET/CEST)</SelectItem>
                                    <SelectItem value="Europe/Cairo">Cairo (EET/EEST)</SelectItem>
                                    <SelectItem value="America/New_York">New York (EST/EDT)</SelectItem>
                                    <SelectItem value="America/Chicago">Chicago (CST/CDT)</SelectItem>
                                    <SelectItem value="America/Los_Angeles">Los Angeles (PST/PDT)</SelectItem>
                                    <SelectItem value="Australia/Sydney">Sydney (AEST/AEDT)</SelectItem>
                                    <SelectItem value="Africa/Cairo">Africa/Cairo</SelectItem>
                                    <SelectItem value="Africa/Lagos">Africa/Lagos</SelectItem>
                                  </SelectContent>
                                </Select>
                                <p className="mt-1 text-sm text-muted-foreground">
                                  This timezone determines when you receive your daily task summary emails (at 08:00 AM local time).
                                </p>
                              </div>
                            </div>
                            <div className="mt-6 flex justify-end">
                              <Button onClick={handleSaveProfile}>
                                <Save size={16} className="mr-2" />
                                Save Changes
                              </Button>
                            </div>
                          </SettingsPanel>
                        </motion.div>

                        <motion.div variants={item}>
                          <DevRestartSetupPanel />
                        </motion.div>
                      </motion.div>
                    </TabsContent>

                    {/* Organization Tab */}
                    <TabsContent value="organization">
                      <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
                        {/* Team Members */}
                        <motion.div variants={item}>
                          <SettingsPanel>
                            <div className="flex items-center justify-between mb-6">
                              <h3 className="font-semibold text-foreground flex items-center gap-2">
                                <Users size={18} className="text-primary" />
                                Team Members
                              </h3>
                              <Button
                                onClick={() => setIsInviteOpen(true)}
                              >
                                <UserPlus size={16} className="mr-2" />
                                Invite Member
                              </Button>
                            </div>

                            <div className="space-y-3">
                              {teamMembers.length === 0 ? (
                                <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-border/50 bg-muted/20 py-12 text-muted-foreground">
                                  <div className="mb-4 flex size-14 items-center justify-center rounded-lg bg-muted/60">
                                    <Users size={28} className="opacity-40" />
                                  </div>
                                  <p className="font-semibold text-foreground">No team members yet</p>
                                  <p className="mt-1 text-sm">Invite people to join your organization</p>
                                </div>
                              ) : (
                                teamMembers.map((member) => (
                                  <div
                                    key={member.id}
                                    className="flex items-center justify-between rounded-lg border border-border/40 bg-muted/20 p-4 transition-colors hover:bg-muted/40"
                                  >
                                    <div className="flex items-center gap-3">
                                      <Avatar className="w-10 h-10">
                                        <AvatarFallback className="bg-primary text-primary-foreground">
                                          {member.firstName[0]}{member.lastName[0]}
                                        </AvatarFallback>
                                      </Avatar>
                                      <div>
                                        <p className="font-medium text-foreground">
                                          {member.firstName} {member.lastName}
                                        </p>
                                        <p className="text-sm text-muted-foreground">
                                          {member.email}
                                        </p>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <Badge
                                        variant={member.role === "owner" ? "default" : "secondary"}
                                        className={member.role === "owner" ? "bg-gradient-to-r from-amber-500 to-orange-500" : ""}
                                      >
                                        {member.role}
                                      </Badge>
                                      {member.emailVerified ? (
                                        <CheckCircle size={16} className="text-green-500" />
                                      ) : (
                                        <XCircle size={16} className="text-amber-500" />
                                      )}
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>
                          </SettingsPanel>
                        </motion.div>

                        {/* Pending Invitations */}
                        {pendingInvites.length > 0 && (
                          <motion.div variants={item}>
                            <SettingsPanel>
                              <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
                                <Mail size={18} className="text-amber-500" />
                                Pending Invitations
                              </h3>

                              <div className="space-y-3">
                                {pendingInvites.map((invite) => (
                                  <div
                                    key={invite.id}
                                    className="flex items-center justify-between rounded-lg border border-amber-500/20 bg-amber-500/5 p-4"
                                  >
                                    <div>
                                      <p className="font-medium text-foreground">
                                        {invite.email}
                                      </p>
                                      <p className="text-sm text-muted-foreground">
                                        Expires: {new Date(invite.expiresAt).toLocaleDateString()}
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <Badge variant="secondary">{invite.role}</Badge>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleCancelInvite(invite.id)}
                                        className="text-red-500 hover:text-red-600"
                                      >
                                        Cancel
                                      </Button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </SettingsPanel>
                          </motion.div>
                        )}

                        {/* Organization Settings */}
                        <motion.div variants={item}>
                          <SettingsPanel>
                            <h3 className="mb-6 flex items-center gap-2 text-base font-bold text-foreground">
                              <Building2 size={18} className="text-primary" />
                              Organization Info
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label className="text-muted-foreground">Organization Name</Label>
                                <Input
                                  value="My Organization"
                                  readOnly
                                  className={cn(SETTINGS_INPUT, "cursor-default opacity-80")}
                                />
                              </div>
                              <div className="space-y-2">
                                <Label className="text-muted-foreground">Organization ID</Label>
                                <Input
                                  value="org_abc123"
                                  readOnly
                                  className={cn(SETTINGS_INPUT, "cursor-default font-mono opacity-80")}
                                />
                              </div>
                            </div>
                          </SettingsPanel>
                        </motion.div>
                      </motion.div>
                    </TabsContent>

                    {/* Security Tab */}
                    <TabsContent value="security">
                      <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
                        {/* Two-Factor Authentication */}
                        <motion.div variants={item}>
                          <SettingsPanel>
                            <h3 className="mb-6 flex items-center gap-2 text-base font-bold text-foreground">
                              <Shield size={18} className="text-primary" />
                              Two-Factor Authentication
                            </h3>

                            {privacy.twoFactorEnabled ? (
                              <div className="space-y-4">
                                <div className="flex flex-col gap-4 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-5 sm:flex-row sm:items-center sm:justify-between">
                                  <div className="flex items-center gap-3">
                                    <CheckCircle className="text-green-500" size={24} />
                                    <div>
                                      <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                                        2FA is Enabled
                                      </p>
                                      <p className="text-sm text-emerald-600/90 dark:text-emerald-500/90">
                                        Your account is protected with two-factor authentication
                                      </p>
                                    </div>
                                  </div>
                                  <Button
                                    variant="outline"
                                    onClick={handleDisable2FA}
                                    disabled={isDisabling2FA}
                                    className="border-red-300 text-red-600 hover:bg-red-50"
                                  >
                                    {isDisabling2FA ? (
                                      <Loader2 size={16} className="animate-spin" />
                                    ) : (
                                      "Disable 2FA"
                                    )}
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-4">
                                <p className="text-muted-foreground">
                                  Add an extra layer of security to your account by enabling two-factor authentication.
                                </p>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                  <div
                                    onClick={() => {
                                      setTwoFactorMethod("email");
                                      setIsSetup2FAOpen(true);
                                    }}
                                    className="flex cursor-pointer flex-col rounded-lg border-2 border-border/40 bg-muted/20 p-5 transition-all hover:border-primary/30 hover:bg-primary/5"
                                  >
                                    <div className="mb-3 flex items-center gap-3">
                                      <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                        <Mail size={20} />
                                      </div>
                                      <h4 className="font-semibold text-foreground">
                                        Email Verification
                                      </h4>
                                    </div>
                                    <p className="text-sm text-muted-foreground">
                                      Receive a code via email when you sign in
                                    </p>
                                  </div>

                                  <div
                                    onClick={() => {
                                      setTwoFactorMethod("authenticator");
                                      setIsSetup2FAOpen(true);
                                    }}
                                    className="flex cursor-pointer flex-col rounded-lg border-2 border-border/40 bg-muted/20 p-5 transition-all hover:border-primary/30 hover:bg-primary/5"
                                  >
                                    <div className="mb-3 flex items-center gap-3">
                                      <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                        <QrCode size={20} />
                                      </div>
                                      <h4 className="font-semibold text-foreground">
                                        Authenticator App
                                      </h4>
                                    </div>
                                    <p className="text-sm text-muted-foreground">
                                      Use Google Authenticator or similar app
                                    </p>
                                  </div>
                                </div>
                              </div>
                            )}
                          </SettingsPanel>
                        </motion.div>

                        {/* Password Change */}
                        <motion.div variants={item}>
                          <SettingsPanel>
                            <h3 className="mb-6 flex items-center gap-2 text-base font-bold text-foreground">
                              <Lock size={18} className="text-primary" />
                              Change Password
                            </h3>
                            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-10">
                              <div className="max-w-md space-y-4">
                                <div className="space-y-2">
                                  <Label className="text-muted-foreground">Current Password</Label>
                                  <Input
                                    type="password"
                                    className={SETTINGS_INPUT}
                                    placeholder="••••••••"
                                    value={passwordForm.currentPassword}
                                    onChange={(e) => setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))}
                                    disabled={isChangingPassword}
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label className="text-muted-foreground">New Password</Label>
                                  <Input
                                    type="password"
                                    className={SETTINGS_INPUT}
                                    placeholder="e.g. Oasif123"
                                    value={passwordForm.newPassword}
                                    onChange={(e) => setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))}
                                    minLength={6}
                                    disabled={isChangingPassword}
                                  />
                                  <p className="text-xs text-muted-foreground">Must include uppercase + lowercase letters.</p>
                                </div>
                                <div className="space-y-2">
                                  <Label className="text-muted-foreground">Confirm New Password</Label>
                                  <Input
                                    type="password"
                                    className={SETTINGS_INPUT}
                                    placeholder="••••••••"
                                    value={passwordForm.confirmPassword}
                                    onChange={(e) => setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                                    disabled={isChangingPassword}
                                  />
                                </div>
                                <Button onClick={handleChangePassword} disabled={isChangingPassword}>
                                  {isChangingPassword ? <Loader2 size={16} className="mr-2 animate-spin" /> : null}
                                  Update Password
                                </Button>
                              </div>

                              <div className="relative flex items-center justify-center lg:justify-end">
                                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,hsl(var(--primary)/0.12),transparent_70%)]" />
                                <PasswordChangeIllustration className="relative opacity-95" />
                              </div>
                            </div>
                          </SettingsPanel>
                        </motion.div>

                        {/* Active Sessions */}
                        <motion.div variants={item}>
                          <SettingsPanel>
                            <h3 className="mb-6 flex items-center gap-2 text-base font-bold text-foreground">
                              <Smartphone size={18} className="text-primary" />
                              Active Sessions
                            </h3>
                            <div className="space-y-3">
                              <div className="flex items-center justify-between rounded-lg border border-border/40 bg-muted/20 p-4">
                                <div className="flex items-center gap-3">
                                  <Monitor size={20} className="text-muted-foreground" />
                                  <div>
                                    <p className="font-medium text-foreground">
                                      Current Device
                                    </p>
                                    <p className="text-sm text-muted-foreground">
                                      macOS - Chrome
                                    </p>
                                  </div>
                                </div>
                                <Badge className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                                  Active
                                </Badge>
                              </div>
                            </div>
                            <Button
                              variant="outline"
                              className="mt-4 text-red-600 border-red-300 hover:bg-red-50"
                            >
                              <LogOut size={16} className="mr-2" />
                              Sign out all other devices
                            </Button>
                          </SettingsPanel>
                        </motion.div>
                      </motion.div>
                    </TabsContent>

                    {/* Notifications Tab */}
                    <TabsContent value="notifications">
                      <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
                        <motion.div variants={item}>
                          <SettingsPanel>
                            <h3 className="mb-6 flex items-center gap-2 text-base font-bold text-foreground">
                              <Bell size={18} className="text-primary" />
                              Notification Preferences
                            </h3>
                            <div className="space-y-3">
                              <SettingRow
                                icon={<Mail size={18} />}
                                title="Email Notifications"
                                description="Receive email notifications for important updates"
                                checked={notifications.emailNotifications}
                                onChange={(checked) => setNotifications({ ...notifications, emailNotifications: checked })}
                              />
                              <SettingRow
                                icon={<Smartphone size={18} />}
                                title="Push Notifications"
                                description="Receive push notifications on your devices"
                                checked={notifications.pushNotifications}
                                onChange={(checked) => setNotifications({ ...notifications, pushNotifications: checked })}
                              />
                              <SettingRow
                                icon={<Volume2 size={18} />}
                                title="Sound Effects"
                                description="Play sounds for notifications and alerts"
                                checked={notifications.soundEnabled}
                                onChange={(checked) => setNotifications({ ...notifications, soundEnabled: checked })}
                              />
                              <SettingRow
                                icon={<MessageSquare size={18} />}
                                title="Message Notifications"
                                description="Get notified when you receive new messages"
                                checked={notifications.messageNotifications}
                                onChange={(checked) => setNotifications({ ...notifications, messageNotifications: checked })}
                              />
                              <SettingRow
                                icon={<Calendar size={18} />}
                                title="Meeting Reminders"
                                description="Receive reminders before scheduled meetings"
                                checked={notifications.meetingReminders}
                                onChange={(checked) => setNotifications({ ...notifications, meetingReminders: checked })}
                              />
                              <SettingRow
                                icon={<Mail size={18} />}
                                title="Leave Email Alerts"
                                description="Email when leave is submitted, approved, rejected, or cancelled"
                                checked={notifications.leaveEmail}
                                onChange={(checked) => setNotifications({ ...notifications, leaveEmail: checked })}
                              />
                              <SettingRow
                                icon={<Megaphone size={18} />}
                                title="Notice Digest Email"
                                description="Weekly summary of unread notices from the noticeboard"
                                checked={notifications.noticeDigestEmail}
                                onChange={(checked) =>
                                  setNotifications({ ...notifications, noticeDigestEmail: checked })
                                }
                              />
                            </div>
                            <div className="flex justify-end mt-6 pt-6 border-t border-border/40">
                              <Button
                                onClick={handleSaveNotifications}
                              >
                                <Save size={16} className="mr-2" />
                                Save Preferences
                              </Button>
                            </div>
                          </SettingsPanel>
                        </motion.div>
                      </motion.div>
                    </TabsContent>

                    {/* Appearance Tab */}
                    <TabsContent value="appearance">
                      <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
                        <motion.div variants={item}>
                          <SettingsPanel>
                            <h3 className="mb-6 flex items-center gap-2 text-base font-bold text-foreground">
                              <Palette size={18} className="text-primary" />
                              Theme Settings
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                              <ThemeCard
                                icon={<Sun size={24} />}
                                title="Light"
                                description="Clean and bright interface"
                                selected={theme === "light"}
                                onClick={() => handleThemeChange("light")}
                              />
                              <ThemeCard
                                icon={<Moon size={24} />}
                                title="Dark"
                                description="Easy on the eyes"
                                selected={theme === "dark"}
                                onClick={() => handleThemeChange("dark")}
                              />
                              <ThemeCard
                                icon={<Monitor size={24} />}
                                title="System"
                                description="Match system preference"
                                selected={theme === "system"}
                                onClick={() => handleThemeChange("system")}
                              />
                            </div>
                          </SettingsPanel>
                        </motion.div>

                        <motion.div variants={item}>
                          <SettingsPanel>
                            <h3 className="mb-6 flex items-center gap-2 text-base font-bold text-foreground">
                              <Globe size={18} className="text-primary" />
                              Language & Region
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label className="text-muted-foreground">Language</Label>
                                <select title="Select language" className="h-11 w-full rounded-lg border border-border/60 bg-muted/30 px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary">
                                  <option value="en">English</option>
                                  <option value="ar">العربية</option>
                                  <option value="fr">Français</option>
                                </select>
                              </div>
                              <div className="space-y-2">
                                <Label className="text-muted-foreground">Timezone</Label>
                                <select title="Select timezone" className="h-11 w-full rounded-lg border border-border/60 bg-muted/30 px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary">
                                  <option value="Africa/Cairo">(GMT+02:00) Cairo</option>
                                  <option value="UTC">(GMT+00:00) UTC</option>
                                  <option value="America/New_York">(GMT-05:00) New York</option>
                                </select>
                              </div>
                            </div>
                          </SettingsPanel>
                        </motion.div>
                      </motion.div>
                    </TabsContent>

                    {/* Privacy Tab */}
                    <TabsContent value="privacy">
                      <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
                        <motion.div variants={item}>
                          <SettingsPanel>
                            <h3 className="mb-6 flex items-center gap-2 text-base font-bold text-foreground">
                              <Shield size={18} className="text-primary" />
                              Privacy Settings
                            </h3>
                            <div className="space-y-3">
                              <SettingRow
                                icon={<User size={18} />}
                                title="Profile Visibility"
                                description="Make your profile visible to other team members"
                                checked={privacy.profileVisible}
                                onChange={(checked) => setPrivacy({ ...privacy, profileVisible: checked })}
                              />
                              <SettingRow
                                icon={<Globe size={18} />}
                                title="Online Status"
                                description="Show when you're online to team members"
                                checked={privacy.showOnlineStatus}
                                onChange={(checked) => setPrivacy({ ...privacy, showOnlineStatus: checked })}
                              />
                              <SettingRow
                                icon={<MessageSquare size={18} />}
                                title="Direct Messages"
                                description="Allow team members to send you direct messages"
                                checked={privacy.allowDirectMessages}
                                onChange={(checked) => setPrivacy({ ...privacy, allowDirectMessages: checked })}
                              />
                              <SettingRow
                                icon={<Lock size={18} />}
                                title="Two-Factor Authentication"
                                description="Add an extra layer of security to your account"
                                checked={privacy.twoFactorEnabled}
                                onChange={(checked) => setPrivacy({ ...privacy, twoFactorEnabled: checked })}
                              />
                            </div>
                          </SettingsPanel>
                        </motion.div>

                        <motion.div variants={item}>
                          <SettingsPanel accent="danger">
                            <h3 className="mb-6 flex items-center gap-2 text-base font-extrabold text-rose-600 dark:text-rose-400">
                              <Trash2 size={18} />
                              Danger Zone
                            </h3>
                            <div className="space-y-4">
                              <div className="flex flex-col gap-4 rounded-lg border border-border/40 bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                  <p className="font-semibold text-foreground">Sign Out Everywhere</p>
                                  <p className="text-sm text-muted-foreground">Sign out from all devices</p>
                                </div>
                                <Button variant="outline" className="shrink-0 border-rose-300 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30">
                                  <LogOut size={16} className="mr-2" />
                                  Sign Out All
                                </Button>
                              </div>
                              <div className="flex flex-col gap-4 rounded-lg border border-rose-500/20 bg-rose-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                  <p className="font-medium text-foreground">Delete Account</p>
                                  <p className="text-sm text-muted-foreground">Permanently delete your account and all data</p>
                                </div>
                                <Button variant="destructive">
                                  <Trash2 size={16} className="mr-2" />
                                  Delete Account
                                </Button>
                              </div>
                            </div>
                          </SettingsPanel>
                        </motion.div>
                      </motion.div>
                    </TabsContent>

                    {/* Integrations Tab */}
                    <TabsContent value="billing">
                      <BillingSettings />
                    </TabsContent>

                    {isOrgAdmin && (
                      <TabsContent value="activity">
                        <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
                          <motion.div variants={item}>
                            <OrgActivitySettingsPanel />
                          </motion.div>
                        </motion.div>
                      </TabsContent>
                    )}

                    <TabsContent value="integrations">
                      <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
                        <motion.div variants={item}>
                          <SettingsPanel>
                            <h3 className="mb-6 flex items-center gap-2 text-base font-bold text-foreground">
                              <Link size={18} className="text-primary" />
                              Integrations
                            </h3>
                            <p className="text-sm text-muted-foreground mb-4">
                              Coming soon: Slack, Zoom, and more third-party connectors.
                            </p>
                            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                              {["Slack", "Zoom", "Microsoft Teams", "Jira"].map((name) => (
                                <div
                                  key={name}
                                  className="rounded-lg border border-dashed border-border/50 bg-muted/20 p-5 text-center opacity-60 transition-opacity hover:opacity-80"
                                >
                                  <div className="mx-auto mb-3 flex size-10 items-center justify-center rounded-lg bg-muted/60">
                                    <Link size={16} className="text-muted-foreground" />
                                  </div>
                                  <p className="text-sm font-semibold text-foreground">{name}</p>
                                  <span className="mt-1 inline-block rounded-full border border-border/40 bg-card px-2.5 py-0.5 text-sm font-bold uppercase tracking-wider text-muted-foreground">
                                    Coming Soon
                                  </span>
                                </div>
                              ))}
                            </div>
                          </SettingsPanel>
                        </motion.div>
                      </motion.div>
                    </TabsContent>
                  </div>
                </div>
              </div>
            </Tabs>
          </motion.div>
        </div>
      </div>

      {/* Invite Member Dialog */}
      <Dialog open={isInviteOpen} onOpenChange={setIsInviteOpen}>
        <DialogContent className="border-border/40 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="text-primary" size={20} />
              Invite Team Member
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label className="text-muted-foreground">Email Address</Label>
              <Input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="colleague@example.com"
                className="mt-1"
              />
            </div>
            <div>
              <Label className="text-muted-foreground">Role</Label>
              <Select value={inviteRole} onValueChange={(v: "admin" | "member") => setInviteRole(v)}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="member">Member</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
              <p className="mt-1 text-sm text-muted-foreground">
                Admins can invite members and manage organization settings
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsInviteOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSendInvite}
              disabled={!inviteEmail || sendInviteMutation.isPending}
            >
              {sendInviteMutation.isPending ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <>
                  <Mail size={16} className="mr-2" />
                  Send Invite
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 2FA Setup Dialog */}
      <Dialog open={isSetup2FAOpen} onOpenChange={setIsSetup2FAOpen}>
        <DialogContent className="border-border/40 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {twoFactorMethod === "email" ? (
                <Mail className="text-primary" size={20} />
              ) : (
                <QrCode className="text-primary" size={20} />
              )}
              Setup Two-Factor Authentication
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {twoFactorMethod === "authenticator" && !twoFactorSetupData && (
              <div className="text-center">
                <Button
                  onClick={handleSetup2FA}
                >
                  Generate QR Code
                </Button>
              </div>
            )}

            {twoFactorMethod === "email" && !twoFactorSetupData && (
              <div className="text-center">
                <p className="text-muted-foreground mb-4">
                  We'll send a verification code to your email address.
                </p>
                <Button
                  onClick={handleSetup2FA}
                >
                  Send Verification Code
                </Button>
              </div>
            )}

            {twoFactorSetupData && twoFactorMethod === "authenticator" && (
              <div className="space-y-4">
                {twoFactorSetupData.qrCodeUrl && (
                  <div className="flex justify-center">
                    <div className="p-4 bg-white rounded-lg">
                      <img
                        src={twoFactorSetupData.qrCodeUrl}
                        alt="2FA QR Code"
                        className="w-48 h-48"
                      />
                    </div>
                  </div>
                )}
                {twoFactorSetupData.secret && (
                  <div className="p-3 bg-muted rounded-lg">
                    <p className="text-sm text-muted-foreground mb-1">
                      Manual entry code:
                    </p>
                    <div className="flex items-center justify-between gap-2">
                      <code className="font-mono text-sm text-foreground">
                        {twoFactorSetupData.secret}
                      </code>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          navigator.clipboard.writeText(twoFactorSetupData.secret || "");
                          setCopiedInviteLink(true);
                          setTimeout(() => setCopiedInviteLink(false), 2000);
                        }}
                      >
                        {copiedInviteLink ? <Check size={14} /> : <Copy size={14} />}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {twoFactorSetupData && (
              <div>
                <Label className="text-muted-foreground">
                  Verification Code
                </Label>
                <Input
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value)}
                  placeholder="Enter 6-digit code"
                  maxLength={6}
                  className="mt-1 text-center font-mono text-lg tracking-widest"
                />
              </div>
            )}
          </div>
          {twoFactorSetupData && (
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setIsSetup2FAOpen(false);
                  setTwoFactorSetupData(null);
                  setVerificationCode("");
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={handleVerify2FA}
                disabled={verificationCode.length !== 6 || isVerifying2FA}
              >
                {isVerifying2FA ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  "Verify & Enable"
                )}
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}

// Setting Row Component
function SettingRow({
  icon,
  title,
  description,
  checked,
  onChange
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-border/40 bg-muted/20 px-4 py-3.5 transition-colors hover:bg-muted/30">
      <div className="flex min-w-0 items-center gap-4">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary/15 to-violet-500/10 text-primary">
          {icon}
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-foreground">{title}</p>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

// Theme Card Component
function ThemeCard({
  icon,
  title,
  description,
  selected,
  onClick
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-lg border-2 p-6 text-left transition-all",
        selected
          ? "border-primary bg-gradient-to-br from-primary/10 via-primary/5 to-transparent shadow-[0_4px_24px_hsl(var(--primary)/0.08)]"
          : "border-border/40 bg-muted/20 hover:border-primary/20 hover:bg-muted/30"
      )}
    >
      <div
        className={cn(
          "mb-4 flex size-12 items-center justify-center rounded-lg",
          selected ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20" : "bg-muted text-muted-foreground"
        )}
      >
        {icon}
      </div>
      <h4 className="font-bold text-foreground">{title}</h4>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </button>
  );
}
