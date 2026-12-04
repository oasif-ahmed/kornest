import mongoose from "mongoose";

const sprintMetricsSchema = new mongoose.Schema(
  {
    committedPoints: { type: Number, default: 0 },
    completedPoints: { type: Number, default: 0 },
    carryOverCount: { type: Number, default: 0 },
    carryOverPoints: { type: Number, default: 0 },
    completedAt: { type: Date },
  },
  { _id: false }
);

const sprintSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    goal: { type: String },
    startDate: { type: Date },
    endDate: { type: Date },
    status: {
      type: String,
      enum: ["PLANNED", "ACTIVE", "COMPLETED"],
      default: "PLANNED",
    },
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization" },
    /** Optional project scope — null = org-wide (AGILE-P1-004). */
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", default: null },
    /** Multi-project portfolio link (AGILE-P3-005). Empty = org-wide with projectId. */
    projectIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Project" }],
    /** Team capacity in story points for this sprint (AGILE-P1-005). */
    capacityPoints: { type: Number, default: null },
    /** Frozen when sprint is completed — used for velocity / history (AGILE-P0-004). */
    metrics: { type: sprintMetricsSchema, default: null },
    /** Retro notes captured on complete (AGILE-P2-008). */
    retrospective: { type: String, default: "" },
  },
  { timestamps: true }
);

sprintSchema.index({ organizationId: 1 });
sprintSchema.index({ organizationId: 1, projectId: 1 });
sprintSchema.index({ status: 1 });

sprintSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret) => {
    (ret as any).id = ret._id?.toString();
    delete ret._id;
    delete ret.__v;
    if ((ret as any).projectId) {
      (ret as any).projectId = (ret as any).projectId.toString();
    } else {
      (ret as any).projectId = null;
    }
    if (Array.isArray((ret as any).projectIds)) {
      (ret as any).projectIds = (ret as any).projectIds
        .map((id: any) => id?.toString?.() || String(id))
        .filter(Boolean);
    } else {
      (ret as any).projectIds = [];
    }
    if (ret.metrics?.completedAt) {
      ret.metrics.completedAt = new Date(ret.metrics.completedAt).toISOString();
    }
    return ret;
  },
});

// Force schema refresh so metrics path is not stripped by a stale in-memory model.
if (mongoose.models.Sprint) {
  console.log("[database] Re-registering Sprint model to pick up schema changes...");
  delete mongoose.models.Sprint;
  delete (mongoose.connection.models as Record<string, unknown>).Sprint;
}

export const Sprint = mongoose.model("Sprint", sprintSchema);
