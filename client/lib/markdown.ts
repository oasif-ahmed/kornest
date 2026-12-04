/**
 * Converts raw Markdown content into clean, naturally formatted plain text.
 * Strips formatting tokens while preserving semantic structure.
 * Includes advanced table rendering with column alignment and custom header styling.
 */
export function convertMarkdownToPlainText(markdown: string): string {
  if (!markdown) return "";

  let text = markdown;

  // 1. Convert markdown tables into beautifully aligned text tables
  text = parseMarkdownTables(text);

  // 2. Remove HTML tags
  text = text.replace(/<[^>]*>/g, "");

  // 3. Remove Setext headers (underlines like === or ---)
  text = text.replace(/^[=\-]{2,}\s*$/gm, "");

  // 4. Remove blockquotes (> quote -> quote)
  text = text.replace(/^\s*>\s+/gm, "");

  // 5. Convert checklist items:
  // - [ ] Todo -> [ ] Todo
  // - [x] Done -> [x] Done
  text = text.replace(/^\s*[\-\*\+]\s+\[\s*\]\s+(.*)$/gm, "[ ] $1");
  text = text.replace(/^\s*[\-\*\+]\s+\[[xX]\]\s+(.*)$/gm, "[x] $1");

  // 6. Simplify bullet points and lists
  // Use a nice bullet point '•' for clean textual structure
  text = text.replace(/^\s*[\-\*\+]\s+(.*)$/gm, "• $1");

  // Keep numbered lists intact (e.g. "1. item" remains "1. item")

  // 7. Convert fenced code blocks & indent each line for high readability
  text = text.replace(/```[a-z0-9\-]*\n([\s\S]*?)\n```/gim, (_, codeContent) => {
    const indented = codeContent
      .split("\n")
      .map((line: string) => `  ${line}`)
      .join("\n");
    return `\n${indented}\n`;
  });

  // 8. Convert inline code (`code` -> code)
  text = text.replace(/`([^`\n]+)`/g, "$1");

  // 9. Remove bold, italic, and strikethrough formatting
  text = text.replace(/(\*\*|__)(.*?)\1/g, "$2");
  text = text.replace(/(\*|_)(.*?)\1/g, "$2");
  text = text.replace(/~~(.*?)~~/g, "$1");

  // 10. Convert images: ![Alt](url) -> Alt
  text = text.replace(/!\[([^\]]*)\]\([^\)]+\)/g, "$1");

  // 11. Convert links: [Text](url) -> Text (url)
  // If url is just an anchor link like #section, we just keep the Text
  text = text.replace(/\[([^\]]+)\]\((#[^\)]+)\)/g, "$1");
  text = text.replace(/\[([^\]]+)\]\(([^:\)]+:\/\/[^\)]+|[^\)]+)\)/g, "$1 ($2)");

  // 12. Remove reference-style links/images definitions
  text = text.replace(/^\s*\[[^\]]+\]:\s+\S+.*$/gm, "");

  // 13. Standardize spacing (max 2 consecutive newlines to avoid massive gaps)
  text = text.replace(/\n{3,}/g, "\n\n");

  // 14. Format ATX headers with clean RFC-style divider lines matching header length
  // We do this as the final step so it is not altered by other regex cleanups
  const lines = text.split("\n");
  for (let idx = 0; idx < lines.length; idx++) {
    const trimmed = lines[idx].trim();
    if (trimmed.startsWith("# ")) {
      const headerText = trimmed.slice(2).trim().toUpperCase();
      lines[idx] = `\n${headerText}\n${"=".repeat(headerText.length)}`;
    } else if (trimmed.startsWith("## ")) {
      const headerText = trimmed.slice(3).trim().toUpperCase();
      lines[idx] = `\n${headerText}\n${"-".repeat(headerText.length)}`;
    } else if (trimmed.startsWith("### ")) {
      const headerText = trimmed.slice(4).trim();
      lines[idx] = `\n${headerText}\n${"~".repeat(headerText.length)}`;
    }
  }
  text = lines.join("\n");

  return text.trim();
}

/**
 * Strips formatting inside individual cells to calculate correct character widths.
 */
function stripInlineStyles(text: string): string {
  let s = text;
  s = s.replace(/<[^>]*>/g, "");
  s = s.replace(/(\*\*|__)(.*?)\1/g, "$2");
  s = s.replace(/(\*|_)(.*?)\1/g, "$2");
  s = s.replace(/~~(.*?)~~/g, "$1");
  s = s.replace(/`([^`\n]+)`/g, "$1");
  s = s.replace(/!\[([^\]]*)\]\([^\)]+\)/g, "$1");
  s = s.replace(/\[([^\]]+)\]\((#[^\)]+)\)/g, "$1");
  s = s.replace(/\[([^\]]+)\]\(([^:\)]+:\/\/[^\)]+|[^\)]+)\)/g, "$1 ($2)");
  return s.trim();
}

/**
 * Finds markdown tables and formats them into aligned plain-text tables.
 */
