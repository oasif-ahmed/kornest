/**
 * Flatten TipTap JSON (or legacy block arrays) into searchable plain text.
 * Used for DOCS-P0-002 full-text search indexing.
 */

function walkNodes(nodes: unknown[], parts: string[]): void {
  for (const node of nodes) {
    if (!node || typeof node !== "object") continue;
    const n = node as {
      type?: string;
      text?: string;
      content?: unknown[];
      attrs?: Record<string, unknown>;
    };

    if (typeof n.text === "string" && n.text.trim()) {
      parts.push(n.text);
    }

    // Legacy / attribute text (e.g. alt on images later)
    if (n.attrs) {
      for (const key of ["alt", "title", "label"]) {
        const v = n.attrs[key];
        if (typeof v === "string" && v.trim()) parts.push(v);
      }
    }

    if (Array.isArray(n.content)) {
      walkNodes(n.content, parts);
    }
  }
}

export function extractContentText(content: unknown, blocks?: unknown[]): string {
  const parts: string[] = [];

  if (content && typeof content === "object") {
    const root = content as { content?: unknown[]; text?: string };
    if (Array.isArray(root.content)) {
      walkNodes(root.content, parts);
    } else if (typeof root.text === "string") {
      parts.push(root.text);
    }
  }

  if (Array.isArray(blocks)) {
    for (const block of blocks) {
      if (!block || typeof block !== "object") continue;
      const b = block as { content?: string };
      if (typeof b.content === "string" && b.content.trim()) {
        parts.push(b.content);
      }
    }
  }

  return parts
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100_000);
}
