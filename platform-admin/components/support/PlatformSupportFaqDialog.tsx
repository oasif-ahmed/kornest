import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@ui/dialog";
import { Input } from "@ui/input";
import { Label } from "@ui/label";
import { Textarea } from "@ui/textarea";
import { Switch } from "@ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ui/select";
import type { PlatformSupportArticle } from "@shared/support";
import type { PlatformSupportArticleInput } from "@/hooks/usePlatformSupport";
import { SUPPORT_CATEGORIES } from "@shared/supportContent";

const emptyForm: PlatformSupportArticleInput = {
  categoryId: "account",
  title: "",
  summary: "",
  href: "",
  isPublished: true,
  sortOrder: 0,
};

interface PlatformSupportFaqDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  article?: PlatformSupportArticle | null;
  onSubmit: (input: PlatformSupportArticleInput) => Promise<void>;
  isSubmitting?: boolean;
}

export function PlatformSupportFaqDialog({
  open,
  onOpenChange,
  article,
  onSubmit,
  isSubmitting,
}: PlatformSupportFaqDialogProps) {
  const [form, setForm] = useState<PlatformSupportArticleInput>(emptyForm);
  const isEdit = !!article;

  useEffect(() => {
    if (open) {
      setForm(
        article
          ? {
              categoryId: article.categoryId,
              title: article.title,
              summary: article.summary,
              href: article.href ?? "",
              isPublished: article.isPublished,
              sortOrder: article.sortOrder,
            }
          : emptyForm
      );
    }
  }, [open, article]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit(form);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden border-primary/15 p-0 shadow-lg shadow-primary/10 sm:max-w-[540px]">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-primary/60 via-primary/25 to-transparent" />
        <form onSubmit={handleSubmit}>
          <DialogHeader className="border-b border-primary/10 bg-primary/[0.03] px-6 py-6 sm:px-8 sm:py-7">
            <DialogTitle className="text-xl font-bold tracking-tight text-foreground">
              {isEdit ? "Edit FAQ article" : "New FAQ article"}
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
              Articles appear in the customer Support Center when published.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 px-6 py-6 sm:px-8">
            <div className="space-y-1.5">
              <Label htmlFor="faq-category">Category</Label>
              <Select
                value={form.categoryId}
                onValueChange={(v) =>
                  setForm((f) => ({ ...f, categoryId: v as PlatformSupportArticleInput["categoryId"] }))
                }
              >
                <SelectTrigger id="faq-category" className="border-primary/20 bg-primary/5 focus:ring-primary/25">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SUPPORT_CATEGORIES.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="faq-title">Title</Label>
              <Input
                id="faq-title"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="How do I invite team members?"
                maxLength={200}
                className="border-primary/20 bg-primary/5 focus-visible:border-primary/40 focus-visible:ring-primary/25"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="faq-summary">Summary</Label>
              <Textarea
                id="faq-summary"
                value={form.summary}
                onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
                placeholder="Short answer shown in the FAQ accordion…"
                rows={4}
                maxLength={2000}
                required
                className="resize-none border-primary/20 bg-primary/5 focus-visible:border-primary/40 focus-visible:ring-primary/25"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="faq-href">Optional link (href)</Label>
              <Input
                id="faq-href"
                value={form.href ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, href: e.target.value }))}
                placeholder="https://…"
                maxLength={2048}
                className="border-primary/20 bg-primary/5 focus-visible:border-primary/40 focus-visible:ring-primary/25"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="faq-sort">Sort order</Label>
                <Input
                  id="faq-sort"
                  type="number"
                  value={form.sortOrder ?? 0}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, sortOrder: parseInt(e.target.value, 10) || 0 }))
                  }
                  className="border-primary/20 bg-primary/5 focus-visible:border-primary/40 focus-visible:ring-primary/25"
                />
              </div>
              <div className="flex items-end gap-3 pb-2">
                <Switch
                  id="faq-published"
                  checked={form.isPublished !== false}
                  onCheckedChange={(checked) => setForm((f) => ({ ...f, isPublished: checked }))}
                />
                <Label htmlFor="faq-published" className="cursor-pointer">
                  Published
                </Label>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 border-t border-primary/10 bg-primary/[0.03] px-6 py-5 sm:gap-2 sm:px-8">
            <Button type="button" variant="outline" className="border-primary/20 hover:bg-primary/5" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || !form.title.trim() || !form.summary.trim()} className="shadow-md shadow-primary/15">
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Saving…
                </>
              ) : isEdit ? (
                "Save changes"
              ) : (
                "Create article"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
