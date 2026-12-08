import { useMemo } from "react";
import { computeSprintWorkload } from "@shared/workload";
import { Task } from "@/hooks/useTasks";
import { useAuth } from "@/hooks/useAuth";
import { useTeamMembers } from "@/hooks/useTeam";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Users } from "lucide-react";

export function SprintWorkloadPanel({ tasks }: { tasks: Task[] }) {
  const { user } = useAuth();
  const { data: members } = useTeamMembers(user?.id);

  const rows = useMemo(() => computeSprintWorkload(tasks), [tasks]);

  if (tasks.length === 0) {
    return (
      <div className="ui-panel p-5">
        <p className="text-sm font-semibold text-muted-foreground">Team workload</p>
        <p className="mt-1 text-sm text-muted-foreground">No tasks in this sprint yet.</p>
      </div>
    );
  }

  const maxTasks = Math.max(...rows.map((r) => r.taskCount), 1);

  return (
    <div className="ui-panel">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/40 via-violet-500/20 to-transparent" />
      <div className="relative border-b border-border/30 px-5 py-4">
        <div className="flex items-center gap-2">
          <Users className="size-4 text-primary" />
          <div>
            <p className="text-sm font-semibold text-muted-foreground">Active sprint</p>
            <h3 className="text-base font-extrabold text-foreground">Team workload</h3>
          </div>
        </div>
      </div>
      <div className="divide-y divide-border/30">
        {rows.map((row) => {
          const member =
            row.assigneeId === "unassigned"
              ? null
              : members?.find((m) => m.id === row.assigneeId);
          const name = member
            ? `${member.firstName} ${member.lastName}`
            : row.assigneeId === "unassigned"
              ? "Unassigned"
              : row.assigneeId.slice(-6);
          return (
            <div key={row.assigneeId} className="flex items-center gap-3 px-5 py-3">
              <Avatar className="size-8">
                <AvatarFallback className="bg-muted text-xs font-bold">
                  {member ? `${member.firstName[0]}${member.lastName[0]}` : "?"}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-foreground">{name}</p>
                  <p className="shrink-0 text-sm font-bold tabular-nums text-foreground">
                    {row.taskCount} {row.taskCount === 1 ? "task" : "tasks"}
                  </p>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${Math.min(100, (row.taskCount / maxTasks) * 100)}%` }}
                  />
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {row.doneCount} done
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
