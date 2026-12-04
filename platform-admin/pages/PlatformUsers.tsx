import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Copy, KeyRound, Plus, Shield, ShieldCheck, Users } from "lucide-react";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { authFetch } from "@/lib/api";
import { usePlatformAuth } from "@/hooks/usePlatformAuth";
import { BRAND_CONSOLE_NAME, BRAND_DOMAINS } from "@shared/brand";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@ui/card";
import { Button } from "@ui/button";
import { Badge } from "@ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@ui/dialog";
import { Input } from "@ui/input";
import { Label } from "@ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ui/select";
import { Skeleton } from "@ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ui/table";

type PlatformRole = "owner" | "admin" | "viewer";

interface PlatformAdminUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: PlatformRole;
  isActive?: boolean;
  lastLoginAt?: string | null;
}

interface CreatedCredentials {
  admin: PlatformAdminUser;
  temporaryPassword: string;
}

const ROLE_LABELS: Record<PlatformRole, string> = {
  owner: "Owner",
  admin: "Admin",
  viewer: "Viewer",
};

const ROLE_DESCRIPTIONS: Record<PlatformRole, string> = {
  owner: "Full access, including platform users",
  admin: "Full ops, no platform-user management",
  viewer: "Read-only dashboard access",
};

const initialForm = {
  firstName: "",
  lastName: "",
  email: "",
  role: "admin" as PlatformRole,
};

