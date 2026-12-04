import { useState, useCallback, useMemo, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { DocSidebar } from "@/components/docs/DocSidebar";
import { DocEditor } from "@/components/docs/DocEditor";
import { DocDetails } from "@/components/docs/DocDetails";
import { TemplatePicker } from "@/components/docs/TemplatePicker";
import { useDocs, useDoc, useCreateDoc, useDeleteDoc } from "@/hooks/useDocs";
import { getDocTemplate, type DocTemplate } from "@/lib/docTemplates";
import {
  PanelRightClose,
  PanelRightOpen,
  Maximize2,
  Minimize2,
  PanelLeftOpen,
  ArrowLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "sonner";

import { DocsHome } from "@/components/docs/DocsHome";
import { CollectionDetail } from "@/components/docs/CollectionDetail";

export default function Docs() {
  const { id: docId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: docs = [], isLoading } = useDocs({ includeDeleted: true });
  const { data: currentDoc } = useDoc(docId);
  const createDoc = useCreateDoc();
  const deleteDoc = useDeleteDoc();
  const [showDetails, setShowDetails] = useState(true);
  const [focusMode, setFocusMode] = useState(false);
  const [sectionFilter, setSectionFilter] = useState<"all" | "planning" | "specs">("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "draft" | "in-progress" | "published" | "archived"
  >("all");
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);
  const [templateParentId, setTemplateParentId] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [mobileDetailsOpen, setMobileDetailsOpen] = useState(false);

  // Leave focus mode when navigating away from a document
  useEffect(() => {
    if (!docId) setFocusMode(false);
  }, [docId]);

  useEffect(() => {
    if (!focusMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFocusMode(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [focusMode]);

  const handleCreateDoc = useCallback(
    async (
      parentId: string | null = null,
      isCollection = false,
      opts?: { templateId?: string }
    ) => {
      try {
        const tpl = opts?.templateId ? getDocTemplate(opts.templateId) : undefined;
        const doc = await createDoc.mutateAsync({
          title: tpl?.defaultTitle ?? (isCollection ? "New Collection" : "Untitled"),
          icon: tpl?.icon ?? (isCollection ? "📁" : "📄"),
          isCollection,
          parentId,
          ...(tpl
            ? {
                template: tpl.id,
                content: tpl.content,
                category: tpl.category,
                tags: tpl.tags,
              }
            : {}),
        });
        if (!isCollection) {
          navigate(`/docs/${doc.id}`);
        }
      } catch (error) {
        console.error("Failed to create doc:", error);
        toast.error("Failed to create document");
      }
    },
    [createDoc, navigate]
  );

  const openTemplatePicker = useCallback((parentId: string | null = null) => {
    setTemplateParentId(parentId);
    setTemplatePickerOpen(true);
  }, []);

  const handleTemplateSelect = useCallback(
    (template: DocTemplate) => {
      void handleCreateDoc(templateParentId, false, { templateId: template.id });
    },
    [handleCreateDoc, templateParentId]
  );

  const handleDeleteDoc = useCallback(async (id: string) => {
    try {
      await deleteDoc.mutateAsync(id);
      toast.success("Moved to trash");
      if (docId === id) {
        navigate("/docs");
      }
    } catch (error) {
      console.error("Failed to delete doc:", error);
      toast.error(error instanceof Error ? error.message : "Failed to delete");
    }
  }, [deleteDoc, docId, navigate]);

  const handleSelectDoc = useCallback((id: string) => {
    navigate(`/docs/${id}`);
    setMobileSidebarOpen(false);
  }, [navigate]);

  const sidebarProps = {
    docs,
    isLoading,
    selectedDocId: docId,
    sectionFilter,
    onSectionFilterChange: setSectionFilter,
    statusFilter,
    onStatusFilterChange: setStatusFilter,
    onSelectDoc: handleSelectDoc,
    onCreateDoc: handleCreateDoc,
    onCreateFromTemplate: () => openTemplatePicker(null),
    onDeleteDoc: handleDeleteDoc,
  };

  const mobileChromeTitle = docId
    ? currentDoc?.title || "Untitled"
    : "Documentation";

  const canShowDocDetails = Boolean(docId && !currentDoc?.isCollection && !focusMode);

  const canFocus = useMemo(
    () => Boolean(docId) && !currentDoc?.isCollection,
    [docId, currentDoc?.isCollection]
  );

  return (
    <MainLayout hideChrome={focusMode}>
      <div className="relative flex h-full min-h-0 bg-background">
        <div className="ui-shell-bg" />

        <div className="relative z-10 flex min-h-0 flex-1">
        {/* Left: Doc Sidebar — desktop rail */}
        {!focusMode && (
          <DocSidebar {...sidebarProps} className="hidden h-full lg:flex" />
        )}

        {!focusMode && (
          <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
            <SheetContent side="left" className="w-[min(100vw,18rem)] p-0 sm:max-w-[18rem]">
              <SheetHeader className="sr-only">
                <SheetTitle>Documentation navigation</SheetTitle>
              </SheetHeader>
              <DocSidebar {...sidebarProps} className="h-full w-full border-r-0" />
            </SheetContent>
          </Sheet>
        )}

        {/* Center */}
        <div className="flex min-w-0 flex-1 flex-col">
          {!focusMode && (
            <div className="sticky top-0 z-20 flex items-center gap-1.5 border-b border-border/40 bg-card/80 px-3 py-2 backdrop-blur-md lg:hidden">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-9 shrink-0 text-muted-foreground"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open documentation menu"
              >
                <PanelLeftOpen className="size-4" />
              </Button>
              {docId && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-9 shrink-0 text-muted-foreground"
                  onClick={() => navigate("/docs")}
                  aria-label="Back to docs home"
                >
                  <ArrowLeft className="size-4" />
                </Button>
              )}
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
                {mobileChromeTitle}
              </span>
              {canShowDocDetails && canFocus && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-9 shrink-0 text-muted-foreground"
                  onClick={() => setFocusMode(true)}
                  aria-label="Enter focus mode"
                >
                  <Maximize2 className="size-4" />
                </Button>
              )}
              {canShowDocDetails && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-9 shrink-0 text-muted-foreground"
                  onClick={() => setMobileDetailsOpen(true)}
                  aria-label="Open document details"
                >
                  <PanelRightOpen className="size-4" />
                </Button>
              )}
            </div>
          )}

          {docId ? (
            <>
              {/* Toolbar — desktop */}
              {!currentDoc?.isCollection && (
                <div className="relative hidden items-center justify-between gap-2 border-b border-border/40 bg-card/70 px-4 py-2.5 backdrop-blur-md lg:flex">
                  <div className="min-w-0">
                    {focusMode && (
                      <p className="truncate text-xs font-medium text-muted-foreground">
                        Focus mode · press Esc to exit
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {canFocus && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setFocusMode((v) => !v)}
                        className="h-9 gap-1.5 px-2.5 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                        title={focusMode ? "Exit focus mode (Esc)" : "Expand document only"}
                      >
                        {focusMode ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                        <span className="text-xs font-semibold">
                          {focusMode ? "Exit" : "Expand"}
                        </span>
                      </Button>
                    )}
                    {!focusMode && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowDetails(!showDetails)}
                        className="size-9 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                        title={showDetails ? "Hide details" : "Show details"}
                      >
                        {showDetails ? <PanelRightClose size={18} /> : <PanelRightOpen size={18} />}
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {focusMode && canFocus && (
                <div className="relative flex items-center justify-between gap-2 border-b border-border/40 bg-card/70 px-3 py-2 backdrop-blur-md lg:hidden">
                  <p className="truncate text-xs font-medium text-muted-foreground">
                    Focus mode · press Esc to exit
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setFocusMode(false)}
                    className="h-9 gap-1.5 px-2.5 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  >
                    <Minimize2 size={18} />
                    <span className="text-xs font-semibold">Exit</span>
                  </Button>
                </div>
              )}

              {currentDoc?.isCollection ? (
                <CollectionDetail 
                    collection={currentDoc} 
                    docs={docs}
                    onSelectDoc={handleSelectDoc}
                    onCreateDoc={(parentId) => handleCreateDoc(parentId, false)}
                    onCreateFromTemplate={(parentId) => openTemplatePicker(parentId)}
                />
              ) : (
                <DocEditor docId={docId} focusMode={focusMode} />
              )}
            </>
          ) : (
            <DocsHome 
              docs={docs} 
              onCreate={handleCreateDoc}
              onCreateFromTemplate={() => openTemplatePicker(null)}
              onSelectDoc={handleSelectDoc} 
            />
          )}
        </div>


        {/* Right: Details Panel — desktop */}
        {docId && showDetails && !focusMode && (
          <div className="hidden h-full shrink-0 lg:block">
            <DocDetails docId={docId} docs={docs} />
          </div>
        )}

        {canShowDocDetails && (
          <Sheet open={mobileDetailsOpen} onOpenChange={setMobileDetailsOpen}>
            <SheetContent side="right" className="w-full max-w-sm p-0 lg:hidden">
              <SheetHeader className="sr-only">
                <SheetTitle>Document details</SheetTitle>
              </SheetHeader>
              <DocDetails docId={docId!} docs={docs} className="h-full w-full border-l-0" />
            </SheetContent>
          </Sheet>
        )}
        </div>
      </div>

      <TemplatePicker
        open={templatePickerOpen}
        onOpenChange={setTemplatePickerOpen}
        onSelect={handleTemplateSelect}
        onSelectBlank={() => void handleCreateDoc(templateParentId, false)}
      />
    </MainLayout>
  );
}
