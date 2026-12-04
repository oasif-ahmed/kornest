import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";
import { ArrowUpRight, ListTodo } from "lucide-react";
import { DashboardPanel } from "./DashboardPanel";

interface TaskItem {
  id: string;
  title: string;
  code: string;
  priority: "High" | "Medium" | "Low" | "Critical";
  dueDate: string;
  status: "In Progress" | "To Do" | "In Review" | "Done";
  icon: React.ReactNode;
}

interface TaskListProps {
  tasks: TaskItem[];
  className?: string;
}

const statusStyles = {
  "In Progress": "border-primary/30 bg-primary/10 text-primary",
  "To Do": "border-border/50 bg-muted/50 text-muted-foreground",
  "In Review": "border-amber-500/30 bg-amber-500/10 text-amber-600",
  Done: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600",
};

const priorityColors = {
  Critical: "text-destructive",
  High: "text-amber-600",
  Medium: "text-primary",
  Low: "text-muted-foreground",
};

export function TaskList({ tasks, className }: TaskListProps) {
  return (
    <DashboardPanel accent="emerald" padding="lg" className={cn("h-full", className)}>
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-600">
            <ListTodo className="size-4" />
            Your queue
          </div>
          <h3 className="text-xl font-extrabold tracking-tight text-foreground">My Tasks</h3>
        </div>
        <Button
          variant="ghost"
          size="sm"
          asChild
          className="gap-1 text-sm font-semibold text-muted-foreground hover:bg-primary/10 hover:text-primary"
        >
          <Link to="/tasks">
            View All
            <ArrowUpRight className="size-3.5" />
          </Link>
        </Button>
      </div>

      <div className="flex flex-col gap-3">
        {tasks.map((task) => (
          <div
            key={task.id}
            className="group flex cursor-pointer gap-3 rounded-lg border border-border/40 p-3 transition-all hover:border-primary/20 hover:bg-muted/30 hover:shadow-sm sm:items-center sm:gap-4 sm:p-4"
          >
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/40 bg-muted/30 text-muted-foreground shadow-sm transition-colors group-hover:border-primary/20 group-hover:bg-primary/5 group-hover:text-primary sm:size-10">
              {task.icon}
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-1.5 flex items-start justify-between gap-2 sm:mb-1">
                <h4 className="min-w-0 flex-1 truncate text-sm font-bold text-foreground sm:text-base">
                  {task.title}
                </h4>
                <Badge
                  variant="secondary"
                  className={cn(
                    "shrink-0 border-0 px-2 py-0.5 text-[10px] font-bold sm:px-3 sm:text-xs",
                    statusStyles[task.status]
                  )}
                >
                  {task.status}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-xs font-semibold text-muted-foreground sm:text-sm">{task.code}</span>
                <span className="hidden text-border sm:inline">•</span>
                <span className={cn("text-xs font-semibold sm:text-sm", priorityColors[task.priority])}>
                  {task.priority} Priority
                </span>
                <span className="hidden text-border sm:inline">•</span>
                <span className="basis-full text-xs font-semibold text-muted-foreground sm:basis-auto sm:text-sm">
                  Due {task.dueDate}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </DashboardPanel>
  );
}
