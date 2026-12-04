import { useState, useMemo, useEffect } from "react";
import {
  Plus,
  Search,
  Share2,
  Filter,
  LayoutGrid,
  MoreHorizontal,
  Lock,
  FolderOpen,
  LayoutTemplate,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Doc, useUpdateDoc } from "@/hooks/useDocs";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";

interface CollectionDetailProps {
  collection: Doc;
  docs: Doc[];
  onSelectDoc: (id: string) => void;
  onCreateDoc: (parentId: string | null) => void;
  onCreateFromTemplate?: (parentId: string | null) => void;
}

export function CollectionDetail({
  collection,
  docs,
  onSelectDoc,
  onCreateDoc,
  onCreateFromTemplate,
}: CollectionDetailProps) {
  const updateDoc = useUpdateDoc();
  const [title, setTitle] = useState(collection.title);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    setTitle(collection.title);
  }, [collection.title]);

  const handleSaveTitle = async (newTitle: string) => {
    const trimmed = newTitle.trim();
    if (!trimmed || trimmed === collection.title) {
      setTitle(collection.title);
      return;
    }
    try {
      await updateDoc.mutateAsync({ id: collection.id, title: trimmed });
    } catch (err) {
      console.error("Failed to rename collection:", err);
    }
  };

  const collectionDocs = useMemo(() => {
    return docs
      .filter((d) => d.parentId === collection.id && !d.isCollection)
      .filter(
        (d) =>
          d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          d.tags?.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()))
      );
  }, [docs, collection.id, searchQuery]);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="relative z-10 border-b border-border/40 bg-card/70 px-4 pb-6 pt-4 backdrop-blur-md max-md:px-4 max-md:pb-5 md:px-8 md:pb-8 md:pt-6">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/50 via-violet-500/20 to-emerald-500/30" />

        <Breadcrumb className="mb-4 md:mb-6">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink
                href="/docs"
                className="text-muted-foreground hover:text-foreground"
              >
                Collections
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="font-medium text-foreground">{title}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => handleSaveTitle(title)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.currentTarget.blur();
                }
              }}
              className="-mx-2 mb-2 w-full cursor-text rounded border-none bg-transparent p-0 px-2 text-2xl font-bold text-foreground outline-none transition-colors hover:bg-muted/50 focus:bg-muted/50 focus:ring-0 md:text-3xl"
              placeholder="Unnamed Collection"
            />
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
              Organize your related documents, notes, and specs in one place.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <Button
              variant="outline"
              className="h-10 flex-1 gap-2 border-border/60 bg-background/80 px-4 text-sm font-semibold shadow-sm sm:h-11 sm:flex-none sm:px-5"
            >
              <Share2 size={16} className="text-muted-foreground" />
              <span className="max-sm:sr-only">Share</span>
            </Button>
            {onCreateFromTemplate && (
              <Button
                variant="outline"
                onClick={() => onCreateFromTemplate(collection.id)}
                className="h-10 flex-1 gap-2 border-border/60 bg-background/80 px-4 text-sm font-semibold shadow-sm sm:h-11 sm:flex-none sm:px-5"
              >
                <LayoutTemplate size={16} />
                <span className="truncate">From template</span>
              </Button>
            )}
            <Button
              onClick={() => onCreateDoc(collection.id)}
              className="h-10 w-full gap-2 bg-primary px-4 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95 sm:h-11 sm:w-auto sm:px-5"
            >
              <Plus size={16} />
              New document
            </Button>
          </div>
        </div>
      </div>

      <div className="relative z-10 flex flex-col gap-3 border-b border-border/40 bg-card/40 px-4 py-3 backdrop-blur-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between md:px-8 md:py-4">
        <div className="relative w-full min-w-0 sm:max-w-md">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Filter documents..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-10 rounded-lg border-border/60 bg-muted/30 pl-9 focus-visible:ring-primary/30 sm:h-11"
          />
        </div>
        <div className="hidden items-center gap-2 md:flex">
          <Button variant="ghost" size="sm" className="h-10 gap-2 text-sm font-semibold text-muted-foreground">
            <Filter size={15} />
            Filter
          </Button>
          <Button variant="ghost" size="sm" className="h-10 gap-2 text-sm font-semibold text-muted-foreground">
            <LayoutGrid size={15} />
            View
          </Button>
        </div>
      </div>

      <div className="relative z-10 flex-1 overflow-auto px-2 py-2 md:px-4">
        {collectionDocs.length > 0 ? (
          <>
            <div className="ui-panel md:hidden">
              <div className="divide-y divide-border/30">
                {collectionDocs.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => onSelectDoc(doc.id)}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/30"
                  >
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      <span className="text-sm">{doc.icon || "📄"}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-bold text-foreground">{doc.title}</span>
                        {doc.isPrivate && (
                          <Lock size={12} className="shrink-0 text-muted-foreground" />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {doc.createdBy?.name || "Anonymous"} ·{" "}
                        {formatDistanceToNow(new Date(doc.updatedAt), { addSuffix: true })}
                      </p>
                      <Badge
                        className={cn(
                          "mt-2 rounded-full border-none px-2 py-0.5 text-[10px] font-bold uppercase",
                          doc.status === "draft" && "bg-muted text-muted-foreground",
                          doc.status === "in-progress" && "bg-primary/10 text-primary",
                          doc.status === "published" && "bg-emerald-500/10 text-emerald-600",
                          doc.isPrivate && "bg-amber-500/10 text-amber-600"
                        )}
                      >
                        {doc.isPrivate ? "Private" : doc.status}
                      </Badge>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="ui-panel hidden md:block">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow className="border-border/30 hover:bg-transparent">
                <TableHead className="w-[40%] px-6 font-semibold text-foreground md:px-8">Name</TableHead>
                <TableHead className="w-[20%] font-semibold text-foreground">Owner</TableHead>
                <TableHead className="w-[15%] font-semibold text-foreground">Status</TableHead>
                <TableHead className="w-[20%] font-semibold text-foreground">Last updated</TableHead>
                <TableHead className="w-[5%]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {collectionDocs.map((doc) => (
                <TableRow
                  key={doc.id}
                  className="group cursor-pointer border-border/40 transition-colors hover:bg-muted/30"
                  onClick={() => onSelectDoc(doc.id)}
                >
                  <TableCell className="px-6 md:px-8">
                    <div className="flex items-center gap-3">
                      <div className="flex size-8 items-center justify-center rounded-lg bg-muted text-muted-foreground transition-colors group-hover:bg-primary/10 group-hover:text-primary">
                        <span className="text-sm">{doc.icon || "📄"}</span>
                      </div>
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-bold text-foreground">{doc.title}</span>
                        {doc.isPrivate && (
                          <Lock size={12} className="shrink-0 text-muted-foreground" />
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="size-8 border-2 border-card shadow-sm ring-1 ring-border/40">
                        <AvatarImage src={undefined} />
                        <AvatarFallback className="bg-muted text-sm font-bold text-muted-foreground">
                          {doc.createdBy?.name?.charAt(0) || "U"}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-sm font-semibold text-foreground">
                        {doc.createdBy?.name || "Anonymous"}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      className={cn(
                        "rounded-full border-none px-2.5 py-1 text-sm font-bold uppercase transition-colors",
                        doc.status === "draft" && "bg-muted text-muted-foreground",
                        doc.status === "in-progress" && "bg-primary/10 text-primary",
                        doc.status === "published" && "bg-emerald-500/10 text-emerald-600",
                        doc.isPrivate && "bg-amber-500/10 text-amber-600"
                      )}
                    >
                      {doc.isPrivate ? "Private" : doc.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm font-medium text-muted-foreground">
                    {formatDistanceToNow(new Date(doc.updatedAt), { addSuffix: true })}
                  </TableCell>
                  <TableCell className="px-4">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="size-8 p-0 opacity-0 transition-opacity group-hover:opacity-100"
                        >
                          <MoreHorizontal size={14} />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="border-border/40">
                        <DropdownMenuItem onClick={() => onSelectDoc(doc.id)}>Open</DropdownMenuItem>
                        <DropdownMenuItem>Duplicate</DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive">Delete</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border/50 bg-muted/20 py-24 text-center">
            <div className="mb-4 flex size-16 items-center justify-center rounded-lg bg-muted/50">
              <FolderOpen size={32} className="text-muted-foreground/40" />
            </div>
            <h3 className="mb-2 text-lg font-bold text-foreground">No documents yet</h3>
            <p className="mb-8 max-w-xs text-muted-foreground">
              This collection is currently empty. Get started by creating your first document here.
            </p>
            <Button
              onClick={() => onCreateDoc(collection.id)}
              className="h-11 gap-2 bg-primary px-5 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95"
            >
              <Plus size={16} />
              Create document
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
