import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { useGlobalSearch } from "@/hooks/useGlobalSearch";
import { Briefcase, CheckSquare, FileText, Loader2, User, Plus, LayoutList, Kanban, BarChart3, Megaphone } from "lucide-react";

interface GlobalSearchCommandProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GlobalSearchCommand({ open, onOpenChange }: GlobalSearchCommandProps) {
  const navigate = useNavigate();
  const {
    input,
    setInput,
    debouncedQuery,
    results,
    isSearching,
    isError,
    error,
    hasQuery,
    isEmpty,
    shortcutLabel,
  } = useGlobalSearch(open);

  const goTo = useCallback(
    (href: string) => {
      onOpenChange(false);
      navigate(href);
    },
    [navigate, onOpenChange]
  );

  const hasProjects = (results?.projects.length ?? 0) > 0;
  const hasTasks = (results?.tasks.length ?? 0) > 0;
  const hasDocs = (results?.docs.length ?? 0) > 0;
  const hasNotices = (results?.notices.length ?? 0) > 0;
  const hasUsers = (results?.users.length ?? 0) > 0;

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} shouldFilter={false}>
      <CommandInput
        placeholder="Search tasks, projects, docs, notices, and people…"
        value={input}
        onValueChange={setInput}
      />
      <CommandList className="max-h-[360px]">
        {!hasQuery && (
          <>
            <CommandGroup heading="Quick actions">
              <CommandItem value="action-new-task" onSelect={() => goTo("/tasks?new=1")}>
                <Plus className="mr-2 size-4 shrink-0 text-primary" />
                New task
              </CommandItem>
              <CommandItem value="action-backlog" onSelect={() => goTo("/backlog")}>
                <LayoutList className="mr-2 size-4 shrink-0" />
                Go to Backlog
              </CommandItem>
              <CommandItem value="action-board" onSelect={() => goTo("/tasks")}>
                <Kanban className="mr-2 size-4 shrink-0" />
                Go to Board
              </CommandItem>
              <CommandItem value="action-reports" onSelect={() => goTo("/reports")}>
                <BarChart3 className="mr-2 size-4 shrink-0" />
                Go to Reports
              </CommandItem>
            </CommandGroup>
            <div className="px-4 py-3 text-center text-xs text-muted-foreground">
              Type at least 2 characters to search · {shortcutLabel}
            </div>
          </>
        )}

        {hasQuery && isSearching && (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Searching…
          </div>
        )}

        {hasQuery && isError && (
          <CommandEmpty>
            {error instanceof Error ? error.message : "Something went wrong. Try again."}
          </CommandEmpty>
        )}

        {isEmpty && <CommandEmpty>No results for “{debouncedQuery}”.</CommandEmpty>}

        {hasProjects && (
          <CommandGroup heading="Projects">
            {results!.projects.map((project) => (
              <CommandItem
                key={project.id}
                value={`project-${project.id}-${project.title}`}
                onSelect={() => goTo(project.href)}
              >
                <Briefcase className="mr-2 size-4 shrink-0 text-sky-600" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{project.title}</p>
                  {project.description ? (
                    <p className="truncate text-xs text-muted-foreground">{project.description}</p>
                  ) : null}
                </div>
                {project.lifecycleStatus ? (
                  <span className="ml-2 shrink-0 text-xs uppercase text-muted-foreground">
                    {project.lifecycleStatus}
                  </span>
                ) : null}
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {hasTasks && (
          <>
            {hasProjects && <CommandSeparator />}
            <CommandGroup heading="Tasks">
              {results!.tasks.map((task) => (
                <CommandItem
                  key={task.id}
                  value={`task-${task.id}-${task.title}`}
                  onSelect={() => goTo(task.href)}
                >
                  <CheckSquare className="mr-2 size-4 shrink-0 text-primary" />
                  <span className="truncate">{task.title}</span>
                  <span className="ml-auto text-xs uppercase text-muted-foreground">{task.status}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {hasDocs && (
          <>
            {(hasProjects || hasTasks) && <CommandSeparator />}
            <CommandGroup heading="Docs">
              {results!.docs.map((doc) => (
                <CommandItem
                  key={doc.id}
                  value={`doc-${doc.id}-${doc.title}`}
                  onSelect={() => goTo(doc.href)}
                >
                  <FileText className="mr-2 size-4 shrink-0 text-emerald-600" />
                  <span className="mr-2 shrink-0">{doc.icon || "📄"}</span>
                  <span className="truncate">{doc.title}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {hasNotices && (
          <>
            {(hasProjects || hasTasks || hasDocs) && <CommandSeparator />}
            <CommandGroup heading="Notices">
              {results!.notices.map((notice) => (
                <CommandItem
                  key={notice.id}
                  value={`notice-${notice.id}-${notice.title}`}
                  onSelect={() => goTo(notice.href)}
                >
                  <Megaphone className="mr-2 size-4 shrink-0 text-cyan-600" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{notice.title}</p>
                    {notice.noticeType ? (
                      <p className="truncate text-xs capitalize text-muted-foreground">{notice.noticeType}</p>
                    ) : null}
                  </div>
                  {notice.priority === "urgent" ? (
                    <span className="ml-2 shrink-0 text-xs uppercase text-rose-600">Urgent</span>
                  ) : null}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {hasUsers && (
          <>
            {(hasProjects || hasTasks || hasDocs || hasNotices) && <CommandSeparator />}
            <CommandGroup heading="People">
              {results!.users.map((person) => (
                <CommandItem
                  key={person.id}
                  value={`user-${person.id}-${person.name}-${person.email}`}
                  onSelect={() => goTo(person.href)}
                >
                  <User className="mr-2 size-4 shrink-0 text-violet-600" />
                  <div className="min-w-0">
                    <p className="truncate font-medium">{person.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{person.email}</p>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}
