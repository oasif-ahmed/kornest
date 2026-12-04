import type { Editor } from "@tiptap/react";

function sanitizeFilename(name: string): string {
  const cleaned = name.replace(/[<>:"/\\|?*\x00-\x1F]/g, "").trim();
  return cleaned || "document";
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function wrapHtmlDocument(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeAttr(title)}</title>
<style>
  body { font-family: Georgia, "Times New Roman", serif; font-size: 12pt; line-height: 1.6; color: #111; max-width: 720px; margin: 40px auto; padding: 0 24px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  h1, h2, h3 { font-family: system-ui, -apple-system, sans-serif; line-height: 1.25; margin: 1.4em 0 0.5em; }
  h1 { font-size: 1.75rem; } h2 { font-size: 1.35rem; } h3 { font-size: 1.15rem; }
  p { margin: 0.6em 0; }
  ul, ol { padding-left: 1.4em; }
  blockquote { border-left: 3px solid #0195FF; margin: 1em 0; padding: 0.25em 0 0.25em 1em; color: #444; }
  pre, code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.9em; }
  pre { background: #f4f4f5; padding: 12px; border-radius: 8px; overflow-x: auto; }
  hr { border: none; border-top: 1px solid #ddd; margin: 1.5em 0; }
  ul[data-type="taskList"] { list-style: none; padding-left: 0; }
  ul[data-type="taskList"] li { display: flex; gap: 0.5em; }
  table { width: 100%; border-collapse: collapse; margin: 1.8em 0; font-family: system-ui, -apple-system, sans-serif; font-size: 11pt; border-radius: 8px; overflow: hidden; }
  th, td { border: 1px solid #e2e8f0; padding: 10px 14px; text-align: left; vertical-align: top; }
  th { background-color: #f1f5f9; font-weight: 700; color: #1e293b; border-bottom: 2px solid #cbd5e1; }
  tr:nth-child(even) td { background-color: #f8fafc; }
  tr:hover td { background-color: #f1f5f9; }
  table p { margin: 0; }
</style>
</head>
<body>
<header style="background: linear-gradient(135deg, #0195FF 0%, #005bb5 100%); padding: 32px; border-radius: 12px; margin-bottom: 40px; color: #ffffff; box-shadow: 0 4px 20px rgba(1, 149, 255, 0.12); font-family: system-ui, -apple-system, sans-serif;">
  <h1 style="margin: 0 0 8px 0; font-size: 2.25rem; font-weight: 800; letter-spacing: -0.025em; line-height: 1.25; color: #ffffff; border: none;">${escapeHtml(title)}</h1>
  <div style="font-size: 0.95rem; opacity: 0.9; font-weight: 500;">Kornest Workspace Document &bull; ${new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</div>
</header>
${bodyHtml}
</body>
</html>`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(text: string): string {
  return escapeHtml(text).replace(/'/g, "&#39;");
}

/** Minimal HTML → Markdown for TipTap output */
export function htmlToMarkdown(html: string): string {
  const root = document.createElement("div");
  root.innerHTML = html;

  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return (node.textContent || "").replace(/\s+/g, " ");
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return "";

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const children = Array.from(el.childNodes).map(walk).join("");

    switch (tag) {
      case "h1":
        return `\n# ${children.trim()}\n\n`;
      case "h2":
        return `\n## ${children.trim()}\n\n`;
      case "h3":
        return `\n### ${children.trim()}\n\n`;
      case "p":
        return `\n${children.trim()}\n\n`;
      case "strong":
      case "b":
        return `**${children}**`;
      case "em":
      case "i":
        return `*${children}*`;
      case "s":
      case "strike":
      case "del":
        return `~~${children}~~`;
      case "code":
        return el.parentElement?.tagName.toLowerCase() === "pre"
          ? children
          : `\`${children}\``;
      case "pre": {
        const innerText = el.textContent || "";
        const lines = innerText.trim().split(/\r?\n/).map(l => l.trim());
        if (lines.length > 0 && lines.every(l => l.startsWith("|") && l.endsWith("|"))) {
          return `\n${innerText.trim()}\n\n`;
        }
        return `\n\`\`\`\n${innerText}\n\`\`\`\n\n`;
      }
      case "blockquote":
        return `\n${children
          .trim()
          .split("\n")
          .map((l) => `> ${l}`)
          .join("\n")}\n\n`;
      case "hr":
        return `\n---\n\n`;
      case "br":
        return "\n";
      case "li": {
        const parent = el.parentElement?.tagName.toLowerCase();
        const checkbox = el.querySelector('input[type="checkbox"]') as HTMLInputElement | null;
        if (checkbox) {
          return `- [${checkbox.checked ? "x" : " "}] ${children.replace(checkbox.outerHTML, "").trim()}\n`;
        }
        if (parent === "ol") return `1. ${children.trim()}\n`;
        return `- ${children.trim()}\n`;
      }
      case "ul":
      case "ol":
        return `\n${children}\n`;
      case "a": {
        const href = el.getAttribute("href") || "";
        return href ? `[${children}](${href})` : children;
      }
      case "tr": {
        const cells = Array.from(el.childNodes)
          .filter((n) => n.nodeType === Node.ELEMENT_NODE)
          .map((n) => walk(n).trim());
        const row = `| ${cells.join(" | ")} |\n`;
        const isHeaderRow = el.parentElement?.tagName.toLowerCase() === "thead" || 
                            (!el.previousElementSibling && el.querySelector("th"));
        if (isHeaderRow) {
          const separator = `| ${cells.map(() => "---").join(" | ")} |\n`;
          return row + separator;
        }
        return row;
      }
      case "th":
      case "td":
        return children.trim();
      case "table":
        return `\n${children}\n`;
      default:
        return children;
    }
  };

  return Array.from(root.childNodes)
    .map(walk)
    .join("")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export type DocExportFormat =
  | "pdf"
  | "docx"
  | "markdown"
  | "html"
  | "txt"
  | "google-docs";

function preprocessHtmlTables(html: string): string {
  return html.replace(/<pre><code>([\s\S]*?)<\/code><\/pre>/g, (match, codeContent) => {
    // Decode HTML entities
    const decoded = codeContent
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim();

    const lines = decoded.split(/\r?\n/).map(l => l.trim());
    if (lines.length > 0 && lines.every(l => l.startsWith("|") && l.endsWith("|"))) {
      let hasHeader = false;
      let headerRow: string[] = [];
      const bodyRows: string[][] = [];

      let startIdx = 0;
      if (lines[0]) {
        const cells = lines[0].split("|").slice(1, -1).map(c => c.trim());
        const nextLine = lines[1];
        if (nextLine && /^[|\s\-:.]+$/.test(nextLine)) {
          hasHeader = true;
          headerRow = cells;
          startIdx = 2; 
        }
      }

      for (let r = startIdx; r < lines.length; r++) {
        const cells = lines[r].split("|").slice(1, -1).map(c => c.trim());
        bodyRows.push(cells);
      }

      if (!hasHeader && lines.length > 0) {
        const cells = lines[0].split("|").slice(1, -1).map(c => c.trim());
        bodyRows.unshift(cells);
      }

      let tableHtml = "<table>";
      if (hasHeader) {
        tableHtml += "<thead><tr>";
        headerRow.forEach(cell => {
          tableHtml += `<th><p>${cell}</p></th>`;
        });
        tableHtml += "</tr></thead>";
      }
      tableHtml += "<tbody>";
      bodyRows.forEach(row => {
        tableHtml += "<tr>";
        row.forEach(cell => {
          tableHtml += `<td><p>${cell}</p></td>`;
        });
        tableHtml += "</tr>";
      });
      tableHtml += "</tbody></table>";
      return tableHtml;
    }
    return match;
  });
}

export async function exportDoc(
  editor: Editor,
  title: string,
  format: DocExportFormat
): Promise<void> {
  const base = sanitizeFilename(title);
  const rawHtml = editor.getHTML();
  const html = preprocessHtmlTables(rawHtml);
  const text = editor.getText();

  switch (format) {
    case "markdown": {
      const md = `# ${title}\n\n${htmlToMarkdown(html)}\n`;
      triggerDownload(new Blob([md], { type: "text/markdown;charset=utf-8" }), `${base}.md`);
      return;
    }
    case "html": {
      triggerDownload(
        new Blob([wrapHtmlDocument(title, html)], { type: "text/html;charset=utf-8" }),
        `${base}.html`
      );
      return;
    }
    case "txt": {
      triggerDownload(
        new Blob([`${title}\n\n${text}`], { type: "text/plain;charset=utf-8" }),
        `${base}.txt`
      );
      return;
    }
    case "docx": {
      // Word-compatible HTML (.doc) — opens in Word, LibreOffice, and Google Docs upload
      const wordHtml = `
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${escapeAttr(title)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View></w:WordDocument></xml><![endif]-->
<style>
  body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; }
  h1, h2, h3 { font-family: Calibri, Arial, sans-serif; }
</style>
</head>
<body>
<h1>${escapeHtml(title)}</h1>
${html}
</body>
</html>`;
      triggerDownload(
        new Blob(["\ufeff", wordHtml], { type: "application/msword" }),
        `${base}.doc`
      );
      return;
    }
    case "pdf": {
      await exportPdfViaPrint(title, html);
      return;
    }
    case "google-docs": {
      // Browsers can't create a Google Doc for you without OAuth.
      // Copy rich content to the clipboard, then open a blank Doc so the user can paste.
      const richHtml = `<h1>${escapeHtml(title)}</h1>${html}`;
      const plain = `${title}\n\n${text}`;
      await copyDocToClipboard(richHtml, plain);
      const win = window.open(
        "https://docs.google.com/document/create",
        "_blank",
        "noopener,noreferrer"
      );
      if (!win) {
        throw new Error(
          "Popup blocked. Allow popups for this site, then try again — your document is already on the clipboard."
        );
      }
      return;
    }
    default:
      throw new Error(`Unsupported export format: ${format}`);
  }
}

async function copyDocToClipboard(html: string, plain: string): Promise<void> {
  try {
    if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([plain], { type: "text/plain" }),
        }),
      ]);
      return;
    }
  } catch {
    // Fall through to plain-text copy
  }

  if (!navigator.clipboard?.writeText) {
    throw new Error("Clipboard access is not available in this browser.");
  }
  await navigator.clipboard.writeText(plain);
}

async function exportPdfViaPrint(title: string, bodyHtml: string): Promise<void> {
  const html = wrapHtmlDocument(title, bodyHtml);
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    throw new Error("Could not open print frame");
  }

  doc.open();
  doc.write(html);
  doc.close();

  await new Promise<void>((resolve) => {
    const run = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => {
          iframe.remove();
          resolve();
        }, 500);
      }
    };
    // Give styles a tick to apply
    setTimeout(run, 250);
  });
}
