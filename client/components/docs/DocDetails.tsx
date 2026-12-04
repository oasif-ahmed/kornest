import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  useDoc,
  useUpdateDoc,
  useLinkDocItem,
  useUnlinkDocItem,
  useTransferDocOwnership,
  Doc,
} from "@/hooks/useDocs";
import { useTasks, useSprints } from "@/hooks/useTasks";
import { useProjects } from "@/hooks/useProjects";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  User,
  FolderOpen,
  FileText,
  Link2,
  Plus,
  X,
  Hash,
  Clock,
  Lock,
  Users,
  Briefcase,
  ArrowRightLeft,
} from "lucide-react";
import { MemberPicker } from "./MemberPicker";
import { useAuth } from "@/hooks/useAuth";
import { useTeamMembers } from "@/hooks/useTeam";
import { getDocTemplate } from "@/lib/docTemplates";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface DocDetailsProps {
  docId: string;
  docs: Doc[];
  className?: string;
}

type LinkableType = "task" | "sprint" | "project";

function linkedItemHref(itemType: string, itemId: string) {
  if (itemType === "project") return `/projects/${itemId}`;
  if (itemType === "task") return `/tasks?taskId=${itemId}`;
  if (itemType === "sprint") return `/tasks`;
  if (itemType === "doc") return `/docs/${itemId}`;
  return undefined;
}

function linkedItemLabel(itemType: string) {
  if (itemType === "task") return "Task";
  if (itemType === "sprint") return "Sprint";
  if (itemType === "project") return "Project";
  return "Doc";
}

