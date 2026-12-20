import { useEffect, useCallback, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Highlight from "@tiptap/extension-highlight";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { common, createLowlight } from "lowlight";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableHeader } from "@tiptap/extension-table-header";
import { TableCell } from "@tiptap/extension-table-cell";
import { SlashCommands } from "./SlashCommandMenu";
import { useDoc, useUpdateDoc, useRestoreDoc, removeDocFromListCache } from "@/hooks/useDocs";
import { useAuth } from "@/hooks/useAuth";
import { useQueryClient } from "@tanstack/react-query";
import { uploadOrgFile } from "@/lib/upload";
import { cn } from "@/lib/utils";
import {
  Bold,
  Italic,
  Strikethrough,
  Code,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  CheckSquare,
  Quote,
  Minus,
  Highlighter,
  Loader2,
  FileUp,
  Sparkles,
  Download,
  Undo2,
  Redo2,
  Eye,
  Lock,
  ImageIcon,
  Paperclip,
} from "lucide-react";

const lowlight = createLowlight(common);

const CODE_LANGUAGES = [
  { value: "javascript", label: "JavaScript" },
  { value: "typescript", label: "TypeScript" },
  { value: "tsx", label: "TSX" },
  { value: "python", label: "Python" },
  { value: "json", label: "JSON" },
  { value: "bash", label: "Bash" },
  { value: "css", label: "CSS" },
  { value: "html", label: "HTML" },
  { value: "sql", label: "SQL" },
  { value: "plaintext", label: "Plain text" },
];
import { MarkdownImportModal } from "./MarkdownImportModal";
import { convertMarkdownToPlainText, convertMarkdownToHtml } from "@/lib/markdown";
import { exportDoc, htmlToMarkdown, type DocExportFormat } from "@/lib/docExport";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function convertPlainTextToTiptapHtml(plainText: string): string {
  const lines = plainText.split("\n");
  const htmlBlocks: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const nextLine = i + 1 < lines.length ? lines[i + 1].trim() : "";

    // 1. Check if the current line is followed by a Level 1 Heading underline (===)
    if (nextLine.length > 0 && /^[=]+$/.test(nextLine)) {
      htmlBlocks.push(`<h1>${escapeHtml(line)}</h1>`);
      i += 2; // skip both the text and the underline
      continue;
    }
    // 2. Check if the current line is followed by a Level 2 Heading underline (---)
    else if (nextLine.length > 0 && /^[\-]+$/.test(nextLine) && !line.trim().startsWith("|")) {
      htmlBlocks.push(`<h2>${escapeHtml(line)}</h2>`);
      i += 2; // skip both the text and the underline
      continue;
    }
    // 3. Check if the current line is followed by a Level 3 Heading underline (~~~)
    else if (nextLine.length > 0 && /^[\~]+$/.test(nextLine)) {
      htmlBlocks.push(`<h3>${escapeHtml(line)}</h3>`);
      i += 2; // skip both the text and the underline
      continue;
    }
    // 4. Check if it's a table line
    else if (line.trim().startsWith("|") && line.trim().endsWith("|")) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("|") && lines[i].trim().endsWith("|")) {
        tableLines.push(lines[i]);
        i++;
      }
      const tableContent = tableLines.map(l => escapeHtml(l)).join("\n");
      htmlBlocks.push(`<pre><code>${tableContent}</code></pre>`);
    }
    // 5. Check if it's an indented code line (starts with 2 spaces and not a list or checklist)
    else if (line.startsWith("  ") && line.trim().length > 0 && !line.trim().startsWith("•") && !line.trim().startsWith("[ ]") && !line.trim().startsWith("[x]")) {
      const codeLines: string[] = [];
      while (i < lines.length && lines[i].startsWith("  ") && lines[i].trim().length > 0 && !lines[i].trim().startsWith("•") && !lines[i].trim().startsWith("[ ]") && !lines[i].trim().startsWith("[x]")) {
        codeLines.push(lines[i]);
        i++;
      }
      const codeContent = codeLines.map(l => escapeHtml(l)).join("\n");
      htmlBlocks.push(`<pre><code>${codeContent}</code></pre>`);
    }
    // 6. Check if it's a regular line
    else {
      if (line.trim() === "") {
        htmlBlocks.push("<p><br></p>");
      } else {
        htmlBlocks.push(`<p>${escapeHtml(line)}</p>`);
      }
      i++;
    }
  }

  return htmlBlocks.join("");
}

