import mongoose from "mongoose";
import { Project } from "../models";

/** Ensure projectId is null or belongs to the organization. */
export async function validateOrgProjectId(
  projectId: string | null | undefined,
  organizationId: string | mongoose.Types.ObjectId | undefined
): Promise<{ ok: true; projectId: string | null } | { ok: false; error: string }> {
  if (projectId == null || projectId === "") {
    return { ok: true, projectId: null };
  }
  if (!mongoose.Types.ObjectId.isValid(projectId) || !/^[a-fA-F0-9]{24}$/.test(projectId)) {
    return { ok: false, error: "Invalid projectId" };
  }
  if (!organizationId) {
    return { ok: false, error: "Organization required to link a project" };
  }
  const project = await (Project as any)
    .findOne({ _id: projectId, organizationId })
    .select("_id")
    .lean();
  if (!project) {
    return { ok: false, error: "Project not found in your organization" };
  }
  return { ok: true, projectId };
}
