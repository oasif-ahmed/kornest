import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DOC_TEMPLATES, type DocTemplate } from "@/lib/docTemplates";
import { cn } from "@/lib/utils";
import { FileText, LayoutTemplate } from "lucide-react";

interface TemplatePickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (template: DocTemplate) => void;
  /** Optional blank-doc action shown alongside templates */
  onSelectBlank?: () => void;
}

export function TemplatePicker({
  open,
  onOpenChange,
  onSelect,
  onSelectBlank,
}: TemplatePickerProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-md:max-h-[90dvh] max-h-[85vh] flex-col gap-0 overflow-hidden border-border/40 p-0 shadow-[0_24px_60px_rgba(15,23,42,0.15)] max-md:w-[calc(100vw-1rem)] max-md:max-w-[calc(100vw-1rem)] sm:max-w-2xl">
        <DialogHeader className="shrink-0 border-b border-border/40 bg-muted/30 p-4 md:p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-primary/20 bg-primary/10 p-2.5 text-primary">
              <LayoutTemplate size={22} />
            </div>
            <div>
              <DialogTitle className="text-lg font-extrabold text-foreground md:text-xl">
                New from template
              </DialogTitle>
              <DialogDescription className="mt-1 text-sm text-muted-foreground">
                Start with a structured outline for PRDs, specs, meetings, RFCs, or retros.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {onSelectBlank && (
              <button
                type="button"
                onClick={() => {
                  onSelectBlank();
                  onOpenChange(false);
                }}
                className={cn(
                  "group flex flex-col items-start gap-2 rounded-lg border border-dashed border-border/60 bg-muted/20 p-4 text-left transition-all",
                  "hover:border-primary/30 hover:bg-primary/5"
                )}
              >
                <div className="flex size-10 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground group-hover:text-primary">
                  <FileText size={18} />
                </div>
                <div>
                  <p className="font-extrabold text-foreground">Blank document</p>
                  <p className="mt-1 text-sm text-muted-foreground">Start empty and write from scratch.</p>
                </div>
              </button>
            )}

            {DOC_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  onSelect(tpl);
                  onOpenChange(false);
                }}
                className={cn(
                  "group flex flex-col items-start gap-2 rounded-lg border border-border/40 bg-card/80 p-4 text-left transition-all",
                  "hover:border-primary/25 hover:shadow-[0_8px_24px_rgba(15,23,42,0.08)]"
                )}
              >
                <span className="text-2xl" aria-hidden>
                  {tpl.icon}
                </span>
                <div>
                  <p className="font-extrabold text-foreground">{tpl.label}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {tpl.description}
                  </p>
                  <p className="mt-2 text-[10px] font-bold uppercase tracking-wide text-muted-foreground/80">
                    {tpl.category === "planning"
                      ? "Planning"
                      : tpl.category === "specs"
                        ? "Specs"
                        : "General"}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