function formatLastLogin(value?: string | null) {
  if (!value) return "Never";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function roleBadgeClass(role: PlatformRole) {
  if (role === "owner") return "border-primary/30 bg-primary/10 text-primary";
  if (role === "admin") return "border-emerald-500/30 bg-emerald-500/10 text-emerald-600";
  return "border-muted-foreground/30 bg-muted text-muted-foreground";
}

export default function PlatformUsers() {
  const { user } = usePlatformAuth();
  const queryClient = useQueryClient();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [credentialsOpen, setCredentialsOpen] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [createdCredentials, setCreatedCredentials] = useState<CreatedCredentials | null>(null);
  const [copied, setCopied] = useState(false);

  const canManage = user?.role === "owner" || user?.role == null;

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["platform-admins"],
    queryFn: async (): Promise<{ admins: PlatformAdminUser[] }> => {
      const res = await authFetch("/api/platform/admins");
      if (!res.ok) throw new Error("Failed to load platform users");
      return res.json();
    },
  });

  const admins = data?.admins ?? [];
  const activeCount = admins.filter((admin) => admin.isActive !== false).length;
  const ownerCount = admins.filter((admin) => admin.role === "owner" && admin.isActive !== false).length;
  const deactivatedCount = admins.filter((admin) => admin.isActive === false).length;

  const stats = useMemo(
    () => [
      { label: "Active operators", value: activeCount, icon: Users },
      { label: "Owners", value: ownerCount, icon: ShieldCheck },
      { label: "Deactivated", value: deactivatedCount, icon: Shield },
    ],
    [activeCount, ownerCount, deactivatedCount]
  );

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch("/api/platform/admins", {
        method: "POST",
        body: JSON.stringify(form),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Failed to create platform user");
      return body as { admin: PlatformAdminUser; temporaryPassword?: string };
    },
    onSuccess: async (body) => {
      const password = body.temporaryPassword?.trim();
      if (!password) {
        toast.error("User created, but no temporary password was returned.");
        return;
      }

      // Show credentials immediately so they can be shared.
      setCreatedCredentials({
        admin: body.admin,
        temporaryPassword: password,
      });
      setCopied(false);
      setCredentialsOpen(true);
      setForm(initialForm);
      setInviteOpen(false);

      // Update list immediately, then force a server refetch.
      queryClient.setQueryData<{ admins: PlatformAdminUser[] }>(["platform-admins"], (prev) => {
        const existing = prev?.admins ?? [];
        if (existing.some((item) => item.id === body.admin.id || item.email === body.admin.email)) {
          return {
            admins: existing.map((item) =>
              item.id === body.admin.id || item.email === body.admin.email
                ? { ...item, ...body.admin, isActive: true }
                : item
            ),
          };
        }
        return { admins: [...existing, { ...body.admin, isActive: true }] };
      });

      try {
        await refetch();
      } catch {
        // Cache already updated above.
      }

      toast.success("Platform user created — copy the temporary password now.");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not create user");
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, changes }: { id: string; changes: Partial<PlatformAdminUser> }) => {
      const res = await authFetch(`/api/platform/admins/${id}`, {
        method: "PATCH",
        body: JSON.stringify(changes),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Failed to update platform user");
      const admin = (body.admin ?? body) as PlatformAdminUser;
      return { admin };
    },
    onSuccess: async ({ admin }) => {
      queryClient.setQueryData<{ admins: PlatformAdminUser[] }>(["platform-admins"], (prev) => {
        const existing = prev?.admins ?? [];
        return {
          admins: existing.map((item) =>
            item.id === admin.id || item.email === admin.email ? { ...item, ...admin } : item
          ),
        };
      });
      await queryClient.invalidateQueries({ queryKey: ["platform-admins"] });
      toast.success(`Updated ${admin.firstName} ${admin.lastName}`);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not update user");
      // Snap UI back to server state if the change failed.
      void queryClient.invalidateQueries({ queryKey: ["platform-admins"] });
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await authFetch(`/api/platform/admins/${id}/reset-password`, {
        method: "POST",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Failed to reset password");
      return body as { admin: PlatformAdminUser; temporaryPassword?: string };
    },
    onSuccess: (body) => {
      const password = body.temporaryPassword?.trim();
      if (!password) {
        toast.error("Password was reset, but no temporary password was returned.");
        return;
      }
      setCreatedCredentials({
        admin: body.admin,
        temporaryPassword: password,
      });
      setCopied(false);
      setCredentialsOpen(true);
      toast.success("New temporary password generated — copy and share it now.");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not reset password");
    },
  });

  const copyPassword = async () => {
    if (!createdCredentials?.temporaryPassword) return;
    try {
      await navigator.clipboard.writeText(createdCredentials.temporaryPassword);
      setCopied(true);
      toast.success("Temporary password copied");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy password — select and copy it manually");
    }
  };

  const copyInviteMessage = async () => {
    if (!createdCredentials) return;
    const message = [
      `${BRAND_CONSOLE_NAME} access`,
      `Email: ${createdCredentials.admin.email}`,
      `Temporary password: ${createdCredentials.temporaryPassword}`,
      `Sign in at https://${BRAND_DOMAINS.console}/login, then change your password after login.`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(message);
      toast.success("Invite details copied");
    } catch {
      toast.error("Could not copy invite details");
    }
  };

  return (
    <>
      <AdminHeader title="Platform Users" />
      <main className="flex-1 overflow-y-auto p-8 space-y-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
              <ShieldCheck size={24} className="text-primary" />
              Admin dashboard operators
            </h2>
            <p className="mt-1 max-w-2xl text-muted-foreground">
              Manage people who can sign into {BRAND_CONSOLE_NAME}. This is separate from
              customer organization members.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => refetch()}
              disabled={isFetching}
              type="button"
            >
              {isFetching ? "Refreshing…" : "Refresh"}
            </Button>

            <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
              <DialogTrigger asChild>
                <Button disabled={!canManage} className="gap-2">
                  <Plus size={16} />
                  Invite user
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Invite platform user</DialogTitle>
                  <DialogDescription>
                    Create a platform dashboard login. A temporary password is generated
                    automatically and shown in a popup so you can share it.
                  </DialogDescription>
                </DialogHeader>

                <div className="grid gap-4 py-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">First name</Label>
                      <Input
                        id="firstName"
                        autoComplete="off"
                        value={form.firstName}
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, firstName: event.target.value }))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Last name</Label>
                      <Input
                        id="lastName"
                        autoComplete="off"
                        value={form.lastName}
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, lastName: event.target.value }))
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      autoComplete="off"
                      value={form.email}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, email: event.target.value }))
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Role</Label>
                    <Select
                      value={form.role}
                      onValueChange={(value) =>
                        setForm((prev) => ({ ...prev, role: value as PlatformRole }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(["owner", "admin", "viewer"] as PlatformRole[]).map((role) => (
                          <SelectItem key={role} value={role}>
                            {ROLE_LABELS[role]} — {ROLE_DESCRIPTIONS[role]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
                    Password will be auto-generated and shown in a share popup after create.
                  </div>
                </div>

                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setForm(initialForm);
                      setInviteOpen(false);
                    }}
                    type="button"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={() => createMutation.mutate()}
                    disabled={createMutation.isPending}
                    type="button"
                  >
                    {createMutation.isPending ? "Creating..." : "Create user"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {!canManage && (
          <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-300">
            Your role can view platform users, but only Owners can invite, deactivate, or change roles.
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-3">
          {stats.map((item) => (
            <Card key={item.label} className="border-border shadow-sm">
              <CardContent className="flex items-center justify-between p-6">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{item.label}</p>
                  <p className="mt-2 text-3xl font-bold">{item.value}</p>
                </div>
                <item.icon className="size-8 text-muted-foreground" />
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="border-border shadow-sm">
          <CardHeader>
            <CardTitle>Operators</CardTitle>
            <CardDescription>
              Email, role, last login, and account status. {admins.length} total.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="space-y-3 p-6">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : admins.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                No platform users found.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Last login</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {admins.map((admin) => {
                    const isSelf = admin.id === user?.id || admin.email === user?.email;
                    const isActive = admin.isActive !== false;
                    return (
                      <TableRow key={admin.id || admin.email}>
                        <TableCell className="font-medium">
                          {admin.firstName} {admin.lastName}
                          {isSelf && (
                            <span className="ml-2 text-xs text-muted-foreground">(you)</span>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground">{admin.email}</TableCell>
                        <TableCell>
                          {canManage ? (
                            <Select
                              value={admin.role ?? "admin"}
                              onValueChange={(value) => {
                                if (value === admin.role) return;
                                updateMutation.mutate({
                                  id: admin.id,
                                  changes: { role: value as PlatformRole },
                                });
                              }}
                              disabled={updateMutation.isPending}
                            >
                              <SelectTrigger className="h-8 w-[130px]">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {(["owner", "admin", "viewer"] as PlatformRole[]).map((role) => (
                                  <SelectItem key={role} value={role}>
                                    {ROLE_LABELS[role]}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : (
                            <Badge
                              variant="outline"
                              className={roleBadgeClass((admin.role ?? "admin") as PlatformRole)}
                            >
                              {ROLE_LABELS[(admin.role ?? "admin") as PlatformRole]}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>{formatLastLogin(admin.lastLoginAt)}</TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              isActive
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600"
                                : "border-muted-foreground/30 bg-muted text-muted-foreground"
                            }
                          >
                            {isActive ? "Active" : "Deactivated"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={
                                !canManage ||
                                !isActive ||
                                resetPasswordMutation.isPending ||
                                updateMutation.isPending
                              }
                              onClick={() => resetPasswordMutation.mutate(admin.id)}
                            >
                              Reset password
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={!canManage || isSelf || updateMutation.isPending}
                              onClick={() =>
                                updateMutation.mutate({
                                  id: admin.id,
                                  changes: { isActive: !isActive },
                                })
                              }
                            >
                              {isActive ? "Deactivate" : "Reactivate"}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card className="max-w-4xl border-border shadow-sm">
          <CardHeader>
            <CardTitle>Role guide</CardTitle>
            <CardDescription>
              Keep Owner limited to people who can manage operator access.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 md:grid-cols-3">
              {(["owner", "admin", "viewer"] as PlatformRole[]).map((role) => (
                <div key={role} className="rounded-lg border border-border p-4">
                  <Badge variant="outline" className={roleBadgeClass(role)}>
                    {ROLE_LABELS[role]}
                  </Badge>
                  <p className="mt-3 text-sm text-muted-foreground">{ROLE_DESCRIPTIONS[role]}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </main>

      <Dialog
        open={credentialsOpen}
        onOpenChange={(open) => {
          setCredentialsOpen(open);
          if (!open) setCreatedCredentials(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound size={18} />
              Share temporary password
            </DialogTitle>
            <DialogDescription>
              This password is shown once. Copy it and send it to the invited person securely.
              They sign in at the Platform Admin login with their email + this password.
            </DialogDescription>
          </DialogHeader>

          {createdCredentials && (
            <div className="space-y-4 py-2">
              <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Name
                  </p>
                  <p className="font-medium">
                    {createdCredentials.admin.firstName} {createdCredentials.admin.lastName}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Email
                  </p>
                  <p className="font-medium">{createdCredentials.admin.email}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Temporary password
                  </p>
                  <p className="mt-1 font-mono text-lg font-semibold tracking-wide">
                    {createdCredentials.temporaryPassword}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={copyPassword} className="gap-2">
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  {copied ? "Copied" : "Copy password"}
                </Button>
                <Button type="button" variant="outline" onClick={copyInviteMessage}>
                  Copy email + password
                </Button>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button type="button" onClick={() => setCredentialsOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
