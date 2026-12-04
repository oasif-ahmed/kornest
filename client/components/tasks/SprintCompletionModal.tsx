import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Sprint, Task, useCompleteSprint, useSprints } from "@/hooks/useTasks";
import { useState, useEffect } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface SprintCompletionModalProps {
  isOpen: boolean;
  onClose: () => void;
  sprint: Sprint | null;
  tasks: Task[];
}

export function SprintCompletionModal({ isOpen, onClose, sprint, tasks }: SprintCompletionModalProps) {
  const [resolution, setResolution] = useState<"backlog" | "next_sprint">("backlog");
  const [nextSprintId, setNextSprintId] = useState<string>("");
  const [retrospective, setRetrospective] = useState("");
  const completeSprint = useCompleteSprint();
  const { data: sprints } = useSprints();

  const incompleteTasks = tasks.filter((t) => t.status !== "done");
  const completedTasksCount = tasks.length - incompleteTasks.length;

  const otherSprints = sprints?.filter((s) => s.id !== sprint?.id && s.status !== "COMPLETED") || [];
  const isNextSprintDisabled = otherSprints.length === 0;

  useEffect(() => {
    if (isOpen) setRetrospective("");
  }, [isOpen, sprint?.id]);

  useEffect(() => {
    if (otherSprints.length > 0 && !nextSprintId) {
      setNextSprintId(otherSprints[0].id);
    }
  }, [otherSprints, nextSprintId]);

  const handleComplete = () => {
    if (!sprint) return;

    completeSprint.mutate(
      {
        id: sprint.id,
        resolution,
        nextSprintId: resolution === "next_sprint" ? nextSprintId : undefined,
        retrospective: retrospective.trim() || undefined,
      },
      {
        onSuccess: () => {
          toast.success(`${sprint.name} completed successfully.`);
          onClose();
        },
        onError: (err: any) => {
          toast.error(err.message || "Failed to complete sprint");
        },
      }
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="flex max-md:max-h-[90dvh] flex-col gap-0 overflow-hidden border-border/40 p-0 shadow-[0_24px_60px_rgba(15,23,42,0.15)] max-md:w-[calc(100vw-1rem)] max-md:max-w-[calc(100vw-1rem)] max-md:overflow-x-hidden sm:max-w-[440px]">
        <DialogHeader className="sticky top-0 z-10 shrink-0 space-y-1.5 border-b border-border/40 bg-muted/30 p-6 pr-12 text-left max-md:space-y-1 max-md:p-4 max-md:pr-12 md:p-8 md:pr-14">
          <DialogTitle className="text-xl font-extrabold leading-tight text-foreground max-md:text-lg md:text-2xl">
            Complete {sprint?.name}
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
            This sprint contains <span className="font-bold text-emerald-600">{completedTasksCount}</span> completed
            issues and <span className="font-bold text-amber-600">{incompleteTasks.length}</span> incomplete issues.
          </DialogDescription>
        </DialogHeader>

        <div className="custom-scrollbar min-h-0 flex-1 overflow-x-hidden overflow-y-auto max-lg:max-h-[calc(90dvh-5.5rem)] lg:max-h-[min(70vh,520px)]">
          <div className="flex flex-col gap-6 p-6 max-md:gap-4 max-md:p-4 md:p-8">
            <div className="flex flex-col gap-2">
              <Label className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
                Retrospective notes (optional)
              </Label>
              <Textarea
                value={retrospective}
                onChange={(e) => setRetrospective(e.target.value)}
                placeholder="What went well? What should we improve?"
                className="min-h-[88px] border-border/60 max-md:min-h-[72px]"
                maxLength={5000}
              />
            </div>
            <div className="flex flex-col gap-4 max-md:gap-3">
              <Label className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
                Move incomplete issues to:
              </Label>
              <RadioGroup
                value={resolution}
                onValueChange={(v: any) => setResolution(v)}
                className="grid grid-cols-1 gap-3 max-md:gap-2"
              >
                <Label
                  htmlFor="res-backlog"
                  className={cn(
                    "flex cursor-pointer items-center justify-between rounded-lg border-2 p-4 transition-all max-md:p-3",
                    resolution === "backlog"
                      ? "border-primary bg-primary/5"
                      : "border-border/40 hover:border-border"
                  )}
                >
                  <div className="flex items-center gap-3 max-md:gap-2.5">
                    <RadioGroupItem value="backlog" id="res-backlog" />
                    <span className="font-semibold text-foreground">Backlog</span>
                  </div>
                </Label>

                <Label
                  htmlFor="res-next"
                  className={cn(
                    "flex items-center justify-between rounded-lg border-2 p-4 transition-all max-md:p-3",
                    isNextSprintDisabled
                      ? "cursor-not-allowed border-border/40 bg-muted/30 opacity-50"
                      : resolution === "next_sprint"
                        ? "cursor-pointer border-primary bg-primary/5"
                        : "cursor-pointer border-border/40 hover:border-border"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3 max-md:gap-2.5">
                    <RadioGroupItem value="next_sprint" id="res-next" disabled={isNextSprintDisabled} />
                    <div className="flex min-w-0 flex-col">
                      <span className="font-semibold text-foreground">Next Sprint</span>
                      {isNextSprintDisabled && (
                        <span className="text-sm font-medium italic text-amber-600 max-md:text-xs">
                          No sprints available to move tasks to
                        </span>
                      )}
                    </div>
                  </div>
                </Label>
              </RadioGroup>
            </div>

            {resolution === "next_sprint" && (
              <div className="flex animate-in flex-col gap-3 fade-in slide-in-from-top-2 duration-300">
                <Label htmlFor="nextSprint" className="text-sm font-bold text-muted-foreground">
                  Select Target Sprint
                </Label>
                <Select value={nextSprintId} onValueChange={setNextSprintId}>
                  <SelectTrigger id="nextSprint" className="h-11 border-border/60 bg-muted/30">
                    <SelectValue placeholder="Select a sprint" />
                  </SelectTrigger>
                  <SelectContent>
                    {otherSprints.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                    {otherSprints.length === 0 && (
                      <div className="p-4 text-center text-sm italic text-muted-foreground">
                        No other planned sprints available.
                      </div>
                    )}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 border-t border-border/40 bg-muted/30 px-4 py-3 max-md:px-4 sm:gap-0 md:px-8 md:py-5 lg:hidden">
            <Button
              variant="ghost"
              onClick={onClose}
              disabled={completeSprint.isPending}
              className="h-11 w-full font-semibold max-md:h-9 max-md:text-sm sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              className="h-11 w-full bg-primary px-6 font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95 max-md:h-9 max-md:text-sm sm:w-auto"
              onClick={handleComplete}
              disabled={completeSprint.isPending || (resolution === "next_sprint" && !nextSprintId)}
            >
              {completeSprint.isPending ? "Completing..." : "Complete Sprint"}
            </Button>
          </DialogFooter>
        </div>

        <DialogFooter className="hidden shrink-0 gap-2 border-t border-border/40 bg-muted/30 p-8 sm:gap-0 lg:flex">
          <Button variant="ghost" onClick={onClose} disabled={completeSprint.isPending} className="h-11 font-semibold">
            Cancel
          </Button>
          <Button
            className="h-11 bg-primary px-6 font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95"
            onClick={handleComplete}
            disabled={completeSprint.isPending || (resolution === "next_sprint" && !nextSprintId)}
          >
            {completeSprint.isPending ? "Completing..." : "Complete Sprint"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
