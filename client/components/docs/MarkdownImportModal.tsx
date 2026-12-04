import { useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { convertMarkdownToPlainText, convertMarkdownToHtml } from "@/lib/markdown";
import { FileText, Copy, Check, FileCode, CheckSquare, Sparkles } from "lucide-react";
import { toast } from "sonner";

interface MarkdownImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  fileName: string;
  fileSize: string;
  rawMarkdown: string;
  onConfirm: (html: string, mode: "replace" | "insert") => void;
}

export function MarkdownImportModal({
  isOpen,
  onClose,
  fileName,
  fileSize,
  rawMarkdown,
  onConfirm,
}: MarkdownImportModalProps) {
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<"preview" | "raw">("preview");

  const plainText = useMemo(() => {
    return convertMarkdownToPlainText(rawMarkdown);
  }, [rawMarkdown]);

  const html = useMemo(() => {
    return convertMarkdownToHtml(rawMarkdown);
  }, [rawMarkdown]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(plainText);
      setCopied(true);
      toast.success("Converted plain text copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy text");
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex h-[80vh] w-[90vw] max-w-3xl flex-col gap-0 overflow-hidden border-border/40 p-0 shadow-[0_24px_60px_rgba(15,23,42,0.15)]">
        <DialogHeader className="border-b border-border/40 bg-muted/30 p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-primary/20 bg-primary/10 p-2.5 text-primary">
              <Sparkles size={22} className="animate-pulse" />
            </div>
            <div>
              <DialogTitle className="flex items-center gap-2 text-xl font-extrabold text-foreground">
                Import Markdown Document
              </DialogTitle>
              <DialogDescription className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">{fileName}</span>
                <span>•</span>
                <span>{fileSize}</span>
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col p-6">
          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as "preview" | "raw")}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="mb-3 flex shrink-0 items-center justify-between">
              <TabsList className="rounded-lg border border-border/40 bg-muted/50 p-0.5">
                <TabsTrigger
                  value="preview"
                  className="gap-2 px-3 py-1.5 text-sm font-semibold data-[state=active]:bg-card data-[state=active]:text-primary"
                >
                  <FileText size={13} />
                  Rich Preview
                </TabsTrigger>
                <TabsTrigger
                  value="raw"
                  className="gap-2 px-3 py-1.5 text-sm font-semibold data-[state=active]:bg-card"
                >
                  <FileCode size={13} />
                  Markdown Source
                </TabsTrigger>
              </TabsList>

              {activeTab === "preview" && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleCopy}
                  className="h-9 gap-1.5 rounded-lg px-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-primary"
                >
                  {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                  {copied ? "Copied" : "Copy text"}
                </Button>
              )}
            </div>

            <div className="relative min-h-0 flex-1 overflow-hidden rounded-lg border border-border/40 bg-muted/20">
              <TabsContent
                value="preview"
                className="m-0 h-full select-text overflow-y-auto p-6 font-sans text-sm leading-relaxed text-foreground selection:bg-primary/20 tiptap-editor"
              >
                <div 
                  className="ProseMirror prose prose-slate dark:prose-invert max-w-none" 
                  dangerouslySetInnerHTML={{ __html: html || "<p class='italic text-muted-foreground'>No preview content.</p>" }} 
                />
              </TabsContent>
              <TabsContent
                value="raw"
                className="m-0 h-full select-text overflow-y-auto whitespace-pre bg-muted/30 p-4 font-mono text-sm text-neutral-400"
              >
                {rawMarkdown}
              </TabsContent>
            </div>
          </Tabs>
        </div>

        <DialogFooter className="flex shrink-0 flex-col items-center justify-between gap-2 border-t border-border/40 bg-muted/30 p-6 sm:flex-row">
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <CheckSquare size={12} className="text-primary" />
            Checklists, tables, and typography are styled automatically.
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <Button
              variant="outline"
              onClick={onClose}
              className="h-10 flex-1 border-border/60 text-sm sm:flex-none"
            >
              Cancel
            </Button>
            <Button
              variant="outline"
              onClick={() => onConfirm(html, "insert")}
              className="h-10 flex-1 border-primary/30 text-sm text-primary hover:bg-primary/5 sm:flex-none"
            >
              Insert at Cursor
            </Button>
            <Button
              onClick={() => onConfirm(html, "replace")}
              className="h-10 flex-1 bg-primary text-sm text-primary-foreground shadow-sm shadow-primary/10 sm:flex-none hover:bg-primary/95"
            >
              Replace Entire Doc
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
