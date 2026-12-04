import { useMemo, useState } from "react";
import { Check, Loader2, Plus, Tag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import {
  TaskLabel,
  useCreateLabel,
  useDeleteLabel,
  useLabels,
} from "@/hooks/useLabels";
import { DEFAULT_LABEL_COLORS } from "@shared/taskLabels";
import { cn } from "@/lib/utils";
import { usePlanFeatures } from "@/hooks/usePlanFeatures";

interface TaskLabelPickerProps {
  value: string[];
  onChange: (ids: string[]) => void;
  /** Compact trigger for filter bars */
  mode?: "edit" | "filter";
  className?: string;
  disabled?: boolean;
}

function LabelDot({ color, className }: { color: string; className?: string }) {
  return (
    <span
      className={cn("inline-block size-2.5 shrink-0 rounded-full", className)}
      style={{ backgroundColor: color }}
    />
  );
}

export function TaskLabelBadges({
  labelIds,
  labels,
  max = 3,
  className,
}: {
  labelIds?: string[] | null;
  labels?: TaskLabel[];
  max?: number;
  className?: string;
}) {
  const resolved = useMemo(() => {
    if (!labelIds?.length || !labels?.length) return [];
    const byId = new Map(labels.map((l) => [l.id, l]));
    return labelIds.map((id) => byId.get(id)).filter(Boolean) as TaskLabel[];
  }, [labelIds, labels]);

  if (resolved.length === 0) return null;

  const shown = resolved.slice(0, max);
  const overflow = resolved.length - shown.length;

  return (
    <div className={cn("flex flex-wrap items-center gap-1", className)}>
      {shown.map((label) => (
        <span
          key={label.id}
          className="inline-flex max-w-[7rem] items-center gap-1 truncate rounded-sm border border-border/40 bg-muted/40 px-1.5 py-0.5 text-[10px] font-semibold text-foreground"
          title={label.name}
        >
          <LabelDot color={label.color} />
          <span className="truncate">{label.name}</span>
        </span>
      ))}
      {overflow > 0 && (
        <span className="text-[10px] font-bold text-muted-foreground">+{overflow}</span>
      )}
    </div>
  );
}

export function TaskLabelPicker({
  value,
  onChange,
  mode = "edit",
  className,
  disabled,
}: TaskLabelPickerProps) {
  const { data: labels = [], isLoading } = useLabels();
  const createLabel = useCreateLabel();
  const deleteLabel = useDeleteLabel();
  const { isReadOnly } = usePlanFeatures();
  const { toast } = useToast();
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState<string>(DEFAULT_LABEL_COLORS[5]);

  const selected = useMemo(() => {
    const set = new Set(value);
    return labels.filter((l) => set.has(l.id));
  }, [labels, value]);

  const toggle = (id: string) => {
    if (value.includes(id)) onChange(value.filter((x) => x !== id));
    else onChange([...value, id]);
  };

  const handleCreate = async () => {
    const name = newName.trim();
    if (!name) return;
    try {
      const created = await createLabel.mutateAsync({ name, color: newColor });
      onChange([...value, created.id]);
      setNewName("");
      toast({ title: "Label created", description: `"${created.name}" is ready to use.` });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Could not create label",
        description: err instanceof Error ? err.message : "Something went wrong",
      });
    }
  };

  const handleDelete = async (id: string, name: string) => {
    try {
      await deleteLabel.mutateAsync(id);
      onChange(value.filter((x) => x !== id));
      toast({ title: "Label deleted", description: `"${name}" removed from the org.` });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Could not delete label",
        description: err instanceof Error ? err.message : "Something went wrong",
      });
    }
  };

  const triggerLabel =
    mode === "filter"
      ? selected.length === 0
        ? "Labels"
        : selected.length === 1
          ? selected[0].name
          : `${selected.length} labels`
      : selected.length === 0
        ? "Add labels"
        : `${selected.length} label${selected.length === 1 ? "" : "s"}`;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled}
          className={cn(
            "h-10 gap-1.5 text-sm font-bold",
            value.length > 0
              ? "bg-primary/10 text-primary"
              : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
            className
          )}
        >
          <Tag size={14} />
          {triggerLabel}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64 border-border/40">
        <DropdownMenuLabel className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
          {mode === "filter" ? "Filter by label" : "Task labels"}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {isLoading ? (
          <div className="flex items-center justify-center py-4 text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
          </div>
        ) : labels.length === 0 ? (
          <p className="px-2 py-3 text-sm text-muted-foreground">No labels yet. Create one below.</p>
        ) : (
          labels.map((label) => (
            <div key={label.id} className="flex items-center gap-0.5 pr-1">
              <DropdownMenuCheckboxItem
                checked={value.includes(label.id)}
                onCheckedChange={() => toggle(label.id)}
                onSelect={(e) => e.preventDefault()}
                className="flex-1"
              >
                <span className="mr-2 inline-flex items-center gap-2">
                  <LabelDot color={label.color} />
                  {label.name}
                </span>
              </DropdownMenuCheckboxItem>
              {mode === "edit" && !isReadOnly && (
                <button
                  type="button"
                  className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  title={`Delete ${label.name}`}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    void handleDelete(label.id, label.name);
                  }}
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          ))
        )}
        {mode === "filter" && value.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onChange([])}>Clear label filter</DropdownMenuItem>
          </>
        )}
        {mode === "edit" && !isReadOnly && (
          <>
            <DropdownMenuSeparator />
            <div className="space-y-2 p-2" onKeyDown={(e) => e.stopPropagation()}>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Create label
              </p>
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Name (e.g. tech-debt)"
                className="h-8 text-sm"
                maxLength={40}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleCreate();
                  }
                }}
              />
              <div className="flex flex-wrap gap-1.5">
                {DEFAULT_LABEL_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={cn(
                      "flex size-5 items-center justify-center rounded-full border border-border/40",
                      newColor === c && "ring-2 ring-primary ring-offset-1 ring-offset-background"
                    )}
                    style={{ backgroundColor: c }}
                    onClick={() => setNewColor(c)}
                    aria-label={`Color ${c}`}
                  >
                    {newColor === c && <Check size={10} className="text-white drop-shadow" />}
                  </button>
                ))}
              </div>
              <Button
                type="button"
                size="sm"
                className="h-8 w-full gap-1.5 text-xs font-bold"
                disabled={!newName.trim() || createLabel.isPending}
                onClick={() => void handleCreate()}
              >
                {createLabel.isPending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Plus className="size-3.5" />
                )}
                Create
              </Button>
            </div>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
