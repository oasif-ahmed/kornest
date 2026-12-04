import { cn } from "@/lib/utils";

interface NoticeContentProps {
  content: string;
  contentFormat?: "plain" | "html";
  className?: string;
}

function looksLikeHtml(content: string): boolean {
  return /<[a-z][\s\S]*>/i.test(content);
}

export default function NoticeContent({ content, contentFormat, className }: NoticeContentProps) {
  const isHtml = contentFormat === "html" || looksLikeHtml(content);

  if (isHtml) {
    return (
      <div
        className={cn(
          "prose prose-slate dark:prose-invert max-w-none text-sm leading-relaxed text-muted-foreground",
          "[&_h2]:mt-3.5 [&_h2]:mb-1.5 [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-foreground",
          "[&_p]:my-1.5 [&_p]:leading-relaxed",
          "[&_ul]:my-2 [&_ul]:pl-5 [&_ul]:list-disc",
          "[&_ol]:my-2 [&_ol]:pl-5 [&_ol]:list-decimal",
          "[&_li]:my-0.5",
          "[&_strong]:font-semibold [&_strong]:text-foreground",
          "[&_a]:text-primary [&_a]:underline",
          className
        )}
        dangerouslySetInnerHTML={{ __html: content }}
      />
    );
  }

  return (
    <p className={cn("whitespace-pre-line text-sm leading-relaxed text-muted-foreground", className)}>
      {content}
    </p>
  );
}