function parseMarkdownTables(text: string): string {
  const lines = text.split("\n");
  const resultLines: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmedLine = line.trim();

    if (trimmedLine.startsWith("|") && trimmedLine.endsWith("|")) {
      const tableRows: string[][] = [];
      let isSeparatorRowFound = false;

      while (i < lines.length && lines[i].trim().startsWith("|") && lines[i].trim().endsWith("|")) {
        const currentRow = lines[i].trim();
        const isSeparator = /^[|\s\-:.]+$/.test(currentRow);

        if (isSeparator) {
          isSeparatorRowFound = true;
        } else {
          const cells = currentRow.split("|").map(cell => cell.trim());
          if (cells.length >= 2) {
            const cleanedCells = cells.slice(1, -1).map(cell => stripInlineStyles(cell));
            tableRows.push(cleanedCells);
          }
        }
        i++;
      }

      if (tableRows.length > 0) {
        const colCount = Math.max(...tableRows.map(row => row.length));
        const colWidths = Array(colCount).fill(0);

        for (const row of tableRows) {
          for (let colIdx = 0; colIdx < row.length; colIdx++) {
            colWidths[colIdx] = Math.max(colWidths[colIdx], (row[colIdx] || "").length);
          }
        }

        const formattedTableLines: string[] = [];

        tableRows.forEach((row, rowIdx) => {
          const formattedRow = Array(colCount).fill("").map((_, colIdx) => {
            const cell = row[colIdx] || "";
            const width = colWidths[colIdx] || 0;
            return cell.padEnd(width);
          }).join(" | ");

          formattedTableLines.push(`| ${formattedRow} |`);

          if (rowIdx === 0 && tableRows.length > 1) {
            const sepRow = colWidths.map(width => "-".repeat(width)).join("-|-");
            formattedTableLines.push(`|-${sepRow}-|`);
          }
        });

        resultLines.push(...formattedTableLines);
      }
    } else {
      resultLines.push(lines[i]);
      i++;
    }
  }

  return resultLines.join("\n");
}

