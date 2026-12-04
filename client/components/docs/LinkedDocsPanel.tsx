import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Doc,
  useDocs,
  useLinkDocItem,
  useUnlinkDocItem,
  type DocLinkedItem,
} from "@/hooks/useDocs";
import { FileText, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface LinkedDocsPanelProps {
  itemId: string;
  itemType: Extract<DocLinkedItem["itemType"], "task" | "sprint" | "project">;
  itemTitle?: string;
  className?: string;
  compact?: boolean;
}

export function LinkedDocsPanel({
  itemId,
  itemType,
  itemTitle,
  className,
  compact,
}: LinkedDocsPanelProps) {
  const { data: docs = [] } = useDocs({ includeDeleted: false });
  const linkItem = useLinkDocItem();
  const unlinkItem = useUnlinkDocItem();
  const [showPicker, setShowPicker] = useState(false);

  const linkedDocs = useMemo(() => {
    return docs.filter(
      (d) =>
        !d.isCollection &&
        !d.deletedAt &&
        (d.linkedItems || []).some(
          (item) =>
            item.itemType === itemType && String(item.itemId) === String(itemId)
        )
    );
  }, [docs, itemId, itemType]);

  const linkableDocs = useMemo(() => {
    const linkedIds = new Set(linkedDocs.map((d) => d.id));
    return docs.filter(
      (d) => !d.isCollection && !d.deletedAt && !linkedIds.has(d.id)
    );
  }, [docs, linkedDocs]);

  const handleLink = async (doc: Doc) => {
    try {
      await linkItem.mutateAsync({
        docId: doc.id,
        itemId,
        itemType,
        title: itemTitle,
      });
      toast.success("Document linked");
      setShowPicker(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to link");
    }
  };

  const handleUnlink = async (docId: string) => {
    try {
      await unlinkItem.mutateAsync({ docId, itemId, itemType });
      toast.success("Document unlinked");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to unlink");
    }
  };

  return (
    <div className={cn(!compact && "space-y-2", className)}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3
          className={cn(
            "flex items-center gap-1.5 font-semibold uppercase tracking-wide text-muted-foreground",
            compact ? "text-xs" : "text-sm"
          )}
        >
          <FileText size={12} />
          Linked docs
          <span className="font-medium normal-case tracking-normal text-muted-foreground/70">
            ({linkedDocs.length})
          </span>
        </h3>
        <button
          type="button"
          onClick={() => setShowPicker((v) => !v)}
          className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
          aria-label="Link a document"
        >
          <Plus size={14} />
        </button>
      </div>

      {showPicker && (
        <div className="mb-2 max-h-36 space-y-0.5 overflow-y-auto rounded-lg border border-border/40 bg-muted/30 p-2">
          {linkableDocs.length === 0 ? (
            <p className="px-2 py-1 text-xs italic text-muted-foreground">
              No documents available to link
            </p>
          ) : (
            linkableDocs.slice(0, 40).map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => void handleLink(doc)}
                className="flex w-full items-center gap-2 truncate rounded px-2 py-1.5 text-left text-xs text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
              >
                <span>{doc.icon || "📄"}</span>
                <span className="truncate">{doc.title || "Untitled"}</span>
              </button>
            ))
          )}
        </div>
      )}

      {linkedDocs.length === 0 && !showPicker ? (
        <p className="text-xs italic text-muted-foreground">
          No linked documents. Link from here or Docs → Linked Items.
        </p>
      ) : (
        <div className="space-y-1.5">
          {linkedDocs.map((doc) => (
            <div
              key={doc.id}
              className="group flex items-center gap-2 rounded-lg border border-border/40 bg-muted/20 px-2.5 py-2 transition-colors hover:bg-muted/40"
            >
              <span className="shrink-0 text-sm">{doc.icon || "📄"}</span>
              <Link to={`/docs/${doc.id}`} className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground hover:text-primary">
                  {doc.title || "Untitled"}
                </p>
              </Link>
              <button
                type="button"
                onClick={() => void handleUnlink(doc.id)}
                className="rounded p-1 text-muted-foreground opacity-0 transition-all hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
                aria-label="Unlink document"
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
