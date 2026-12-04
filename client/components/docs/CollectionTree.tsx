import { useState, useMemo } from "react";
import {
  Doc,
  useUpdateDoc,
  useRestoreDoc,
  useToggleDocFavorite,
  useDeleteDoc,
} from "@/hooks/useDocs";
import { cn } from "@/lib/utils";
import {
  ChevronRight,
  Plus,
  FileText,
  Trash2,
  MoreHorizontal,
  Lock,
  FolderOpen,
  Archive,
  Layout,
  BookOpen,
  Inbox,
  Star,
  RotateCcw,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";

interface CollectionTreeProps {
  docs: Doc[];
  rootDocs: Doc[];
  selectedDocId?: string;
  favoriteIds?: Set<string>;
  onSelectDoc: (id: string) => void;
  onCreateDoc: (parentId: string | null, isCollection: boolean) => void;
  onDeleteDoc: (id: string) => void;
  depth?: number;
}

function getStatusColor(status: string) {
  switch (status) {
    case "draft": return "bg-muted-foreground/40";
    case "in-progress": return "bg-amber-400";
    case "published": return "bg-emerald-400";
    case "archived": return "bg-muted-foreground/30";
    default: return "bg-muted-foreground/40";
  }
}

function getStatusLabel(status: string) {
  switch (status) {
    case "draft": return "Draft";
    case "in-progress": return "In Progress";
    case "published": return "Published";
    case "archived": return "Archived";
    default: return status;
  }
}

function formatTimeAgo(dateStr: string) {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function CollectionTree({
  docs,
  rootDocs,
  selectedDocId,
  favoriteIds,
  onSelectDoc,
  onCreateDoc,
  onDeleteDoc,
  depth = 0,
}: CollectionTreeProps) {
  const updateDoc = useUpdateDoc();
  const restoreDoc = useRestoreDoc();
  const toggleFavorite = useToggleDocFavorite();
  const deleteDoc = useDeleteDoc();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [draggedOverId, setDraggedOverId] = useState<string | null>(null);

  const toggleExpanded = (id: string) => {
    setExpanded(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const collections = useMemo(() => {
    return docs.filter(d => d.isCollection);
  }, [docs]);

  const handleMoveDoc = async (id: string, newParentId: string | null) => {
    try {
      await updateDoc.mutateAsync({ id, parentId: newParentId });
    } catch (err) {
      console.error("Failed to move document:", err);
      toast.error("Failed to move document");
    }
  };

  const handleSetCategory = async (
    doc: Doc,
    category: "general" | "planning" | "specs"
  ) => {
    try {
      const payload: Partial<Doc> & { id: string } = { id: doc.id, category };
      // Leaving Archive when assigning a section
      if (doc.status === "archived") {
        payload.status = "draft";
      }
      await updateDoc.mutateAsync(payload);
      toast.success(
        category === "planning"
          ? "Moved to Planning"
          : category === "specs"
            ? "Moved to Specs"
            : "Moved to All docs"
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update category");
    }
  };

  const handleArchive = async (id: string) => {
    try {
      await updateDoc.mutateAsync({ id, status: "archived" });
      toast.success("Moved to Archive");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to archive");
    }
  };

  const handleUnarchive = async (id: string) => {
    try {
      const doc = docs.find((d) => d.id === id);
      if (doc?.deletedAt) {
        await restoreDoc.mutateAsync(id);
        toast.success("Restored from trash");
      } else {
        await updateDoc.mutateAsync({ id, status: "draft" });
        toast.success("Restored from Archive");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to restore");
    }
  };

  const handleToggleFavorite = async (doc: Doc) => {
    const favorited = !(favoriteIds?.has(doc.id));
    try {
      await toggleFavorite.mutateAsync({ documentId: doc.id, favorited });
      toast.success(favorited ? "Added to favorites" : "Removed from favorites");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update favorite");
    }
  };

  const handlePurge = async (id: string) => {
    try {
      await deleteDoc.mutateAsync({ id, purge: true });
      toast.success("Permanently deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to permanently delete");
    }
  };

  const isValidDropTarget = (draggedId: string, targetFolderId: string | null) => {
    if (draggedId === targetFolderId) return false;
    const draggedDoc = docs.find(d => d.id === draggedId);
    if (!draggedDoc) return false;
    if (draggedDoc.parentId === targetFolderId) return false;
    
    if (targetFolderId) {
      const targetFolder = docs.find(d => d.id === targetFolderId);
      if (!targetFolder || !targetFolder.isCollection) return false;
      
      // Prevent circular references
      if (draggedDoc.isCollection) {
        let current = targetFolder;
        while (current.parentId) {
          if (current.parentId === draggedDoc.id) return false;
          const parent = docs.find(c => c.id === current.parentId);
          if (!parent) break;
          current = parent;
        }
      }
    }
    return true;
  };

  const getValidFolders = (item: Doc) => {
    return collections.filter(folder => {
      // Cannot move into itself
      if (folder.id === item.id) return false;
      // Cannot move into its current parent
      if (folder.id === item.parentId) return false;
      
      // If moving a collection, it cannot be moved into any of its own descendants
      if (item.isCollection) {
        let current = folder;
        while (current.parentId) {
          if (current.parentId === item.id) return false;
          const parent = collections.find(c => c.id === current.parentId);
          if (!parent) break;
          current = parent;
        }
      }
      return true;
    });
  };

  return (
    <div className={cn(depth > 0 && "ml-3 border-l border-border/40 pl-1")}>
      {rootDocs.map(doc => {
        const children = docs.filter(d => d.parentId === doc.id);
        const hasChildren = children.length > 0;
        const isExpanded = expanded[doc.id] ?? doc.isCollection;
        const isSelected = selectedDocId === doc.id;

        return (
          <div key={doc.id}>
            <div
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData("text/plain", doc.id);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => {
                if (doc.isCollection) {
                  e.preventDefault();
                  setDraggedOverId(doc.id);
                }
              }}
              onDragLeave={() => {
                setDraggedOverId(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDraggedOverId(null);
                const draggedId = e.dataTransfer.getData("text/plain");
                if (draggedId && isValidDropTarget(draggedId, doc.id)) {
                  handleMoveDoc(draggedId, doc.id);
                }
              }}
              className={cn(
                "group flex items-center gap-1.5 px-2 py-1.5 rounded-lg cursor-pointer transition-all duration-150",
                isSelected
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted/50",
                draggedOverId === doc.id && doc.isCollection && "bg-primary/10 ring-2 ring-primary/50"
              )}
            >
              {/* Expand/collapse for collections or items with children */}
              {(doc.isCollection || hasChildren) ? (
                <button
                  onClick={(e) => { e.stopPropagation(); toggleExpanded(doc.id); }}
                  className="rounded p-0.5 transition-colors hover:bg-muted"
                >
                  <ChevronRight
                    size={14}
                    className={cn(
                      "transition-transform duration-200",
                      isExpanded && "rotate-90"
                    )}
                  />
                </button>
              ) : (
                <span className="w-5" />
              )}

              {/* Icon + Title */}
              <button
                onClick={() => onSelectDoc(doc.id)}
                className="flex-1 flex items-center gap-2 min-w-0 text-left"
              >
                <span className="text-base shrink-0">{doc.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className={cn(
                      "text-sm truncate",
                      isSelected ? "font-semibold" : "font-medium"
                    )}>
                      {doc.title}
                    </span>
                    {doc.isPrivate && (
                      <Lock size={10} className="text-amber-500 shrink-0" />
                    )}
                    {!doc.isCollection && (
                      <span
                        className={cn(
                          "inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                          doc.status === "draft" && "bg-muted text-muted-foreground",
                          doc.status === "in-progress" && "bg-amber-500/10 text-amber-600",
                          doc.status === "published" && "bg-emerald-500/10 text-emerald-600",
                          doc.status === "archived" && "bg-muted text-muted-foreground/70"
                        )}
                        title={getStatusLabel(doc.status)}
                      >
                        {doc.status === "in-progress" ? "In progress" : getStatusLabel(doc.status)}
                      </span>
                    )}
                  </div>
                  {!doc.isCollection && (
                    <p className="truncate text-sm text-muted-foreground">
                      {doc.lastEditedBy?.name ? `${doc.lastEditedBy.name} · ` : ""}
                      {formatTimeAgo(doc.updatedAt)}
                    </p>
                  )}
                </div>
                {hasChildren && !doc.isCollection && (
                  <span className="shrink-0 text-sm text-muted-foreground">{children.length}</span>
                )}
              </button>

              {/* Actions */}
              <div className="opacity-0 group-hover:opacity-100 flex items-center shrink-0 transition-opacity">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="rounded p-0.5 transition-colors hover:bg-muted">
                      <MoreHorizontal size={14} />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    {doc.isCollection && (
                      <>
                        <DropdownMenuItem onClick={() => onCreateDoc(doc.id, false)}>
                          <FileText size={14} className="mr-2" />
                          Add page
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => onCreateDoc(doc.id, true)}>
                          <Plus size={14} className="mr-2" />
                          Add sub-collection
                        </DropdownMenuItem>
                      </>
                    )}

                    {/* Move to folder submenu */}
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger className="flex items-center gap-2 cursor-pointer">
                        <FolderOpen size={14} className="mr-2" />
                        Move to folder...
                      </DropdownMenuSubTrigger>
                      <DropdownMenuPortal>
                        <DropdownMenuSubContent className="max-h-60 overflow-y-auto w-48">
                          {doc.parentId && (
                            <DropdownMenuItem onClick={() => handleMoveDoc(doc.id, null)} className="cursor-pointer">
                              <FolderOpen size={14} className="mr-2 opacity-50" />
                              Root Directory
                            </DropdownMenuItem>
                          )}
                          
                          {getValidFolders(doc).map(folder => (
                            <DropdownMenuItem key={folder.id} onClick={() => handleMoveDoc(doc.id, folder.id)} className="cursor-pointer">
                              <span className="mr-2">{folder.icon || "📁"}</span>
                              <span className="truncate">{folder.title}</span>
                            </DropdownMenuItem>
                          ))}
                          
                          {getValidFolders(doc).length === 0 && !doc.parentId && (
                            <div className="select-none p-2 text-center text-sm text-muted-foreground">
                              No folders available
                            </div>
                          )}
                        </DropdownMenuSubContent>
                      </DropdownMenuPortal>
                    </DropdownMenuSub>

                    {!doc.isCollection && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => handleToggleFavorite(doc)}
                          className="cursor-pointer"
                        >
                          <Star
                            size={14}
                            className={cn(
                              "mr-2",
                              favoriteIds?.has(doc.id) && "fill-amber-400 text-amber-400"
                            )}
                          />
                          {favoriteIds?.has(doc.id) ? "Unstar" : "Add to favorites"}
                        </DropdownMenuItem>
                        <DropdownMenuLabel className="text-xs text-muted-foreground">
                          Sidebar section
                        </DropdownMenuLabel>
                        <DropdownMenuItem
                          onClick={() => handleSetCategory(doc, "general")}
                          className="cursor-pointer"
                        >
                          <Inbox size={14} className="mr-2" />
                          All docs
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleSetCategory(doc, "planning")}
                          className="cursor-pointer"
                        >
                          <Layout size={14} className="mr-2" />
                          Move to Planning
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleSetCategory(doc, "specs")}
                          className="cursor-pointer"
                        >
                          <BookOpen size={14} className="mr-2" />
                          Move to Specs
                        </DropdownMenuItem>
                        {doc.status === "archived" || doc.deletedAt ? (
                          <DropdownMenuItem
                            onClick={() => handleUnarchive(doc.id)}
                            className="cursor-pointer"
                          >
                            <RotateCcw size={14} className="mr-2" />
                            {doc.deletedAt ? "Restore from trash" : "Restore from Archive"}
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem
                            onClick={() => handleArchive(doc.id)}
                            className="cursor-pointer"
                          >
                            <Archive size={14} className="mr-2" />
                            Move to Archive
                          </DropdownMenuItem>
                        )}
                      </>
                    )}

                    <DropdownMenuSeparator />
                    {doc.deletedAt ? (
                      <DropdownMenuItem
                        onClick={() => handlePurge(doc.id)}
                        className="cursor-pointer text-destructive focus:text-destructive"
                      >
                        <Trash2 size={14} className="mr-2" />
                        Delete forever
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem
                        onClick={() => onDeleteDoc(doc.id)}
                        className="cursor-pointer text-destructive focus:text-destructive"
                      >
                        <Trash2 size={14} className="mr-2" />
                        Move to trash
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            {/* Children */}
            {isExpanded && hasChildren && (
              <CollectionTree
                docs={docs}
                rootDocs={children}
                selectedDocId={selectedDocId}
                favoriteIds={favoriteIds}
                onSelectDoc={onSelectDoc}
                onCreateDoc={onCreateDoc}
                onDeleteDoc={onDeleteDoc}
                depth={depth + 1}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