export function convertMarkdownToHtml(markdown: string): string {
  if (!markdown) return "";

  const lines = markdown.split(/\r?\n/);
  const htmlBlocks: string[] = [];
  let i = 0;

  // Track active formatting structures
  let inUnorderedList = false;
  let inOrderedList = false;
  let inTaskList = false;
  let inBlockquote = false;

  const closeOpenLists = () => {
    if (inUnorderedList) {
      htmlBlocks.push("</ul>");
      inUnorderedList = false;
    }
    if (inOrderedList) {
      htmlBlocks.push("</ol>");
      inOrderedList = false;
    }
    if (inTaskList) {
      htmlBlocks.push("</ul>");
      inTaskList = false;
    }
  };

  const closeBlockquote = () => {
    if (inBlockquote) {
      htmlBlocks.push("</blockquote>");
      inBlockquote = false;
    }
  };

  const closeAll = () => {
    closeOpenLists();
    closeBlockquote();
  };

  const parseInline = (text: string): string => {
    let s = text;
    // Basic HTML escaping
    s = s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

    // Bold (**text** or __text__)
    s = s.replace(/(\*\*|__)(.*?)\1/g, "<strong>$2</strong>");
    // Italic (*text* or _text_)
    s = s.replace(/(\*|_)(.*?)\1/g, "<em>$2</em>");
    // Strike (~~text~~)
    s = s.replace(/~~(.*?)~~/g, "<s>$1</s>");
    // Inline code (`code` -> <code>code</code>)
    s = s.replace(/`([^`\n]+)`/g, "<code>$1</code>");
    // Images: ![alt](url) -> <img src="url" alt="alt" />
    s = s.replace(/!\[([^\]]*)\]\(([^\)]+)\)/g, '<img src="$2" alt="$1" />');
    // Links: [text](url) -> <a href="url">text</a>
    s = s.replace(/\[([^\]]+)\]\(([^\)]+)\)/g, '<a href="$2">$1</a>');

    return s;
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // 1. Check for fenced code block: ```
    if (trimmed.startsWith("```")) {
      closeAll();
      const match = trimmed.match(/^```([a-zA-Z0-9\-]*)/);
      const lang = match ? match[1] : "";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      
      const codeContent = codeLines
        .map(l => l.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"))
        .join("\n");
      const codeClass = lang ? ` class="language-${lang}"` : "";
      htmlBlocks.push(`<pre><code${codeClass}>${codeContent}</code></pre>`);
      continue;
    }

    // 2. Check for ATX headers: #, ##, ###
    if (trimmed.startsWith("# ")) {
      closeAll();
      htmlBlocks.push(`<h1>${parseInline(trimmed.slice(2).trim())}</h1>`);
      i++;
      continue;
    } else if (trimmed.startsWith("## ")) {
      closeAll();
      htmlBlocks.push(`<h2>${parseInline(trimmed.slice(3).trim())}</h2>`);
      i++;
      continue;
    } else if (trimmed.startsWith("### ")) {
      closeAll();
      htmlBlocks.push(`<h3>${parseInline(trimmed.slice(4).trim())}</h3>`);
      i++;
      continue;
    }

    // 2b. Check for Setext headers (line followed by underline === or ---)
    const nextLine = i + 1 < lines.length ? lines[i + 1].trim() : "";
    if (trimmed && nextLine.length > 0 && /^[=]+$/.test(nextLine)) {
      closeAll();
      htmlBlocks.push(`<h1>${parseInline(trimmed)}</h1>`);
      i += 2;
      continue;
    }
    if (trimmed && nextLine.length > 0 && /^[\-]+$/.test(nextLine) && !trimmed.startsWith("|")) {
      closeAll();
      htmlBlocks.push(`<h2>${parseInline(trimmed)}</h2>`);
      i += 2;
      continue;
    }
    if (trimmed && nextLine.length > 0 && /^[\~]+$/.test(nextLine)) {
      closeAll();
      htmlBlocks.push(`<h3>${parseInline(trimmed)}</h3>`);
      i += 2;
      continue;
    }

    // 3. Blockquotes: > text
    if (trimmed.startsWith(">")) {
      closeOpenLists();
      if (!inBlockquote) {
        htmlBlocks.push("<blockquote>");
        inBlockquote = true;
      }
      const quoteText = line.replace(/^\s*>\s?/, "");
      htmlBlocks.push(`<p>${parseInline(quoteText)}</p>`);
      i++;
      continue;
    } else {
      closeBlockquote();
    }

    // 4. Horizontal Rule: ---
    if (/^(?:[*\-_]\s*){3,}$/.test(trimmed)) {
      closeAll();
      htmlBlocks.push("<hr />");
      i++;
      continue;
    }

    // 5. Checklist items
    const checklistMatch = line.match(/^(\s*)(?:[\-\*\+])\s+\[([ xX])\]\s+(.*)$/);
    if (checklistMatch) {
      closeOpenLists();
      if (!inTaskList) {
        htmlBlocks.push('<ul data-type="taskList">');
        inTaskList = true;
      }
      const checked = checklistMatch[2].toLowerCase() === "x";
      const itemText = checklistMatch[3];
      htmlBlocks.push(
        `<li data-checked="${checked}"><label><input type="checkbox"${
          checked ? ' checked="checked"' : ""
        }><span></span></label><div><p>${parseInline(itemText)}</p></div></li>`
      );
      i++;
      continue;
    }

    // 6. Unordered lists
    const unorderedMatch = line.match(/^(\s*)(?:[\-\*\+])\s+(.*)$/);
    if (unorderedMatch) {
      closeOpenLists();
      if (!inUnorderedList) {
        htmlBlocks.push("<ul>");
        inUnorderedList = true;
      }
      const itemText = unorderedMatch[2];
      htmlBlocks.push(`<li><p>${parseInline(itemText)}</p></li>`);
      i++;
      continue;
    }

    // 7. Ordered lists
    const orderedMatch = line.match(/^(\s*)\d+\.\s+(.*)$/);
    if (orderedMatch) {
      closeOpenLists();
      if (!inOrderedList) {
        htmlBlocks.push("<ol>");
        inOrderedList = true;
      }
      const itemText = orderedMatch[2];
      htmlBlocks.push(`<li><p>${parseInline(itemText)}</p></li>`);
      i++;
      continue;
    }

    closeOpenLists();

    // 8. Tables
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("|") && lines[i].trim().endsWith("|")) {
        tableLines.push(lines[i].trim());
        i++;
      }

      if (tableLines.length > 0) {
        let hasHeader = false;
        let headerRow: string[] = [];
        const bodyRows: string[][] = [];

        let startIdx = 0;
        if (tableLines[0]) {
          const cells = tableLines[0].split("|").slice(1, -1).map(c => c.trim());
          const nextTableLine = tableLines[1];
          if (nextTableLine && /^[|\s\-:.]+$/.test(nextTableLine)) {
            hasHeader = true;
            headerRow = cells;
            startIdx = 2; 
          }
        }

        for (let r = startIdx; r < tableLines.length; r++) {
          const cells = tableLines[r].split("|").slice(1, -1).map(c => c.trim());
          bodyRows.push(cells);
        }

        if (!hasHeader && tableLines.length > 0) {
          const cells = tableLines[0].split("|").slice(1, -1).map(c => c.trim());
          bodyRows.unshift(cells);
        }

        let tableHtml = "<table>";
        if (hasHeader) {
          tableHtml += "<thead><tr>";
          headerRow.forEach(cell => {
            tableHtml += `<th><p>${parseInline(cell)}</p></th>`;
          });
          tableHtml += "</tr></thead>";
        }
        tableHtml += "<tbody>";
        bodyRows.forEach(row => {
          tableHtml += "<tr>";
          row.forEach(cell => {
            tableHtml += `<td><p>${parseInline(cell)}</p></td>`;
          });
          tableHtml += "</tr>";
        });
        tableHtml += "</tbody></table>";
        htmlBlocks.push(tableHtml);
      }
      continue;
    }

    if (trimmed === "") {
      htmlBlocks.push("<p><br></p>");
    } else {
      htmlBlocks.push(`<p>${parseInline(line)}</p>`);
    }
    i++;
  }

  closeAll();
  return htmlBlocks.join("");
}
