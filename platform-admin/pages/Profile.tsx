import { useEffect, useState } from "react";
import { toast } from "sonner";
import { KeyRound, UserRound } from "lucide-react";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { authFetch } from "@/lib/api";
import { usePlatformAuth } from "@/hooks/usePlatformAuth";
import { Badge } from "@ui/badge";
import { Button } from "@ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@ui/card";
import { Input } from "@ui/input";
import { Label } from "@ui/label";

const ROLE_LABELS = {
  owner: "Owner",
  admin: "Admin",
  viewer: "Viewer",
} as const;

function formatLastLogin(value?: string | null) {
  if (!value) return "Never";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function Profile() {
  const { user, refreshUser } = usePlatformAuth();
  const [firstName, setFirstName] = useState(user?.firstName ?? "");
  const [lastName, setLastName] = useState(user?.lastName ?? "");
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    setFirstName(user?.firstName ?? "");
    setLastName(user?.lastName ?? "");
  }, [user?.firstName, user?.lastName]);

  if (!user) return null;

  const profileDirty =
    firstName.trim() !== user.firstName || lastName.trim() !== user.lastName;

  const handleSaveProfile = async () => {
    if (!firstName.trim() || !lastName.trim()) {
      toast.error("First and last name are required");
      return;
    }

    setSavingProfile(true);
    try {
      const res = await authFetch("/api/platform/me", {
        method: "PATCH",
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Failed to update profile");
      await refreshUser();
      toast.success("Profile updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New password and confirmation do not match");
      return;
    }

    setSavingPassword(true);
    try {
      const res = await authFetch("/api/platform/admins/me/password", {
        method: "PATCH",
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Failed to change password");

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password changed");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to change password");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <>
      <AdminHeader title="Profile" />
      <main className="flex-1 overflow-y-auto p-8 space-y-8">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <UserRound size={24} className="text-primary" />
            Your account
          </h2>
          <p className="mt-1 max-w-2xl text-muted-foreground">
            View your platform admin details and change your password.
          </p>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <Card className="border-border shadow-sm">
            <CardHeader>
              <CardTitle>Personal info</CardTitle>
              <CardDescription>Name and account details for this admin login.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="firstName">First name</Label>
                  <Input
                    id="firstName"
                    value={firstName}
                    onChange={(event) => setFirstName(event.target.value)}
                    autoComplete="given-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">Last name</Label>
                  <Input
                    id="lastName"
                    value={lastName}
                    onChange={(event) => setLastName(event.target.value)}
                    autoComplete="family-name"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" value={user.email} disabled />
                <p className="text-xs text-muted-foreground">
                  Email is used for Platform Admin login and cannot be changed here.
                </p>
              </div>

              <div className="flex flex-wrap gap-3 rounded-lg border border-border bg-muted/30 p-4 text-sm">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Role
                  </p>
                  <Badge variant="outline" className="mt-1">
                    {ROLE_LABELS[user.role] ?? user.role}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Last login
                  </p>
                  <p className="mt-1 font-medium">{formatLastLogin(user.lastLoginAt)}</p>
                </div>
              </div>

              <Button
                onClick={handleSaveProfile}
                disabled={!profileDirty || savingProfile}
                type="button"
              >
                {savingProfile ? "Saving…" : "Save profile"}
              </Button>
            </CardContent>
          </Card>

          <Card className="border-border shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <KeyRound size={18} />
                Change password
              </CardTitle>
              <CardDescription>
                Use your current password, then set a new one (min. 8 characters).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="currentPassword">Current password</Label>
                <Input
                  id="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="newPassword">New password</Label>
                <Input
                  id="newPassword"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm new password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                />
              </div>
              <Button
                onClick={handleChangePassword}
                disabled={
                  savingPassword ||
                  !currentPassword ||
                  !newPassword ||
                  !confirmPassword
                }
                type="button"
              >
                {savingPassword ? "Updating…" : "Update password"}
              </Button>
            </CardContent>
          </Card>
        </div>
      </main>
    </>
  );
}
