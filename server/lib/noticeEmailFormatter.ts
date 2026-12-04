/**
 * Format notice content for HTML emails.
 * Handles both rich HTML content (templates, rich editor) and plain text fallback.
 */
export function formatNoticeContentForEmail(content: string, contentFormat?: string): string {
  if (!content) return "";

  const isHtml =
    contentFormat === "html" ||
    /<\/?(h[1-6]|p|div|span|ul|ol|li|strong|b|em|i|u|a|br|blockquote|hr|table|tr|td|th)\b/i.test(content);

  if (isHtml) {
    // Inject email-safe inline styles into common HTML tags for email client compatibility
    let styledHtml = content
      .replace(/<h2>/gi, '<h2 style="font-size: 16px; font-weight: 700; color: #0f172a; margin: 14px 0 6px 0;">')
      .replace(/<h3>/gi, '<h3 style="font-size: 14px; font-weight: 700; color: #0f172a; margin: 12px 0 4px 0;">')
      .replace(/<p>/gi, '<p style="margin: 0 0 10px 0; line-height: 1.6; color: #334155;">')
      .replace(/<ul>/gi, '<ul style="margin: 6px 0 12px 0; padding-left: 20px; color: #334155;">')
      .replace(/<ol>/gi, '<ol style="margin: 6px 0 12px 0; padding-left: 20px; color: #334155;">')
      .replace(/<li>/gi, '<li style="margin-bottom: 4px; line-height: 1.5;">')
      .replace(/<strong>/gi, '<strong style="font-weight: 700; color: #0f172a;">')
      .replace(/<b>/gi, '<b style="font-weight: 700; color: #0f172a;">');

    return `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 13px; color: #334155; line-height: 1.6;">${styledHtml}</div>`;
  }

  // Plain text fallback
  const escaped = content
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

  return `<p style="font-size: 13px; color: #334155; line-height: 1.6; white-space: pre-wrap; margin: 0;">${escaped}</p>`;
}

/**
 * Render email HTML block for notice attachments (if present).
 */
export function formatNoticeAttachmentsForEmail(attachments?: Array<{ url: string; filename: string }>): string {
  if (!attachments || attachments.length === 0) return "";

  const items = attachments
    .map(
      (att) => `
        <li style="margin-bottom: 6px;">
          <a href="${att.url}" target="_blank" rel="noopener noreferrer" style="color: #0284c7; text-decoration: underline; font-weight: 600; font-size: 13px;">
            📎 ${escapeHtml(att.filename)}
          </a>
        </li>
      `
    )
    .join("");

  return `
    <div style="margin-top: 16px; padding-top: 14px; border-top: 1px dashed #cbd5e1;">
      <p style="font-size: 12px; font-weight: 700; color: #64748b; margin: 0 0 8px 0; text-transform: uppercase; letter-spacing: 0.5px;">Attachments (${attachments.length})</p>
      <ul style="list-style: none; padding: 0; margin: 0;">${items}</ul>
    </div>
  `;
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
