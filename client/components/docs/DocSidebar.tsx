import { useState, useMemo } from "react";
import {
  Doc,
  useUpdateDoc,
  useDocFavorites,
} from "@/hooks/useDocs";
import { CollectionTree } from "./CollectionTree";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Search,
  Plus,
  FolderPlus,
  FileText,
  Star,
  Clock,
  AlertCircle,
  LayoutTemplate,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

export type DocsSectionFilter = "all" | "planning" | "specs";
export type DocsStatusFilter = "all" | "draft" | "in-progress" | "published" | "archived";
export type DocsQuickView = "none" | "favorites" | "recent" | "needs-review";

interface DocSidebarProps {
  docs: Doc[];
  isLoading: boolean;
  selectedDocId?: string;
  sectionFilter: DocsSectionFilter;
  onSectionFilterChange: (f: DocsSectionFilter) => void;
  statusFilter: DocsStatusFilter;
  onStatusFilterChange: (f: DocsStatusFilter) => void;
  onSelectDoc: (id: string) => void;
  onCreateDoc: (parentId: string | null, isCollection: boolean) => void;
  onCreateFromTemplate?: () => void;
  onDeleteDoc: (id: string) => void;
  className?: string;
}

const sectionFilters: { key: DocsSectionFilter; label: string }[] = [
  { key: "all", label: "All docs" },
  { key: "planning", label: "Planning" },
  { key: "specs", label: "Specs" },
];

const statusFilters: { key: DocsStatusFilter; label: string }[] = [
  { key: "all", label: "Any status" },
  { key: "draft", label: "Draft" },
  { key: "in-progress", label: "In progress" },
  { key: "published", label: "Published" },
  { key: "archived", label: "Archived" },
];

function getDocCategory(doc: Doc): "general" | "planning" | "specs" {
  return doc.category || "general";
}

function isTrashed(doc: Doc) {
  return !!doc.deletedAt;
}

function collectAncestorIds(doc: Doc, byId: Map<string, Doc>): Set<string> {
  const ids = new Set<string>();
  let current: Doc | undefined = doc;
  while (current?.parentId) {
    ids.add(current.parentId);
    current = byId.get(current.parentId);
  }
  return ids;
}

/** Keep matching leaf docs + ancestor collections for tree context. */
function withAncestors(docs: Doc[], matching: Doc[]): Doc[] {
  const byId = new Map(docs.map((d) => [d.id, d]));
  const keep = new Set<string>();
  for (const doc of matching) {
    keep.add(doc.id);
    for (const ancestorId of collectAncestorIds(doc, byId)) {
      keep.add(ancestorId);
    }
  }
  return docs.filter((d) => keep.has(d.id));
}

