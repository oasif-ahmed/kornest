import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Settings2, Trash2 } from "lucide-react";
import { useOrgAgileSettings, usePatchOrgAgileSettings } from "@/hooks/useOrgAgileSettings";
import {
  useCustomFields,
  useCreateCustomField,
  useDeleteCustomField,
} from "@/hooks/useCustomFields";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import type { TaskStatusKey } from "@shared/wipLimits";
import type { WorkflowStatusConfig } from "@shared/workflow";
import { DEFAULT_WORKFLOW_STATUSES } from "@shared/workflow";

/** Admin WIP / workflow / automation / custom fields (AGILE-P2/P3). */
export function AgileBoardSettingsButton() {
  const { user } = useAuth();
  const canEdit = user?.role === "admin" || user?.role === "owner";
  const { data } = useOrgAgileSettings();
  const patch = usePatchOrgAgileSettings();
  const { data: customFields = [] } = useCustomFields();
  const createField = useCreateCustomField();
  const deleteField = useDeleteCustomField();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("wip");
  const [limits, setLimits] = useState<Record<TaskStatusKey, string>>({
    todo: "",
    "in-progress": "",
    review: "",
    done: "",
  });
  const [enforce, setEnforce] = useState(false);
  const [notifyOnStatusChange, setNotifyOnStatusChange] = useState(true);
  const [workflowLabels, setWorkflowLabels] = useState<Record<TaskStatusKey, string>>({
    todo: "To Do",
    "in-progress": "In Progress",
    review: "Review",
    done: "Done",
  });
  const [newFieldKey, setNewFieldKey] = useState("");
  const [newFieldName, setNewFieldName] = useState("");

  if (!canEdit) return null;

  const openDialog = () => {
    setLimits({
      todo: data?.wipLimits?.todo != null ? String(data.wipLimits.todo) : "",
      "in-progress":
        data?.wipLimits?.["in-progress"] != null
          ? String(data.wipLimits["in-progress"])
          : "",
      review: data?.wipLimits?.review != null ? String(data.wipLimits.review) : "",
      done: data?.wipLimits?.done != null ? String(data.wipLimits.done) : "",
    });
    setEnforce(Boolean(data?.wipEnforce));
    setNotifyOnStatusChange(data?.automation?.notifyOnStatusChange !== false);
    const statuses = data?.workflow?.statuses?.length
      ? data.workflow.statuses
      : DEFAULT_WORKFLOW_STATUSES;
    setWorkflowLabels({
      todo: statuses.find((s) => s.key === "todo")?.label || "To Do",
      "in-progress":
        statuses.find((s) => s.key === "in-progress")?.label || "In Progress",
      review: statuses.find((s) => s.key === "review")?.label || "Review",
      done: statuses.find((s) => s.key === "done")?.label || "Done",
    });
    setNewFieldKey("");
    setNewFieldName("");
    setTab("wip");
    setOpen(true);
  };

  const save = async () => {
    const toNum = (v: string) => {
      const n = parseInt(v, 10);
      return Number.isFinite(n) && n > 0 ? n : null;
    };
    const statuses: WorkflowStatusConfig[] = (
      [
        ["todo", workflowLabels.todo],
        ["in-progress", workflowLabels["in-progress"]],
        ["review", workflowLabels.review],
        ["done", workflowLabels.done],
      ] as const
    ).map(([key, label]) => ({
      key,
      label: label.trim() || DEFAULT_WORKFLOW_STATUSES.find((s) => s.key === key)!.label,
      visible: true,
    }));
    try {
      await patch.mutateAsync({
        wipLimits: {
          todo: toNum(limits.todo),
          "in-progress": toNum(limits["in-progress"]),
          review: toNum(limits.review),
          done: toNum(limits.done),
        },
        wipEnforce: enforce,
        automation: {
          notifyOnStatusChange,
          assignOnReview: data?.automation?.assignOnReview === true,
        },
        workflow: { statuses },
      });
      toast({ title: "Board settings saved" });
      setOpen(false);
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Could not save",
        description: err instanceof Error ? err.message : "Error",
      });
    }
  };

  const addCustomField = async () => {
    const key = newFieldKey.trim().toLowerCase().replace(/\s+/g, "_");
    const name = newFieldName.trim();
    if (!key || !name) {
      toast({
        variant: "destructive",
        title: "Key and name required",
      });
      return;
    }
    try {
      await createField.mutateAsync({ key, name, type: "text" });
      setNewFieldKey("");
      setNewFieldName("");
      toast({ title: "Custom field created" });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Could not create field",
        description: err instanceof Error ? err.message : "Error",
      });
    }
  };

  const rules = data?.automationRules ?? [];

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="h-10 gap-1.5 text-sm font-bold"
        onClick={openDialog}
      >
        <Settings2 size={14} />
        Board
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Board settings</DialogTitle>
          </DialogHeader>
          <Tabs value={tab} onValueChange={setTab} className="w-full">
            <TabsList className="mb-3 grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-4">
              <TabsTrigger value="wip" className="text-xs">
                WIP
              </TabsTrigger>
              <TabsTrigger value="workflow" className="text-xs">
                Workflow
              </TabsTrigger>
              <TabsTrigger value="automation" className="text-xs">
                Automation
              </TabsTrigger>
              <TabsTrigger value="fields" className="text-xs">
                Fields
              </TabsTrigger>
            </TabsList>

            <TabsContent value="wip" className="mt-0 space-y-3">
              {(
                [
                  ["todo", "To Do"],
                  ["in-progress", "In Progress"],
                  ["review", "Review"],
                  ["done", "Done"],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="grid grid-cols-[1fr_100px] items-center gap-2">
                  <Label>{label}</Label>
                  <Input
                    type="number"
                    min={0}
                    placeholder="∞"
                    value={limits[key]}
                    onChange={(e) => setLimits((p) => ({ ...p, [key]: e.target.value }))}
                  />
                </div>
              ))}
              <div className="flex items-center justify-between gap-3 pt-2">
                <Label htmlFor="wip-enforce">Block drops over limit</Label>
                <Switch id="wip-enforce" checked={enforce} onCheckedChange={setEnforce} />
              </div>
            </TabsContent>

            <TabsContent value="workflow" className="mt-0 space-y-3">
              <p className="text-xs text-muted-foreground">
                Rename column labels. Status keys stay fixed (todo → done).
              </p>
              {(
                [
                  ["todo", "todo"],
                  ["in-progress", "in-progress"],
                  ["review", "review"],
                  ["done", "done"],
                ] as const
              ).map(([key]) => (
                <div key={key} className="grid grid-cols-[80px_1fr] items-center gap-2">
                  <Label className="font-mono text-xs text-muted-foreground">{key}</Label>
                  <Input
                    value={workflowLabels[key]}
                    onChange={(e) =>
                      setWorkflowLabels((p) => ({ ...p, [key]: e.target.value }))
                    }
                    maxLength={40}
                  />
                </div>
              ))}
            </TabsContent>

            <TabsContent value="automation" className="mt-0 space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border/40 bg-muted/20 px-3 py-2.5">
                <div>
                  <Label htmlFor="notify-status">Notify on status change</Label>
                  <p className="text-xs text-muted-foreground">
                    Default rule when no custom automation rules exist
                  </p>
                </div>
                <Switch
                  id="notify-status"
                  checked={notifyOnStatusChange}
                  onCheckedChange={setNotifyOnStatusChange}
                />
              </div>
              <div className="space-y-2">
                <p className="text-sm font-semibold text-foreground">Rules</p>
                {rules.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No custom automation rules configured yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-border/30 rounded-lg border border-border/40">
                    {rules.map((rule) => (
                      <li
                        key={rule.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium">{rule.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {rule.trigger.type}
                            {rule.trigger.toStatus ? ` → ${rule.trigger.toStatus}` : ""}
                            {" · "}
                            {rule.actions.map((a) => a.type).join(", ")}
                          </p>
                        </div>
                        <span
                          className={
                            rule.enabled
                              ? "text-xs font-bold text-emerald-600"
                              : "text-xs font-bold text-muted-foreground"
                          }
                        >
                          {rule.enabled ? "On" : "Off"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </TabsContent>

            <TabsContent value="fields" className="mt-0 space-y-3">
              <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                <Input
                  placeholder="key (snake_case)"
                  value={newFieldKey}
                  onChange={(e) => setNewFieldKey(e.target.value)}
                  className="font-mono text-sm"
                />
                <Input
                  placeholder="Display name"
                  value={newFieldName}
                  onChange={(e) => setNewFieldName(e.target.value)}
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void addCustomField()}
                  disabled={createField.isPending}
                >
                  Add
                </Button>
              </div>
              {customFields.length === 0 ? (
                <p className="text-xs text-muted-foreground">No custom fields yet.</p>
              ) : (
                <ul className="divide-y divide-border/30 rounded-lg border border-border/40">
                  {customFields.map((field) => (
                    <li
                      key={field.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium">{field.name}</p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {field.key} · {field.type}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                        disabled={deleteField.isPending}
                        onClick={() => {
                          void deleteField
                            .mutateAsync(field.id)
                            .then(() => toast({ title: "Field deleted" }))
                            .catch((err) =>
                              toast({
                                variant: "destructive",
                                title: "Could not delete",
                                description:
                                  err instanceof Error ? err.message : "Error",
                              })
                            );
                        }}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>
          </Tabs>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void save()} disabled={patch.isPending}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
