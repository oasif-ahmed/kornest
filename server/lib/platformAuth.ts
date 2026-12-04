import { Request, Response } from "express";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import { PlatformAdmin } from "../models/PlatformAdmin";

const SALT_ROUNDS = 10;

export function generatePlatformAdminToken(adminId: string): string {
  return Buffer.from(`padmin:${adminId}:${Date.now()}`).toString("base64");
}

export function resolvePlatformAdminId(
  admin?: { id?: string; _id?: string } | null,
  token?: string | null
): string | null {
  if (admin?.id && typeof admin.id === "string") return admin.id;
  if (admin?._id) {
    const raw = admin._id as string | { toString?: () => string };
    return typeof raw === "string" ? raw : raw.toString?.() ?? null;
  }
  if (token) {
    try {
      const decoded = Buffer.from(token, "base64").toString("utf8");
      if (!decoded.startsWith("padmin:")) return null;
      const adminId = decoded.split(":")[1];
      if (adminId && /^[0-9a-fA-F]{24}$/.test(adminId)) return adminId;
    } catch {
      // ignore
    }
  }
  return null;
}

export async function getPlatformAdminFromReq(
  req: Request
): Promise<any | null> {
  const headerId = req.headers["x-platform-admin-id"] as string | undefined;
  if (headerId && mongoose.Types.ObjectId.isValid(headerId)) {
    const admin = await PlatformAdmin.findById(headerId).lean();
    if (admin?.isActive !== false) return admin;
    return null;
  }

  const token = req.headers["x-platform-admin-token"] as string | undefined;
  const adminId = resolvePlatformAdminId(null, token ?? null);
  if (!adminId) return null;

  const admin = await PlatformAdmin.findById(adminId).lean();
  if (!admin || admin.isActive === false) return null;
  return admin;
}

export async function requirePlatformAdmin(
  req: Request,
  res: Response
): Promise<any | null> {
  const admin = await getPlatformAdminFromReq(req);
  if (!admin) {
    res.status(401).json({ error: "Unauthorized" });
    return null;
  }
  return admin;
}

export async function hashPlatformAdminPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPlatformAdminPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function toPlatformAdminResponse(admin: any) {
  const rawId = admin.id ?? admin._id;
  const id =
    typeof rawId === "string"
      ? rawId
      : rawId?.toString?.() ?? String(rawId ?? "");

  return {
    id,
    email: admin.email,
    firstName: admin.firstName,
    lastName: admin.lastName,
    role: admin.role ?? "owner",
    isActive: admin.isActive !== false,
    lastLoginAt: admin.lastLoginAt
      ? new Date(admin.lastLoginAt).toISOString()
      : null,
    isPlatformAdmin: true,
  };
}