interface DocEditorProps {
  docId: string;
  /** Wider layout when sidebars are hidden */
  focusMode?: boolean;
}

export function DocEditor({ docId, focusMode = false }: DocEditorProps) {
  const { data: doc, isLoading, error, isError } = useDoc(docId);
  const updateDoc = useUpdateDoc();
  const restoreDoc = useRestoreDoc();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const saveTimeout = useRef<ReturnType<typeof setTimeout>>();
  const [title, setTitle] = useState("");
  const [icon, setIcon] = useState("📄");
  const [saving, setSaving] = useState(false);
  const [accessRevoked, setAccessRevoked] = useState(false);
  const hadAccessRef = useRef(false);
  const lastDocId = useRef<string>();
  const isApplyingContent = useRef(false);
  const debouncedSaveRef = useRef<(data: Record<string, any>) => void>();

  const canEdit =
    !doc?.deletedAt &&
    (doc?.permissions?.canEdit ??
      (user?.id === doc?.createdBy?.id ||
        user?.role === "owner" ||
        user?.role === "admin" ||
        (doc?.collaborators || []).some((c) => c.id === user?.id)));

  // Markdown import state
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importFileName, setImportFileName] = useState("");
  const [importFileSize, setImportFileSize] = useState("");
  const [importRawMarkdown, setImportRawMarkdown] = useState("");
  const [uploadingMedia, setUploadingMedia] = useState(false);

  const [isDragging, setIsDragging] = useState(false);
  const dragCounter = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<ReturnType<typeof useEditor>>(null);

  const isMarkdownFile = (file: File) =>
    file.name.endsWith(".md") ||
    file.name.endsWith(".txt") ||
    file.type === "text/markdown" ||
    file.type === "text/plain";

  const isImageFile = (file: File) =>
    file.type.startsWith("image/") ||
    /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(file.name);

  // File import and conversion handlers
  const processFile = async (file: File) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setImportFileName(file.name);
      setImportFileSize(formatBytes(file.size));
      setImportRawMarkdown(text);
      setIsImportModalOpen(true);
    };
    reader.readAsText(file);
  };

  const formatBytes = (bytes: number, decimals = 2) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i];
  };

  const insertUploadedFile = useCallback(
    async (file: File) => {
      const ed = editorRef.current;
      if (!ed || !canEdit) return;

      setUploadingMedia(true);
      try {
        const result = await uploadOrgFile(file, {
          source: "doc",
          sourceId: docId,
          queryClient,
          userId: user?.id,
        });

        if (isImageFile(file) || result.type === "image") {
          ed.chain()
            .focus()
            .setImage({ src: result.url, alt: file.name })
            .run();
        } else {
          ed.chain()
            .focus()
            .insertContent({
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: `📎 ${result.name || file.name}`,
                  marks: [
                    {
                      type: "link",
                      attrs: {
                        href: result.url,
                        target: "_blank",
                        rel: "noopener noreferrer",
                      },
                    },
                  ],
                },
                {
                  type: "text",
                  text: ` (${formatBytes(result.sizeBytes || file.size)})`,
                },
              ],
            })
            .run();
        }
        toast.success(isImageFile(file) ? "Image uploaded" : "File attached");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Upload failed");
      } finally {
        setUploadingMedia(false);
      }
    },
    [canEdit, docId, queryClient, user?.id]
  );

  const insertUploadedFileRef = useRef(insertUploadedFile);
  insertUploadedFileRef.current = insertUploadedFile;

  const handleImportConfirm = (html: string, mode: "replace" | "insert") => {
    if (!editor || !canEdit) return;

    if (mode === "replace") {
      editor.commands.setContent(html);
      debouncedSave({ content: editor.getJSON() });
      toast.success("Document content replaced with imported Markdown!");
    } else {
      editor.commands.insertContent(html);
      debouncedSave({ content: editor.getJSON() });
      toast.success("Imported Markdown inserted at cursor!");
    }
    setIsImportModalOpen(false);
  };

  const handleCleanEditorMarkdown = () => {
    if (!editor || !canEdit) return;

    const rawHtml = editor.getHTML();
    const markdown = htmlToMarkdown(rawHtml);
    const html = convertMarkdownToHtml(markdown);

    editor.commands.setContent(html);
    debouncedSave({ content: editor.getJSON() });
    toast.success("Converted editor Markdown to clean rich formatting!");
  };

  const handleExport = async (format: DocExportFormat) => {
    if (!editor) return;
    if (!editor.getText().trim()) {
      toast.error("Document is empty — nothing to export.");
      return;
    }
    try {
      await exportDoc(editor, title || "Untitled", format);
      if (format === "pdf") {
        toast.success("Use your browser print dialog to save as PDF.");
      } else if (format === "google-docs") {
        const pasteShortcut =
          typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform)
            ? "⌘V"
            : "Ctrl+V";
        toast.success(`Document copied. In the new Google Docs tab, press ${pasteShortcut} to paste.`, {
          duration: 8000,
        });
      } else {
        toast.success(`Exported as ${format.toUpperCase()}`);
      }
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Export failed");
    }
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    dragCounter.current = 0;
    if (!canEdit) return;

    const files = e.dataTransfer.files;
    if (!files?.length) return;

    const file = files[0];
    if (isMarkdownFile(file)) {
      await processFile(file);
      return;
    }
    if (isImageFile(file) || !file.type.startsWith("text/")) {
      await insertUploadedFile(file);
      return;
    }
    toast.error("Drop an image, file, or Markdown (.md / .txt) document.");
  };

  const editor = useEditor({
    editable: true,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        codeBlock: false,
      }),
      Placeholder.configure({
        placeholder: ({ node }) => {
          if (node.type.name === "heading") {
            return "Heading";
          }
          return 'Type "/" for commands, or start writing...';
        },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Highlight.configure({ multicolor: true }),
      CodeBlockLowlight.configure({
        lowlight,
        defaultLanguage: "typescript",
      }),
      Image.configure({
        inline: false,
        allowBase64: false,
        HTMLAttributes: {
          class: "doc-editor-image",
        },
      }),
      Link.configure({
        openOnClick: true,
        HTMLAttributes: {
          class: "doc-editor-link",
        },
      }),
      Table.configure({
        resizable: true,
      }),
      TableRow,
      TableHeader,
      TableCell,
      SlashCommands as any,
    ],
    editorProps: {
      attributes: {
        class: "prose prose-slate dark:prose-invert max-w-none focus:outline-none min-h-[300px] px-0",
      },
      handlePaste: (_view, event) => {
        const items = event.clipboardData?.items;
        if (!items) return false;
        for (const item of Array.from(items)) {
          if (item.type.startsWith("image/")) {
            const file = item.getAsFile();
            if (file) {
              event.preventDefault();
              void insertUploadedFileRef.current?.(file);
              return true;
            }
          }
        }
        return false;
      },
    },
    onUpdate: ({ editor }) => {
      // Ignore programmatic loads — only persist real user edits
      if (isApplyingContent.current) return;
      debouncedSaveRef.current?.({ content: editor.getJSON() });
    },
  });

  editorRef.current = editor;

  // Keep TipTap editable state in sync with permissions
  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!!canEdit);
  }, [editor, canEdit]);

  // Detect access revoked while viewing (collaborator removed from private doc)
  useEffect(() => {
    if (doc) {
      hadAccessRef.current = true;
      setAccessRevoked(false);
    } else if (isError && hadAccessRef.current) {
      setAccessRevoked(true);
      removeDocFromListCache(queryClient, docId);
    } else if (isError) {
      setAccessRevoked(false);
    }
  }, [isError, doc, docId, queryClient]);

  // Reset access tracking when navigating to another doc
  useEffect(() => {
    hadAccessRef.current = false;
    setAccessRevoked(false);
    lastDocId.current = undefined;
  }, [docId]);

  // Load doc content into editor when doc changes; also sync title/content when remote updates
  useEffect(() => {
    if (doc && editor) {
      setTitle(doc.title);
      setIcon(doc.icon);
      if (lastDocId.current !== doc.id) {
        isApplyingContent.current = true;
        if (doc.content) {
          editor.commands.setContent(doc.content, { emitUpdate: false });
          lastDocId.current = doc.id;
        } else {
          editor.commands.setContent("", { emitUpdate: false });
          if (doc.content !== undefined) {
            lastDocId.current = doc.id;
          }
        }
        queueMicrotask(() => {
          isApplyingContent.current = false;
        });
      } else if (doc.content && !editor.isFocused) {
        const currentJson = JSON.stringify(editor.getJSON());
        const remoteJson = typeof doc.content === "string" ? doc.content : JSON.stringify(doc.content);
        if (currentJson !== remoteJson) {
          isApplyingContent.current = true;
          editor.commands.setContent(doc.content, { emitUpdate: false });
          queueMicrotask(() => {
            isApplyingContent.current = false;
          });
        }
      }
    }
  }, [doc, editor]);

  const debouncedSave = useCallback((data: Record<string, any>) => {
    if (!canEdit) {
      toast.error("You don’t have editor access on this document.");
      return;
    }
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    saveTimeout.current = setTimeout(async () => {
      try {
        setSaving(true);
        await updateDoc.mutateAsync({ id: docId, ...data });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to save";
        toast.error(
          /permission/i.test(message)
            ? "You don’t have editor access on this document."
            : message
        );
      } finally {
        setSaving(false);
      }
    }, 800);
  }, [docId, updateDoc, canEdit]);

  debouncedSaveRef.current = debouncedSave;

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (!canEdit) return;
    setTitle(e.target.value);
    debouncedSave({ title: e.target.value });
  };

  const adjustHeight = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      editor?.commands.focus("start");
    }
  };

  const isCodeBlockActive = editor?.isActive("codeBlock");
  const codeLanguage =
    (editor?.getAttributes("codeBlock").language as string) || "typescript";

  const toolbarGroups = [
    {
      id: "history",
      items: [
        { label: "Undo", icon: Undo2, action: () => editor?.chain().undo().run(), disabled: !editor?.can().undo() },
        { label: "Redo", icon: Redo2, action: () => editor?.chain().redo().run(), disabled: !editor?.can().redo() },
      ]
    },
    {
      id: "headings",
      items: [
        { label: "Heading 1", icon: Heading1, action: () => editor?.chain().focus().toggleHeading({ level: 1 }).run(), isActive: editor?.isActive("heading", { level: 1 }) },
        { label: "Heading 2", icon: Heading2, action: () => editor?.chain().focus().toggleHeading({ level: 2 }).run(), isActive: editor?.isActive("heading", { level: 2 }) },
        { label: "Heading 3", icon: Heading3, action: () => editor?.chain().focus().toggleHeading({ level: 3 }).run(), isActive: editor?.isActive("heading", { level: 3 }) },
      ]
    },
    {
      id: "lists",
      items: [
        { label: "Bullet List", icon: List, action: () => editor?.chain().focus().toggleBulletList().run(), isActive: editor?.isActive("bulletList") },
        { label: "Numbered List", icon: ListOrdered, action: () => editor?.chain().focus().toggleOrderedList().run(), isActive: editor?.isActive("orderedList") },
        { label: "Task List", icon: CheckSquare, action: () => editor?.chain().focus().toggleTaskList().run(), isActive: editor?.isActive("taskList") },
      ]
    },
    {
      id: "blocks",
      items: [
        { label: "Blockquote", icon: Quote, action: () => editor?.chain().focus().toggleBlockquote().run(), isActive: editor?.isActive("blockquote") },
        { label: "Code Block", icon: Code, action: () => editor?.chain().focus().toggleCodeBlock().run(), isActive: editor?.isActive("codeBlock") },
        { label: "Divider", icon: Minus, action: () => editor?.chain().focus().setHorizontalRule().run() },
      ]
    }
  ];

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center bg-background">
        <Loader2 size={24} className="animate-spin text-primary" />
      </div>
    );
  }

  if (accessRevoked || error || !doc) {
    return (
      <div className="flex flex-1 items-center justify-center bg-background p-6">
        <div className="max-w-md text-center">
          <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-lg bg-amber-500/10">
            <Lock className="text-amber-600" size={28} />
          </div>
          <h2 className="mb-2 text-xl font-extrabold text-foreground">
            {accessRevoked ? "Access removed" : "Document not found"}
          </h2>
          <p className="text-muted-foreground">
            {accessRevoked
              ? "You no longer have access to this document. Ask the owner to share it with you again."
              : "This document may have been deleted or you don’t have permission to view it."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative flex-1 overflow-y-auto bg-background"
      onDragEnter={canEdit ? handleDragEnter : undefined}
      onDragOver={canEdit ? handleDragOver : undefined}
      onDragLeave={canEdit ? handleDragLeave : undefined}
      onDrop={canEdit ? handleDrop : undefined}
    >
      <div className={cn("mx-auto px-4 py-6 max-md:px-3 max-md:py-5 sm:px-6 md:px-8 md:py-10", focusMode ? "max-w-4xl" : "max-w-3xl")}>
        {!canEdit && (
          <div className="mb-6 flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
            <Eye className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-semibold">View only</p>
              <p className="mt-0.5 text-amber-800/80 dark:text-amber-200/80">
                You are not an editor on this document. Ask the owner to add you under Editors to make changes.
              </p>
            </div>
          </div>
        )}

        {doc.deletedAt && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm">
            <div>
              <p className="font-semibold text-destructive">In trash</p>
              <p className="mt-0.5 text-muted-foreground">
                Soft-deleted {new Date(doc.deletedAt).toLocaleString()}. Restore to edit, or permanently delete from the sidebar menu.
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                try {
                  await restoreDoc.mutateAsync(docId);
                  toast.success("Document restored");
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Restore failed");
                }
              }}
              className="rounded-lg bg-foreground px-3 py-1.5 text-xs font-bold text-background"
            >
              Restore
            </button>
          </div>
        )}

        {/* Status Badge */}
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <span className={cn(
            "inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold",
            doc.status === "draft" && "bg-muted text-muted-foreground",
            doc.status === "in-progress" && "bg-amber-500/10 text-amber-600",
            doc.status === "published" && "bg-emerald-500/10 text-emerald-600",
            doc.status === "archived" && "bg-muted text-muted-foreground/70",
          )}>
            {doc.status === "draft" ? "Draft" : doc.status === "in-progress" ? "In Progress" : doc.status === "published" ? "Published" : "Archived"}
          </span>
          <span className="text-sm text-muted-foreground">
            {doc.createdBy?.name && `Created by ${doc.createdBy.name}`}
            {doc.createdAt && ` · ${new Date(doc.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`}
          </span>
          {saving && (
            <span className="flex items-center gap-1 text-sm text-primary">
              <Loader2 size={12} className="animate-spin" /> Saving...
            </span>
          )}
        </div>

        {/* Icon + Title */}
        <div className="flex items-start gap-3 mb-8">
          <button
            type="button"
            disabled={!canEdit}
            className={cn(
              "mt-1 text-4xl",
              canEdit ? "cursor-pointer transition-transform hover:scale-110" : "cursor-default opacity-80"
            )}
            onClick={() => {
              if (!canEdit) return;
              const emojis = ["📄", "📝", "📋", "📌", "🎯", "🚀", "💡", "⚡", "🔥", "🏗️", "📊", "📈", "🗂️", "📁", "🔬", "🛠️"];
              const next = emojis[(emojis.indexOf(icon) + 1) % emojis.length];
              setIcon(next);
              debouncedSave({ icon: next });
            }}
          >
            {icon}
          </button>
          <textarea
            id="doc-title-textarea"
            rows={1}
            value={title}
            readOnly={!canEdit}
            onChange={(e) => {
              handleTitleChange(e);
              adjustHeight(e.target);
            }}
            onKeyDown={handleTitleKeyDown}
            ref={(ref) => {
              if (ref) adjustHeight(ref);
            }}
            placeholder="Untitled"
            className={cn(
              "w-full resize-none overflow-hidden border-none bg-transparent text-2xl font-bold text-foreground outline-none placeholder:text-muted-foreground/50 sm:text-3xl md:text-4xl",
              !canEdit && "cursor-default"
            )}
          />
        </div>

        {/* Block Type Toolbar */}
        {canEdit && (
        <div className="mb-6 flex flex-wrap items-center gap-1.5 overflow-x-auto rounded-lg border border-border/40 bg-card/60 p-1.5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] backdrop-blur-sm max-md:-mx-1 max-md:mb-4 max-md:flex-nowrap max-md:pb-1">
          {toolbarGroups.map((group, groupIdx) => (
            <div key={group.id} className="flex items-center gap-0.5">
              {groupIdx > 0 && <div className="mx-1 h-5 w-px bg-border/80" />}
              {group.items.map(item => (
                <button
                  key={item.label}
                  onClick={item.action}
                  onMouseDown={(e) => e.preventDefault()}
                  disabled={item.disabled}
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-all hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30",
                    item.isActive && "bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary"
                  )}
                  title={item.label}
                >
                  <item.icon size={15} />
                </button>
              ))}
            </div>
          ))}

          <div className="mx-2 h-5 w-px bg-border/80" />

          {isCodeBlockActive && (
            <>
              <Select
                value={
                  CODE_LANGUAGES.some((l) => l.value === codeLanguage)
                    ? codeLanguage
                    : "typescript"
                }
                onValueChange={(language) => {
                  editor
                    ?.chain()
                    .focus()
                    .updateAttributes("codeBlock", { language })
                    .run();
                }}
              >
                <SelectTrigger
                  className="h-9 w-[8.5rem] border-border/50 bg-background text-xs font-semibold"
                  onMouseDown={(e) => {
                    // Keep focus in editor when opening, but don't kill the menu click
                    e.preventDefault();
                  }}
                  title="Code language"
                >
                  <SelectValue placeholder="Language" />
                </SelectTrigger>
                <SelectContent>
                  {CODE_LANGUAGES.map((lang) => (
                    <SelectItem key={lang.value} value={lang.value} className="text-xs">
                      {lang.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="mx-2 h-5 w-px bg-border/80" />
            </>
          )}

          {/* Action Triggers */}
          <div className="flex shrink-0 flex-wrap items-center gap-1.5 max-md:flex-nowrap">
            <button
              onClick={() => imageInputRef.current?.click()}
              onMouseDown={(e) => e.preventDefault()}
              disabled={uploadingMedia}
              className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-muted-foreground transition-all hover:bg-muted hover:text-foreground disabled:opacity-50 max-md:px-2"
              title="Upload image"
            >
              {uploadingMedia ? <Loader2 size={14} className="animate-spin" /> : <ImageIcon size={14} />}
              <span className="max-md:sr-only">Image</span>
            </button>

            <button
              onClick={() => attachmentInputRef.current?.click()}
              onMouseDown={(e) => e.preventDefault()}
              disabled={uploadingMedia}
              className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-muted-foreground transition-all hover:bg-muted hover:text-foreground disabled:opacity-50 max-md:px-2"
              title="Attach file"
            >
              <Paperclip size={14} />
              <span className="max-md:sr-only">Attach</span>
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              onMouseDown={(e) => e.preventDefault()}
              className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-primary transition-all hover:bg-primary/10 hover:shadow-sm max-md:px-2"
              title="Import Markdown File (.md)"
            >
              <FileUp size={14} />
              <span className="max-md:sr-only">Import</span>
            </button>

            <button
              onClick={handleCleanEditorMarkdown}
              onMouseDown={(e) => e.preventDefault()}
              className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-amber-600 transition-all hover:bg-amber-500/10 hover:shadow-sm max-md:px-2"
              title="Clean formatting and tables in editor"
            >
              <Sparkles size={14} />
              <span className="max-md:sr-only">Clean</span>
            </button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-primary transition-all hover:bg-primary/10 hover:shadow-sm max-md:px-2"
                  title="Download or export this document"
                >
                  <Download size={14} />
                  <span>Export</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel>Download as</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void handleExport("pdf")}>
                  PDF (.pdf)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void handleExport("docx")}>
                  Word (.doc)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void handleExport("google-docs")}>
                  Google Docs (copy & paste)
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void handleExport("markdown")}>
                  Markdown (.md)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void handleExport("html")}>
                  HTML (.html)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void handleExport("txt")}>
                  Plain text (.txt)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        )}

        {!canEdit && (
          <div className="mb-6">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex h-9 items-center gap-1.5 rounded-lg border border-border/40 bg-card/60 px-3 text-xs font-semibold text-primary transition-all hover:bg-primary/10"
                >
                  <Download size={14} />
                  <span>Export</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-52">
                <DropdownMenuLabel>Download as</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void handleExport("pdf")}>PDF (.pdf)</DropdownMenuItem>
                <DropdownMenuItem onClick={() => void handleExport("docx")}>Word (.doc)</DropdownMenuItem>
                <DropdownMenuItem onClick={() => void handleExport("markdown")}>Markdown (.md)</DropdownMenuItem>
                <DropdownMenuItem onClick={() => void handleExport("html")}>HTML (.html)</DropdownMenuItem>
                <DropdownMenuItem onClick={() => void handleExport("txt")}>Plain text (.txt)</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}

        {/* TipTap Editor */}
        {editor && canEdit && (
          <BubbleMenu editor={editor} className="flex items-center gap-0.5 rounded-lg border border-border/40 bg-card p-1 shadow-lg">
            <button
              onClick={() => editor.chain().focus().toggleBold().run()}
              className={cn(
                "rounded-lg p-1.5 transition-colors",
                editor.isActive("bold") ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"
              )}
            >
              <Bold size={14} />
            </button>
            <button
              onClick={() => editor.chain().focus().toggleItalic().run()}
              className={cn(
                "rounded-lg p-1.5 transition-colors",
                editor.isActive("italic") ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"
              )}
            >
              <Italic size={14} />
            </button>
            <button
              onClick={() => editor.chain().focus().toggleStrike().run()}
              className={cn(
                "rounded-lg p-1.5 transition-colors",
                editor.isActive("strike") ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"
              )}
            >
              <Strikethrough size={14} />
            </button>
            <button
              onClick={() => editor.chain().focus().toggleCode().run()}
              className={cn(
                "rounded-lg p-1.5 transition-colors",
                editor.isActive("code") ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"
              )}
            >
              <Code size={14} />
            </button>
            <button
              onClick={() => editor.chain().focus().toggleHighlight().run()}
              className={cn(
                "rounded-lg p-1.5 transition-colors",
                editor.isActive("highlight") ? "bg-amber-500/10 text-amber-600" : "text-muted-foreground hover:bg-muted"
              )}
            >
              <Highlighter size={14} />
            </button>
          </BubbleMenu>
        )}

        <div className={cn("tiptap-editor", !canEdit && "select-text")}>
          <EditorContent editor={editor} />
        </div>
      </div>

      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            processFile(file);
            e.target.value = "";
          }
        }}
        accept=".md,.txt"
        className="hidden"
      />
      <input
        type="file"
        ref={imageInputRef}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void insertUploadedFile(file);
            e.target.value = "";
          }
        }}
        accept="image/*"
        className="hidden"
      />
      <input
        type="file"
        ref={attachmentInputRef}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void insertUploadedFile(file);
            e.target.value = "";
          }
        }}
        className="hidden"
      />

      {/* Markdown Import Modal */}
      {isImportModalOpen && (
        <MarkdownImportModal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          fileName={importFileName}
          fileSize={importFileSize}
          rawMarkdown={importRawMarkdown}
          onConfirm={handleImportConfirm}
        />
      )}

      {/* Drag and Drop Backdrop Overlay */}
      {isDragging && (
        <div className="pointer-events-none absolute inset-0 z-50 flex flex-col items-center justify-center bg-background/70 backdrop-blur-md transition-all duration-300">
          <div className="flex max-w-md animate-in flex-col items-center gap-4 rounded-lg border-2 border-dashed border-primary bg-card/95 p-8 text-center shadow-2xl duration-200 zoom-in-95">
            <div className="rounded-lg bg-primary/10 p-4 text-primary">
              <FileUp size={36} className="animate-bounce" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-foreground">Drop to add to this doc</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Images and files upload to your org storage. Markdown (.md / .txt) opens the import flow.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
