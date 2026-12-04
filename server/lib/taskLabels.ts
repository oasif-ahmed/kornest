import mongoose from "mongoose";
import { Label } from "../models/Label";

export async function validateOrgLabelIds(
  ids: string[] | undefined,
  organizationId: string | undefined
): Promise<{ ok: true; ids: string[] } | { ok: false; error: string }> {
  if (!ids) return { ok: true, ids: [] };
  if (!organizationId) {
    return { ok: false, error: "Organization required to set labels" };
  }

  const unique = [...new Set(ids.map(String))];
  for (const id of unique) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return { ok: false, error: "Invalid label id" };
    }
  }
  if (unique.length === 0) return { ok: true, ids: [] };

  const found = await (Label as any)
    .find({
      _id: { $in: unique },
      organizationId: new mongoose.Types.ObjectId(organizationId),
    })
    .select("_id")
    .lean();

  if (found.length !== unique.length) {
    return { ok: false, error: "One or more labels are not in your organization" };
  }

  return { ok: true, ids: unique };
}
