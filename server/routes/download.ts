import { RequestHandler } from "express";
import { OrganizationFile } from "../models";

function safeFilename(name: string): string {
  const base = name.replace(/[/\\?%*:|"<>]/g, "_").trim() || "download";
  return base.slice(0, 200);
}

function contentDisposition(filename: string): string {
  const safe = safeFilename(filename);
  const encoded = encodeURIComponent(filename);
  return `attachment; filename="${safe}"; filename*=UTF-8''${encoded}`;
}

export const handleFileDownload: RequestHandler = async (req, res) => {
  try {
    const { requireOrgContext } = await import("../lib/featureGate");
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;

    const fileUrl = typeof req.query.url === "string" ? req.query.url.trim() : "";
    if (!fileUrl) {
      return res.status(400).json({ error: "Missing file url" });
    }

    const requestedName =
      typeof req.query.name === "string" && req.query.name.trim()
        ? req.query.name.trim()
        : undefined;

    const file = await OrganizationFile.findOne({
      url: fileUrl,
      organizationId: ctx.user.organizationId,
      deletedAt: null,
    }).lean();

    if (!file) {
      return res.status(404).json({ error: "File not found" });
    }

    const upstream = await fetch(file.url);
    if (!upstream.ok) {
      return res.status(502).json({ error: "Failed to fetch file from storage" });
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    const filename = requestedName || file.originalName || "download";

    res.setHeader("Content-Type", file.mimeType || "application/octet-stream");
    res.setHeader("Content-Disposition", contentDisposition(filename));
    res.setHeader("Content-Length", buffer.length);
    return res.send(buffer);
  } catch (error) {
    console.error("Error downloading file:", error);
    return res.status(500).json({ error: "Failed to download file" });
  }
};
