import { useState, useEffect, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { Sprint, useSprints, useTasks } from "@/hooks/useTasks";
import { useToast } from "@/hooks/use-toast";
import { Target, Calendar, Flag, Clock, Plus, FileText, Timer, CalendarDays, Briefcase, Gauge } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { addDays, format, isValid, parse, parseISO } from "date-fns";
import { cn } from "@/lib/utils";
import { usePlanFeatures } from "@/hooks/usePlanFeatures";
import { Link } from "react-router-dom";
import { useProjects } from "@/hooks/useProjects";
import { computeAverageVelocity } from "@shared/sprintMetrics";
import { useOrgAgileSettings } from "@/hooks/useOrgAgileSettings";

/** Normalize API ISO dates or yyyy-MM-dd into form-safe yyyy-MM-dd. */
function toDateInputValue(raw: string | undefined | null): string {
  if (!raw?.trim()) return "";
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = parseISO(trimmed);
  if (isValid(parsed)) return format(parsed, "yyyy-MM-dd");
  const fallback = new Date(trimmed);
  return isValid(fallback) ? format(fallback, "yyyy-MM-dd") : "";
}

interface SprintFormProps {
  open: boolean;
  onClose: () => void;
  onSave: (data: Omit<Sprint, "id">) => void;
  sprint?: Sprint;
  /** Prefill project when creating from a project-scoped backlog/board. */
  defaultProjectId?: string | null;
}

export function SprintForm({ open, onClose, onSave, sprint, defaultProjectId }: SprintFormProps) {
  const { plan, maxActiveSprints, status } = usePlanFeatures();
  const showStarterLimitHint = plan === "starter" && status !== "trialing" && !sprint;
  const { data: projects = [] } = useProjects();
  const { data: tasks = [] } = useTasks();
  const { data: agileSettings } = useOrgAgileSettings();
  const [formData, setFormData] = useState({
    name: "",
    goal: "",
    startDate: "",
    endDate: "",
    projectId: "" as string,
    capacityTasks: "" as string,
  });

  const { data: sprints } = useSprints();
  const openSprintCount =
    sprints?.filter((s) => s.status === "ACTIVE" || s.status === "PLANNED").length ?? 0;
  const [duration, setDuration] = useState("custom");

  const suggestedCapacity = useMemo(() => {
    if (!sprints?.length || !tasks.length) return null;
    return computeAverageVelocity(sprints, tasks).velocity;
  }, [sprints, tasks]);

  useEffect(() => {
    if (open) {
      if (sprint) {
        setFormData({
          name: sprint.name,
          goal: sprint.goal || "",
          startDate: toDateInputValue(sprint.startDate),
          endDate: toDateInputValue(sprint.endDate),
          projectId: sprint.projectId || "",
          capacityTasks:
            sprint.capacityTasks != null ? String(sprint.capacityTasks) : "",
        });
        setDuration("custom");
      } else {
        const start = new Date();
        const durationDays = agileSettings?.sprintTemplate?.durationDays || 14;
        const end = addDays(start, Math.max(1, durationDays) - 1);
        setFormData({
          name: sprints ? `Sprint ${sprints.length + 1}` : "Sprint 1",
          goal: agileSettings?.sprintTemplate?.defaultGoal || "",
          startDate: format(start, "yyyy-MM-dd"),
          endDate: format(end, "yyyy-MM-dd"),
          projectId: defaultProjectId || "",
          capacityTasks: suggestedCapacity != null ? String(suggestedCapacity) : "",
        });
        setDuration(String(durationDays));
      }
    }
  }, [open, sprint, sprints?.length, defaultProjectId, suggestedCapacity, agileSettings]);

  const handleDurationChange = (val: string) => {
    setDuration(val);
    if (val !== "custom") {
      const days = parseInt(val, 10);
      const start = formData.startDate ? parse(formData.startDate, "yyyy-MM-dd", new Date()) : new Date();
      const end = addDays(start, days - 1);
      setFormData((prev) => ({
        ...prev,
        startDate: format(start, "yyyy-MM-dd"),
        endDate: format(end, "yyyy-MM-dd"),
      }));
    }
  };

  const handleStartDateChange = (dateStr: string) => {
    setFormData((prev) => {
      const newStart = dateStr ? parse(dateStr, "yyyy-MM-dd", new Date()) : new Date();
      let newEnd = prev.endDate;

      if (duration !== "custom") {
        const days = parseInt(duration, 10);
        newEnd = format(addDays(newStart, days - 1), "yyyy-MM-dd");
      }

      return { ...prev, startDate: dateStr, endDate: newEnd };
    });
  };

  const handleEndDateChange = (dateStr: string) => {
    setFormData((prev) => ({ ...prev, endDate: dateStr }));
    setDuration("custom");
  };

  const { toast } = useToast();
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast({
        title: "Sprint name required",
        description: "Please enter a name for this sprint.",
        variant: "destructive",
      });
      return;
    }
    const parsedCapacity = formData.capacityTasks.trim()
      ? Number(formData.capacityTasks)
      : null;
    onSave({
      name: formData.name,
      goal: formData.goal,
      startDate: formData.startDate,
      endDate: formData.endDate,
      projectId: formData.projectId || null,
      capacityTasks:
        parsedCapacity != null && !Number.isNaN(parsedCapacity) && parsedCapacity >= 0
          ? parsedCapacity
          : null,
      status: sprint?.status || "PLANNED",
    });
    onClose();
  };

  const formatDisplayDate = (dateStr: string) => {
    if (!dateStr) return "";
    try {
      const normalized = toDateInputValue(dateStr);
      if (!normalized) return dateStr;
      return format(parse(normalized, "yyyy-MM-dd", new Date()), "MMM d, yyyy");
    } catch {
      return dateStr;
    }
  };

  const durationLabel =
    duration === "custom"
      ? "Custom range"
      : duration === "7"
        ? "1 week"
        : duration === "14"
          ? "2 weeks"
          : duration === "21"
            ? "3 weeks"
            : duration === "28"
              ? "4 weeks"
              : "";

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="flex max-md:max-h-[90dvh] flex-col gap-0 overflow-hidden border-border/40 p-0 shadow-[0_24px_60px_rgba(15,23,42,0.15)] max-md:w-[calc(100vw-1rem)] max-md:max-w-[calc(100vw-1rem)] max-md:overflow-x-hidden sm:max-w-[640px]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
          <div className="absolute -right-12 -top-12 size-40 rounded-lg bg-primary/[0.07] blur-3xl" />
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-primary/50 via-violet-500/25 to-emerald-500/30" />

        <DialogHeader className="sticky top-0 z-10 shrink-0 space-y-0 border-b border-border/40 bg-card/80 p-6 pr-12 text-left max-md:py-3 max-md:pl-4 max-md:pr-12 md:p-8 md:pr-14">
          <div className="max-md:space-y-2">
            <div className="flex items-center gap-2.5 md:items-start md:gap-4">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary shadow-sm max-md:size-9">
                <Target className="size-5 max-md:size-4" />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <DialogTitle className="text-xl font-extrabold leading-tight tracking-tight text-foreground max-md:text-base md:text-2xl">
                  {sprint ? "Edit sprint" : "Create new sprint"}
                </DialogTitle>
                <DialogDescription className="text-sm leading-relaxed text-muted-foreground max-md:hidden">
                  Set the duration, dates, and goal for this iteration.
                </DialogDescription>
                {showStarterLimitHint && (
                  <p className="mt-2 hidden rounded-lg border border-border/50 bg-muted/40 px-3 py-2 text-sm text-muted-foreground md:block">
                    Starter includes{" "}
                    <span className="font-semibold text-foreground">{maxActiveSprints} open sprints free</span>{" "}
                    (planned or active). You&apos;re using {openSprintCount} of {maxActiveSprints}.{" "}
                    <Link to="/pricing" className="font-semibold text-primary underline-offset-2 hover:underline">
                      Upgrade
                    </Link>{" "}
                    when you need more.
                  </p>
                )}
                {formData.name.trim() && (
                  <div className="hidden flex-wrap gap-2 pt-2 md:flex">
                    <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-sm font-semibold text-primary">
                      <Flag className="size-3 shrink-0" />
                      {formData.name.trim()}
                    </span>
                    {formData.startDate && formData.endDate && (
                      <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full border border-border/40 bg-muted/50 px-2.5 py-0.5 text-sm font-semibold text-muted-foreground">
                        <CalendarDays className="size-3 shrink-0" />
                        {formatDisplayDate(formData.startDate)} – {formatDisplayDate(formData.endDate)}
                      </span>
                    )}
                    {duration !== "custom" && (
                      <span className="inline-flex items-center rounded-full border border-border/40 bg-muted/50 px-2.5 py-0.5 text-sm font-semibold text-muted-foreground">
                        {durationLabel}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
            {showStarterLimitHint && (
              <p className="rounded-lg border border-border/50 bg-muted/40 px-2.5 py-2 text-xs leading-snug text-muted-foreground md:hidden">
                <span className="font-semibold text-foreground">{maxActiveSprints} free sprints</span>
                {" · "}
                {openSprintCount}/{maxActiveSprints} used.{" "}
                <Link to="/pricing" className="font-semibold text-primary underline-offset-2 hover:underline">
                  Upgrade
                </Link>
              </p>
            )}
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="custom-scrollbar min-h-0 flex-1 overflow-x-hidden overflow-y-auto max-lg:max-h-[calc(90dvh-5.5rem)] lg:max-h-[min(68vh,560px)]">
            <div className="space-y-8 p-6 max-md:space-y-6 max-md:p-4 md:p-8">
              {/* Sprint name */}
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <FileText className="size-4 text-primary" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                    Sprint details
                  </h3>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-sm font-semibold text-foreground">
                    Sprint name *
                  </Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g. Sprint 1, Q1 Delivery"
                    required
                    className="h-11 border-border/60 bg-muted/30 focus-visible:ring-primary/30"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                    <Briefcase className="size-3.5 text-muted-foreground" />
                    Project
                  </Label>
                  <Select
                    value={formData.projectId || "none"}
                    onValueChange={(val) =>
                      setFormData((prev) => ({ ...prev, projectId: val === "none" ? "" : val }))
                    }
                  >
                    <SelectTrigger className="h-11 border-border/60 bg-muted/30">
                      <SelectValue placeholder="Org-wide (all projects)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Org-wide (all projects)</SelectItem>
                      {projects.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-muted-foreground">
                    Optional. Link this sprint to a project for scoped backlog, board, and reports.
                  </p>
                </div>
                {/* <div className="space-y-2">
                  <Label
                    htmlFor="capacityTasks"
                    className="flex items-center gap-1.5 text-sm font-semibold text-foreground"
                  >
                    <Gauge className="size-3.5 text-muted-foreground" />
                    Team capacity (tasks)
                  </Label>
                  <Input
                    id="capacityTasks"
                    type="number"
                    min={0}
                    step={1}
                    value={formData.capacityTasks}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, capacityTasks: e.target.value }))
                    }
                    placeholder={
                      suggestedCapacity != null
                        ? `e.g. ${suggestedCapacity} (avg velocity)`
                        : "e.g. 40"
                    }
                    className="h-11 border-border/60 bg-muted/30 focus-visible:ring-primary/30"
                  />
                  <p className="text-sm text-muted-foreground">
                    {suggestedCapacity != null
                      ? `Suggested from recent velocity: ${suggestedCapacity} tasks/sprint. Leave blank if you don’t want a capacity check.`
                      : "Optional team-level task budget. Completing sprints unlocks a velocity-based default."}
                    {suggestedCapacity != null && formData.capacityTasks !== String(suggestedCapacity) && (
                      <>
                        {" "}
                        <button
                          type="button"
                          className="font-semibold text-primary underline-offset-2 hover:underline"
                          onClick={() =>
                            setFormData((prev) => ({
                              ...prev,
                              capacityTasks: String(suggestedCapacity),
                            }))
                          }
                        >
                          Use {suggestedCapacity}
                        </button>
                      </>
                    )}
                  </p>
                </div> */}
              </section>

              {/* Timeline */}
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <Timer className="size-4 text-primary" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                    Timeline
                  </h3>
                </div>
                <div className="space-y-4 rounded-lg border border-border/40 bg-muted/20 p-4 max-md:p-3 md:p-5">
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <div className="space-y-2">
                      <Label className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                        <Clock className="size-3.5 text-muted-foreground" />
                        Duration
                      </Label>
                      <Select value={duration} onValueChange={handleDurationChange}>
                        <SelectTrigger className="h-11 border-border/60 bg-card/80">
                          <SelectValue placeholder="Select duration" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="7">1 Week</SelectItem>
                          <SelectItem value="14">2 Weeks</SelectItem>
                          <SelectItem value="21">3 Weeks</SelectItem>
                          <SelectItem value="28">4 Weeks</SelectItem>
                          <SelectItem value="custom">Custom</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                        <Calendar className="size-3.5 text-muted-foreground" />
                        Start date
                      </Label>
                      <DatePicker value={formData.startDate} onChange={handleStartDateChange} disablePastDates />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <Calendar className="size-3.5 text-muted-foreground" />
                      End date
                    </Label>
                    <DatePicker
                      value={formData.endDate}
                      onChange={handleEndDateChange}
                      placeholder="Select end date"
                      disablePastDates
                      className={cn(
                        duration !== "custom" && "cursor-not-allowed opacity-70"
                      )}
                    />
                    {duration !== "custom" && (
                      <p className="text-sm text-muted-foreground">
                        Automatically calculated from duration and start date.
                      </p>
                    )}
                  </div>
                </div>
              </section>

              {/* Goal */}
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <Target className="size-4 text-primary" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                    Sprint goal
                  </h3>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="goal" className="text-sm font-semibold text-foreground">
                    What should this sprint achieve?
                  </Label>
                  <textarea
                    id="goal"
                    value={formData.goal}
                    onChange={(e) => setFormData((prev) => ({ ...prev, goal: e.target.value }))}
                    placeholder="What do we want to achieve?"
                    rows={4}
                    className="w-full resize-none rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
              </section>
            </div>

            <DialogFooter className="border-t border-border/40 bg-muted/20 px-6 py-5 max-md:px-4 max-md:py-3 lg:hidden md:px-8">
              <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="hidden text-sm text-muted-foreground sm:block">
                  {formData.name.trim()
                    ? sprint
                      ? "Save changes to this sprint."
                      : "Ready to add this sprint to your backlog."
                    : "Sprint name is required to continue."}
                </p>
                <div className="flex w-full items-center justify-end gap-3 max-md:gap-2 sm:w-auto">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onClose}
                    className="h-11 flex-1 border-border/60 px-6 font-semibold max-md:h-9 max-md:px-4 max-md:text-sm sm:flex-none"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="h-11 min-w-[160px] flex-1 bg-primary px-8 font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95 max-md:h-9 max-md:min-w-0 max-md:px-4 max-md:text-sm sm:flex-none"
                  >
                    {!sprint && <Plus className="mr-2 size-4" />}
                    {sprint ? "Update sprint" : "Create sprint"}
                  </Button>
                </div>
              </div>
            </DialogFooter>
          </div>

          <DialogFooter className="hidden shrink-0 border-t border-border/40 bg-muted/20 px-6 py-5 md:px-8 lg:block">
            <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="hidden text-sm text-muted-foreground sm:block">
                {formData.name.trim()
                  ? sprint
                    ? "Save changes to this sprint."
                    : "Ready to add this sprint to your backlog."
                  : "Sprint name is required to continue."}
              </p>
              <div className="flex w-full items-center justify-end gap-3 sm:w-auto">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  className="h-11 flex-1 border-border/60 px-6 font-semibold sm:flex-none"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="h-11 min-w-[160px] flex-1 bg-primary px-8 font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95 sm:flex-none"
                >
                  {!sprint && <Plus className="mr-2 size-4" />}
                  {sprint ? "Update sprint" : "Create sprint"}
                </Button>
              </div>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