export function DocSidebar({
  docs,
  isLoading,
  selectedDocId,
  sectionFilter,
  onSectionFilterChange,
  statusFilter,
  onStatusFilterChange,
  onSelectDoc,
  onCreateDoc,
  onCreateFromTemplate,
  onDeleteDoc,
  className,
}: DocSidebarProps) {
  const updateDoc = useUpdateDoc();
  const { data: favoriteIds = [] } = useDocFavorites();
  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const [search, setSearch] = useState("");
  const [isDragOverRoot, setIsDragOverRoot] = useState(false);
  const [quickView, setQuickView] = useState<DocsQuickView>("none");

  const activeDocs = useMemo(
    () => docs.filter((d) => !isTrashed(d)),
    [docs]
  );

  const recentDocs = useMemo(() => {
    return [...activeDocs]
      .filter((d) => !d.isCollection)
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      )
      .slice(0, 10);
  }, [activeDocs]);

  const needsReviewDocs = useMemo(() => {
    return activeDocs.filter(
      (d) => !d.isCollection && d.status === "in-progress"
    );
  }, [activeDocs]);

  const favoriteDocs = useMemo(() => {
    return activeDocs.filter(
      (d) => !d.isCollection && favoriteSet.has(d.id)
    );
  }, [activeDocs, favoriteSet]);

  const filteredDocs = useMemo(() => {
    if (quickView === "favorites") {
      return withAncestors(docs, favoriteDocs);
    }
    if (quickView === "recent") {
      return withAncestors(docs, recentDocs);
    }
    if (quickView === "needs-review") {
      return withAncestors(docs, needsReviewDocs);
    }

    const matchingLeaves = docs.filter((d) => {
      if (d.isCollection) return false;

      const category = getDocCategory(d);
      if (sectionFilter !== "all" && category !== sectionFilter) return false;

      if (statusFilter === "all") {
        return !isTrashed(d) && d.status !== "archived";
      }
      if (statusFilter === "archived") {
        return isTrashed(d) || d.status === "archived";
      }
      return !isTrashed(d) && d.status === statusFilter;
    });

    const matchingCollections =
      sectionFilter === "all"
        ? []
        : docs.filter(
            (d) =>
              d.isCollection &&
              !isTrashed(d) &&
              getDocCategory(d) === sectionFilter
          );

    let next = withAncestors(docs, [...matchingLeaves, ...matchingCollections]);

    if (search) {
      const s = search.toLowerCase();
      const titleMatch = next.filter(
        (d) =>
          d.title.toLowerCase().includes(s) ||
          (d.tags || []).some((t) => t.toLowerCase().includes(s)) ||
          (d.createdBy?.name || "").toLowerCase().includes(s)
      );
      next = withAncestors(next, titleMatch);
    }

    return next;
  }, [
    docs,
    sectionFilter,
    statusFilter,
    search,
    quickView,
    favoriteDocs,
    recentDocs,
    needsReviewDocs,
  ]);

  const rootDocs = useMemo(() => {
    return filteredDocs.filter((d) => !d.parentId);
  }, [filteredDocs]);

  const collectionCount = useMemo(() => {
    return activeDocs.filter((d) => d.isCollection && !d.parentId).length;
  }, [activeDocs]);

  const toggleQuickView = (view: Exclude<DocsQuickView, "none">) => {
    setQuickView((prev) => (prev === view ? "none" : view));
    if (view === "needs-review") {
      onSectionFilterChange("all");
      onStatusFilterChange("in-progress");
    } else {
      onSectionFilterChange("all");
      onStatusFilterChange("all");
    }
  };

  const quickAccess = [
    {
      id: "favorites" as const,
      icon: Star,
      label: "Favorites",
      count: favoriteDocs.length,
      docs: favoriteDocs,
    },
    {
      id: "recent" as const,
      icon: Clock,
      label: "Recent updates",
      count: recentDocs.length,
      docs: recentDocs.slice(0, 10),
    },
    {
      id: "needs-review" as const,
      icon: AlertCircle,
      label: "Needs review",
      count: needsReviewDocs.length,
      docs: needsReviewDocs.slice(0, 10),
    },
  ];

  const filterControls = (
    <div className="space-y-2">
      <div>
        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
          Section
        </p>
        <div className="flex flex-wrap gap-1">
          {sectionFilters.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                setQuickView("none");
                onSectionFilterChange(f.key);
              }}
              className={cn(
                "rounded-lg px-2.5 py-1.5 text-sm font-semibold transition-all",
                sectionFilter === f.key && quickView === "none"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted/50"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
          Status
        </p>
        <div className="flex flex-wrap gap-1">
          {statusFilters.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                setQuickView("none");
                onStatusFilterChange(f.key);
              }}
              className={cn(
                "rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all",
                statusFilter === f.key && quickView === "none"
                  ? "bg-foreground text-background shadow-sm"
                  : "bg-muted/40 text-muted-foreground hover:bg-muted/70"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const quickAccessSection = (
    <>
      <p className="mb-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">
        Quick Access
      </p>
      {quickAccess.map((item) => {
        const open = quickView === item.id;
        return (
          <div key={item.id} className="mb-1">
            <button
              type="button"
              onClick={() => toggleQuickView(item.id)}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors",
                open
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted/50"
              )}
            >
              <item.icon size={14} className={open ? "text-primary" : "text-muted-foreground/70"} />
              <span className="flex-1 text-left">{item.label}</span>
              <span className="text-sm tabular-nums text-muted-foreground/60">
                {item.count}
              </span>
              {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            </button>
            {open && (
              <div className="ml-2 mt-1 space-y-0.5 border-l border-border/40 pl-2">
                {item.docs.length === 0 ? (
                  <p className="px-2 py-1 text-xs text-muted-foreground">
                    {item.id === "favorites"
                      ? "Star docs from the tree menu"
                      : "Nothing here yet"}
                  </p>
                ) : (
                  item.docs.map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => onSelectDoc(doc.id)}
                      className={cn(
                        "flex w-full items-center gap-2 truncate rounded-md px-2 py-1 text-left text-xs transition-colors",
                        selectedDocId === doc.id
                          ? "bg-primary/10 font-semibold text-primary"
                          : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                      )}
                    >
                      <span className="shrink-0">{doc.icon || "📄"}</span>
                      <span className="truncate">{doc.title || "Untitled"}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        );
      })}
    </>
  );

  const collectionsSection = (
    <>
      <div className="mb-2 flex items-center justify-between px-1">
        <p className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
          Collections
        </p>
        <span className="text-sm tabular-nums text-muted-foreground">{collectionCount}</span>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <div className="size-5 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
        </div>
      ) : rootDocs.length === 0 ? (
        <div className="px-2 py-8 text-center">
          <p className="text-sm text-muted-foreground">No documents match these filters</p>
          <button
            type="button"
            onClick={() => {
              setQuickView("none");
              onSectionFilterChange("all");
              onStatusFilterChange("all");
            }}
            className="mt-1 text-sm text-primary hover:underline"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <CollectionTree
          docs={filteredDocs}
          rootDocs={rootDocs}
          selectedDocId={selectedDocId}
          favoriteIds={favoriteSet}
          onSelectDoc={onSelectDoc}
          onCreateDoc={onCreateDoc}
          onDeleteDoc={onDeleteDoc}
        />
      )}
    </>
  );

  return (
    <div
      className={cn(
        "relative flex h-full w-72 flex-col overflow-hidden border-r border-border/40 bg-card/70 backdrop-blur-md",
        className
      )}
    >
      <div
        className={cn(
          "relative shrink-0 border-b border-border/30 p-4 max-md:p-3",
          "max-lg:sticky max-lg:top-0 max-lg:z-10 max-lg:bg-card/95 max-lg:backdrop-blur-md"
        )}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/40 via-violet-500/20 to-transparent" />
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-foreground">
            <FileText size={18} className="text-primary" />
            Documentation
          </h2>
          <div className="flex items-center gap-1">
            {onCreateFromTemplate && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onCreateFromTemplate}
                className="size-7 p-0 text-muted-foreground hover:bg-primary/10 hover:text-primary"
                title="New from template"
              >
                <LayoutTemplate size={15} />
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onCreateDoc(null, false)}
              className="size-7 p-0 text-muted-foreground hover:bg-primary/10 hover:text-primary"
              title="New document"
            >
              <Plus size={16} />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onCreateDoc(null, true)}
              className="size-7 p-0 text-muted-foreground hover:bg-primary/10 hover:text-primary"
              title="New collection"
            >
              <FolderPlus size={16} />
            </Button>
          </div>
        </div>

        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search docs, folders, or owners..."
            className="h-10 rounded-lg border-border/60 bg-muted/30 pl-9 text-sm"
          />
        </div>

        <div className="mt-3 hidden lg:block">
          {filterControls}
        </div>

        <p className="mt-2 hidden text-xs text-muted-foreground lg:block">
          Section = Planning/Specs · Status = Draft/Published/Archived. Use ··· to move docs.
        </p>
      </div>

      <div className="flex min-h-0 flex-1 flex-col max-lg:overflow-y-auto lg:overflow-hidden">
        <div className="border-b border-border/30 p-4 pt-3 lg:hidden">
          {filterControls}
        </div>

        <div className="shrink-0 border-b border-border/30 px-4 py-3">
          {quickAccessSection}
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOverRoot(true);
          }}
          onDragLeave={() => {
            setIsDragOverRoot(false);
          }}
          onDrop={async (e) => {
            e.preventDefault();
            setIsDragOverRoot(false);
            const draggedId = e.dataTransfer.getData("text/plain");
            if (draggedId) {
              const doc = docs.find((d) => d.id === draggedId);
              if (doc && doc.parentId !== null) {
                try {
                  await updateDoc.mutateAsync({ id: draggedId, parentId: null });
                } catch (err) {
                  console.error("Failed to move to root:", err);
                }
              }
            }
          }}
          className={cn(
            "px-3 py-3 transition-all duration-250",
            "lg:min-h-0 lg:flex-1 lg:overflow-y-auto",
            isDragOverRoot &&
              "m-2 rounded-lg bg-primary/5 shadow-inner ring-2 ring-dashed ring-primary/30"
          )}
        >
          {collectionsSection}
        </div>
      </div>
    </div>
  );
}
