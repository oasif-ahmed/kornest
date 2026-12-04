import mongoose from "mongoose";

const milestoneSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, default: "" },
  date: { type: String, required: true },
  completed: { type: Boolean, default: false },
  active: { type: Boolean, default: false },
  assignee: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
});

const projectSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, default: "" },
    /** @deprecated Legacy mirror of effective health — use computedHealth + healthOverride */
    status: { type: String, default: "On Track" },
    lifecycleStatus: { type: String, default: "Planning" },
    archivedAt: { type: Date, default: null },
    computedHealth: { type: String, default: "On Track" },
    healthOverride: { type: String, default: null },
    healthOverrideReason: { type: String, default: null },
    progress: { type: Number, default: 0 },
    dueDate: { type: String },
    portfolio: { type: String, required: true },
    phase: { type: String, required: true },
    priority: { type: String, required: true },
    effort: { type: String, required: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    /** Per-member project roles (AGILE-P3-001). */
    memberRoles: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        role: {
          type: String,
          enum: ["lead", "contributor", "viewer"],
          default: "contributor",
        },
      },
    ],
    /** Project agile settings — sprintVisibility: org | members */
    settings: {
      sprintVisibility: { type: String, enum: ["org", "members"], default: "org" },
    },
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true },
    /** Owning squad for portfolio and capacity planning (TEAM-P0-006). */
    primaryTeamId: { type: mongoose.Schema.Types.ObjectId, ref: "Team", default: null },
    stats: {
      total: { type: Number, default: 0 },
      completed: { type: Number, default: 0 },
      inProgress: { type: Number, default: 0 },
      todo: { type: Number, default: 0 },
    },
    milestones: [milestoneSchema],
  },
  { timestamps: true }
);

projectSchema.index({ primaryTeamId: 1 });

// Virtual for id
projectSchema.virtual("id").get(function () {
  return this._id.toHexString();
});

projectSchema.set("toJSON", { virtuals: true });
projectSchema.set("toObject", { virtuals: true });

// Force schema refresh in development to avoid stale model issues
// (e.g. lifecycleStatus / archivedAt stripped if model was first loaded without them).
if (mongoose.models.Project) {
  console.log("[database] Re-registering Project model to pick up schema changes...");
  delete mongoose.models.Project;
  delete (mongoose.connection.models as Record<string, unknown>).Project;
}

export const Project = mongoose.model("Project", projectSchema);