export function DocDetails({ docId, docs, className }: DocDetailsProps) {
  const { data: doc } = useDoc(docId);
  const updateDoc = useUpdateDoc();
  const linkItem = useLinkDocItem();
  const unlinkItem = useUnlinkDocItem();
  const transferOwnership = useTransferDocOwnership();
  const { user } = useAuth();
  const { data: members = [] } = useTeamMembers(user?.id);
  const { data: tasks = [] } = useTasks();
  const { data: sprints = [] } = useSprints();
  const { data: projects = [] } = useProjects();
  const [showLinkMenu, setShowLinkMenu] = useState(false);
  const [showMemberPicker, setShowMemberPicker] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferTargetId, setTransferTargetId] = useState<string | null>(null);

  const isCreator = user?.id === doc?.createdBy?.id;
  const canManageAccess =
    doc?.permissions?.canManageAccess ??
    (isCreator || user?.role === "owner" || user?.role === "admin");
  const canTransferOwnership =
    doc?.permissions?.canTransferOwnership ??
    (isCreator || user?.role === "owner" || user?.role === "admin");
  const canEdit =
    doc?.permissions?.canEdit ??
    (isCreator ||
      user?.role === "owner" ||
      user?.role === "admin" ||
      (doc?.collaborators || []).some((c) => c.id === user?.id));

  const outline = useMemo(() => {
    if (!doc?.content?.content) return [];
    const headings: { text: string; level: number }[] = [];
    function walkNodes(nodes: any[]) {
      for (const node of nodes) {
        if (node.type === "heading" && node.content) {
          const text = node.content.map((c: any) => c.text || "").join("");
          headings.push({ text, level: node.attrs?.level || 1 });
        }
        if (node.content) walkNodes(node.content);
      }
    }
    walkNodes(doc.content.content);
    return headings;
  }, [doc?.content]);

  const parentDoc = useMemo(() => {
    if (!doc?.parentId) return null;
    return docs.find((d) => d.id === doc.parentId);
  }, [doc?.parentId, docs]);

  const handleStatusChange = (status: string) => {
    updateDoc.mutate(
      { id: docId, status: status as Doc["status"] },
      {
        onError: (err) => toast.error(err.message || "Failed to update status"),
      }
    );
  };

  const handleCategoryChange = (category: string) => {
    updateDoc.mutate(
      {
        id: docId,
        category: category as Doc["category"],
        ...(doc?.status === "archived" && category !== "general"
          ? { status: "draft" as const }
          : {}),
      },
      {
        onSuccess: () =>
          toast.success(
            category === "planning"
              ? "Moved to Planning"
              : category === "specs"
                ? "Moved to Specs"
                : "Section set to All docs"
          ),
        onError: (err) => toast.error(err.message || "Failed to update section"),
      }
    );
  };

  const handleLinkItem = (itemId: string, itemType: LinkableType, title: string) => {
    const existing = doc?.linkedItems || [];
    if (existing.some((l) => l.itemId === itemId && l.itemType === itemType)) {
      setShowLinkMenu(false);
      return;
    }
    linkItem.mutate(
      { docId, itemId, itemType, title },
      {
        onSuccess: () => {
          toast.success(
            itemType === "project" ? "Project linked" : `${itemType} linked`
          );
          setShowLinkMenu(false);
        },
        onError: (err) => {
          toast.error(err.message || "Failed to link item");
        },
      }
    );
  };

  const handleUnlinkItem = (itemId: string, itemType?: string) => {
    if (!itemType) return;
    unlinkItem.mutate(
      { docId, itemId, itemType: itemType as LinkableType | "doc" },
      {
        onSuccess: () => toast.success("Link removed"),
        onError: (err) => toast.error(err.message || "Failed to unlink"),
      }
    );
  };

  const handlePrivacyChange = (isPrivate: boolean) => {
    updateDoc.mutate(
      { id: docId, isPrivate },
      {
        onSuccess: () =>
          toast.success(isPrivate ? "Document is now private" : "Document is now shared with workspace"),
        onError: (err) => toast.error(err.message || "Failed to update privacy"),
      }
    );
  };

  const handleAddCollaborator = (memberId: string) => {
    const existing = (doc?.collaborators || []).map((c: any) => c.id || c);
    if (existing.includes(memberId)) return;
    updateDoc.mutate(
      {
        id: docId,
        collaborators: [...existing, memberId],
      },
      {
        onSuccess: () => toast.success("Editor access granted"),
        onError: (err) => toast.error(err.message || "Failed to add editor"),
      }
    );
  };

  const handleRemoveCollaborator = (memberId: string) => {
    const existing = (doc?.collaborators || []).map((c: any) => c.id || c);
    updateDoc.mutate(
      {
        id: docId,
        collaborators: existing.filter((id: string) => id !== memberId),
      },
      {
        onSuccess: () => toast.success("Access removed"),
        onError: (err) => toast.error(err.message || "Failed to remove access"),
      }
    );
  };

  const transferCandidates = useMemo(() => {
    const ownerId = doc?.createdBy?.id;
    return members.filter((m) => m.id !== ownerId);
  }, [members, doc?.createdBy?.id]);

  const handleConfirmTransfer = () => {
    if (!transferTargetId) {
      toast.error("Select a new owner");
      return;
    }
    const target = members.find((m) => m.id === transferTargetId);
    transferOwnership.mutate(
      { docId, newOwnerId: transferTargetId },
      {
        onSuccess: () => {
          const name = [target?.firstName, target?.lastName].filter(Boolean).join(" ");
          toast.success(
            `Ownership transferred to ${name || "new owner"}. Previous owner remains an editor.`
          );
          setTransferOpen(false);
          setTransferTargetId(null);
        },
        onError: (err) => toast.error(err.message || "Transfer failed"),
      }
    );
  };

  if (!doc) return null;

  const linkedIds = new Set((doc.linkedItems || []).map((l) => `${l.itemType}:${l.itemId}`));
  const availableProjects = projects.filter((p) => !linkedIds.has(`project:${p.id}`));

  return (
    <div
      className={cn(
        "h-full w-72 overflow-y-auto border-l border-border/40 bg-card/70 backdrop-blur-md",
        className
      )}
    >
      <div className="relative p-5 max-md:p-4">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/40 via-violet-500/20 to-transparent" />
        <h3 className="mb-4 text-sm font-extrabold text-foreground">Doc details</h3>

        {outline.length > 0 && (
          <div className="mb-6">
            <p className="mb-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">
              Outline
            </p>
            <div className="space-y-0.5">
              {outline.map((h, i) => (
                <button
                  key={i}
                  className={cn(
                    "w-full truncate rounded px-2 py-1 text-left text-sm transition-colors hover:bg-muted/50",
                    h.level === 1 && "font-semibold text-primary",
                    h.level === 2 && "pl-4 text-muted-foreground",
                    h.level === 3 && "pl-6 text-sm text-muted-foreground/80"
                  )}
                >
                  {h.text || "Untitled"}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mb-6">
          <p className="mb-3 text-sm font-bold uppercase tracking-wide text-muted-foreground">
            Properties
          </p>
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Hash size={14} className="shrink-0 text-muted-foreground" />
              <span className="w-20 shrink-0 text-sm text-muted-foreground">Status</span>
              <Select
                value={doc.status}
                onValueChange={handleStatusChange}
                disabled={!canEdit}
              >
                <SelectTrigger className="h-8 border-border/60 bg-transparent text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="in-progress">In Progress</SelectItem>
                  <SelectItem value="published">Published</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2">
              <FolderOpen size={14} className="shrink-0 text-muted-foreground" />
              <span className="w-20 shrink-0 text-sm text-muted-foreground">Section</span>
              <Select
                value={doc.category || "general"}
                onValueChange={handleCategoryChange}
                disabled={!canEdit}
              >
                <SelectTrigger className="h-8 border-border/60 bg-transparent text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="general">All docs</SelectItem>
                  <SelectItem value="planning">Planning</SelectItem>
                  <SelectItem value="specs">Specs</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {doc.createdBy && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <User size={14} className="text-muted-foreground shrink-0" />
                  <span className="w-20 shrink-0 text-sm text-muted-foreground">Owner</span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                    {doc.createdBy.name}
                    {isCreator && (
                      <span className="ml-1 text-xs font-normal text-muted-foreground">(you)</span>
                    )}
                  </span>
                </div>
                {canTransferOwnership && (
                  <button
                    type="button"
                    onClick={() => {
                      setTransferTargetId(null);
                      setTransferOpen(true);
                    }}
                    className="ml-6 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                  >
                    <ArrowRightLeft size={12} />
                    Transfer ownership
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center gap-2">
              <Clock size={14} className="text-muted-foreground shrink-0" />
              <span className="w-20 shrink-0 text-sm text-muted-foreground">Last edited</span>
              <span className="text-sm text-foreground">
                {new Date(doc.updatedAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            </div>

            {parentDoc && (
              <div className="flex items-center gap-2">
                <FolderOpen size={14} className="text-muted-foreground shrink-0" />
                <span className="w-20 shrink-0 text-sm text-muted-foreground">Collection</span>
                <span className="text-sm font-medium text-foreground">
                  {parentDoc.icon} {parentDoc.title}
                </span>
              </div>
            )}

            {doc.template && (
              <div className="flex items-center gap-2">
                <FileText size={14} className="text-muted-foreground shrink-0" />
                <span className="w-20 shrink-0 text-sm text-muted-foreground">Template</span>
                <span className="text-sm text-foreground">
                  {getDocTemplate(doc.template)?.label ?? doc.template}
                </span>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Hash size={14} className="shrink-0 text-muted-foreground" />
                <span className="w-20 shrink-0 text-sm text-muted-foreground">Tags</span>
              </div>
              <div className="flex flex-wrap gap-1.5 pl-6">
                {(doc.tags || []).map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-md bg-muted/60 px-2 py-0.5 text-xs font-semibold text-foreground"
                  >
                    {tag}
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = (doc.tags || []).filter((t) => t !== tag);
                          updateDoc.mutate(
                            { id: docId, tags: next },
                            {
                              onError: (err) =>
                                toast.error(err.message || "Failed to remove tag"),
                            }
                          );
                        }}
                        className="rounded p-0.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        aria-label={`Remove ${tag}`}
                      >
                        <X size={10} />
                      </button>
                    )}
                  </span>
                ))}
                {(doc.tags || []).length === 0 && (
                  <span className="text-xs italic text-muted-foreground">No tags</span>
                )}
              </div>
              {canEdit && (
                <form
                  className="flex gap-1.5 pl-6"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const input = form.elements.namedItem("tag") as HTMLInputElement;
                    const value = input.value.trim().toLowerCase();
                    if (!value) return;
                    if ((doc.tags || []).includes(value)) {
                      toast.error("Tag already exists");
                      return;
                    }
                    updateDoc.mutate(
                      { id: docId, tags: [...(doc.tags || []), value] },
                      {
                        onSuccess: () => {
                          input.value = "";
                        },
                        onError: (err) =>
                          toast.error(err.message || "Failed to add tag"),
                      }
                    );
                  }}
                >
                  <input
                    name="tag"
                    placeholder="Add tag…"
                    className="h-8 flex-1 rounded-md border border-border/60 bg-transparent px-2 text-xs outline-none focus:ring-1 focus:ring-primary/40"
                  />
                  <Button type="submit" size="sm" variant="outline" className="h-8 px-2 text-xs">
                    Add
                  </Button>
                </form>
              )}
            </div>

            <div className="mt-2 flex items-center justify-between border-t border-border/40 pt-2">
              <div className="flex items-center gap-2">
                <Lock
                  size={14}
                  className={cn(
                    "shrink-0",
                    doc.isPrivate ? "text-amber-500" : "text-muted-foreground"
                  )}
                />
                <span className="text-sm font-medium text-foreground">Private Document</span>
              </div>
              <Switch
                checked={doc.isPrivate}
                onCheckedChange={handlePrivacyChange}
                disabled={!canManageAccess}
                className="data-[state=checked]:bg-amber-500"
              />
            </div>
            {doc.isPrivate && !canManageAccess && (
              <p className="ml-6 mt-1 text-sm italic text-muted-foreground">
                Only the owner can change privacy settings.
              </p>
            )}
            {doc.isPrivate && (
              <p className="mt-1 text-sm italic leading-tight text-amber-600 dark:text-amber-500">
                Only you and people listed below can open this document.
              </p>
            )}

            <div className="mt-4 border-t border-border/40 pt-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users size={14} className="text-muted-foreground" />
                  <span className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
                    {doc.isPrivate ? "With Access" : "Editors"}
                  </span>
                </div>
                {canManageAccess && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowMemberPicker(!showMemberPicker)}
                    className="size-6 p-0 text-muted-foreground hover:text-primary"
                  >
                    <Plus size={14} />
                  </Button>
                )}
              </div>

              {showMemberPicker && canManageAccess && (
                <div className="mb-3">
                  <MemberPicker
                    selectedMemberIds={(doc.collaborators || []).map((c: any) => c.id || c)}
                    onSelect={handleAddCollaborator}
                    onRemove={handleRemoveCollaborator}
                    placeholder={doc.isPrivate ? "Give access to..." : "Add editor..."}
                  />
                </div>
              )}

              <div className="space-y-1.5">
                {(doc.collaborators || []).length === 0 && (
                  <p className="text-sm italic text-muted-foreground">
                    {doc.isPrivate
                      ? "Only you have access"
                      : "Only owner and admins can edit — add editors for shared editing"}
                  </p>
                )}
                {(doc.collaborators || []).map((collab: any) => {
                  const memberId = collab.id || collab;
                  const memberInfo = members.find((m) => m.id === memberId);
                  const name = memberInfo
                    ? `${memberInfo.firstName} ${memberInfo.lastName}`
                    : collab.name || "Unknown";

                  return (
                    <div
                      key={memberId}
                      className="group flex items-center justify-between rounded-lg bg-muted/30 px-2 py-1.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-bold capitalize text-muted-foreground">
                          {name[0]}
                        </div>
                        <span className="truncate text-sm text-muted-foreground">{name}</span>
                      </div>
                      {canManageAccess && (
                        <button
                          onClick={() => handleRemoveCollaborator(memberId)}
                          className="rounded p-0.5 text-muted-foreground opacity-0 transition-all hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
                        >
                          <X size={12} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
              Linked Items
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowLinkMenu(!showLinkMenu)}
              className="size-6 p-0 text-muted-foreground hover:text-primary"
            >
              <Plus size={14} />
            </Button>
          </div>

          {showLinkMenu && (
            <div className="mb-3 rounded-lg border border-border/40 bg-muted/30 p-2">
              <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
                <Briefcase size={12} /> Projects
              </p>
              <div className="mb-2 max-h-28 space-y-0.5 overflow-y-auto">
                {availableProjects.length === 0 && (
                  <p className="px-2 py-1 text-sm italic text-muted-foreground">
                    No projects to link
                  </p>
                )}
                {availableProjects.map((project) => (
                  <button
                    key={project.id}
                    type="button"
                    disabled={linkItem.isPending}
                    onClick={() => handleLinkItem(project.id, "project", project.title)}
                    className="w-full truncate rounded px-2 py-1 text-left text-sm text-muted-foreground transition-colors hover:bg-card disabled:opacity-50"
                  >
                    {project.title}
                  </button>
                ))}
              </div>
              <p className="mb-2 text-sm font-semibold text-muted-foreground">Tasks</p>
              <div className="max-h-32 space-y-0.5 overflow-y-auto">
                {tasks.slice(0, 10).map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    disabled={linkItem.isPending}
                    onClick={() => handleLinkItem(task.id, "task", task.title)}
                    className="w-full truncate rounded px-2 py-1 text-left text-sm text-muted-foreground transition-colors hover:bg-card disabled:opacity-50"
                  >
                    {task.title}
                  </button>
                ))}
              </div>
              <p className="mb-1 mt-2 text-sm font-semibold text-muted-foreground">Sprints</p>
              <div className="max-h-24 space-y-0.5 overflow-y-auto">
                {sprints.map((sprint: any) => (
                  <button
                    key={sprint.id}
                    type="button"
                    disabled={linkItem.isPending}
                    onClick={() => handleLinkItem(sprint.id, "sprint", sprint.name)}
                    className="w-full truncate rounded px-2 py-1 text-left text-sm text-muted-foreground transition-colors hover:bg-card disabled:opacity-50"
                  >
                    {sprint.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(doc.linkedItems || []).length === 0 && !showLinkMenu && (
            <p className="text-sm italic text-muted-foreground">No linked items</p>
          )}
          <div className="space-y-1">
            {(doc.linkedItems || []).map((item, i) => {
              const href = linkedItemHref(item.itemType, item.itemId);
              return (
                <div
                  key={`${item.itemType}-${item.itemId}-${i}`}
                  className="group flex items-center gap-2 rounded-lg bg-muted/30 px-2 py-1.5"
                >
                  <Link2 size={12} className="shrink-0 text-muted-foreground" />
                  {href ? (
                    <Link
                      to={href}
                      className="flex-1 truncate text-sm text-foreground hover:text-primary hover:underline"
                    >
                      {item.title || item.itemId}
                    </Link>
                  ) : (
                    <span className="flex-1 truncate text-sm text-foreground">
                      {item.title || item.itemId}
                    </span>
                  )}
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 text-sm font-medium",
                      item.itemType === "task" && "bg-primary/10 text-primary",
                      item.itemType === "sprint" && "bg-violet-500/10 text-violet-600",
                      item.itemType === "doc" && "bg-emerald-500/10 text-emerald-600",
                      item.itemType === "project" &&
                        "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                    )}
                  >
                    {linkedItemLabel(item.itemType)}
                  </span>
                  <button
                    onClick={() => handleUnlinkItem(item.itemId, item.itemType)}
                    className="rounded p-0.5 text-muted-foreground opacity-0 transition-all hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
                  >
                    <X size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent className="max-w-md border-border/40">
          <DialogHeader>
            <DialogTitle className="text-lg font-extrabold">Transfer ownership</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Choose a new owner for <span className="font-semibold text-foreground">{doc.title || "Untitled"}</span>.
              The previous owner stays as an editor.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-2">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Current owner
            </p>
            <p className="text-sm font-medium text-foreground">
              {doc.createdBy?.name || "Unknown"}
            </p>

            <p className="pt-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              New owner
            </p>
            {transferCandidates.length === 0 ? (
              <p className="text-sm italic text-muted-foreground">
                No other organization members available.
              </p>
            ) : (
              <div className="max-h-48 space-y-0.5 overflow-y-auto rounded-lg border border-border/40 bg-muted/20 p-1.5">
                {transferCandidates.map((m) => {
                  const selected = transferTargetId === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setTransferTargetId(m.id)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors",
                        selected
                          ? "bg-primary/10 font-semibold text-primary"
                          : "text-foreground hover:bg-muted/60"
                      )}
                    >
                      <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold uppercase text-primary">
                        {(m.firstName?.[0] || "?").toUpperCase()}
                        {(m.lastName?.[0] || "").toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate">
                          {m.firstName} {m.lastName}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">{m.email}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setTransferOpen(false)}
              disabled={transferOwnership.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleConfirmTransfer}
              disabled={!transferTargetId || transferOwnership.isPending}
            >
              {transferOwnership.isPending ? "Transferring…" : "Transfer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
