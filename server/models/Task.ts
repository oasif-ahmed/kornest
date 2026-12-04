import mongoose from "mongoose";

const attachmentSchema = new mongoose.Schema({
  type: { type: String, enum: ["image", "video"], required: true },
  url: { type: String, required: true },
  name: { type: String },
}, { _id: false });

const commentSchema = new mongoose.Schema({
  id: { type: String, required: true },
  userId: { type: String, required: true },
  userName: { type: String, required: true },
  content: { type: String, default: "", required: false },
  timestamp: { type: String, required: true },
  attachments: [attachmentSchema],
}, { _id: false });

const submissionSchema = new mongoose.Schema({
  content: { type: String },
  attachments: [attachmentSchema],
  submittedAt: { type: Date },
  submittedBy: { type: String },
  submittedById: { type: mongoose.Schema.Types.ObjectId, ref: "User" }
}, { _id: false });

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, default: "" },
    status: { type: String, enum: ["todo", "in-progress", "review", "done"], default: "todo" },
    priority: { type: String, enum: ["low", "medium", "high"], default: "medium" },
    type: { 
      type: String, 
      enum: ["epic", "story", "task", "bug", "sub-task"], 
      default: "task" 
    },
    /** User ObjectId strings only — emails/names rejected by API (AGILE-P1-002). */
    assignees: [{ type: String }],
    /** Manual or derived blocked state (AGILE-P1-008). */
    isBlocked: { type: Boolean, default: false },
    /** Tasks that must complete before this one (AGILE-P1-008). */
    blockedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "Task" }],
    /** Org labels for filtering / grooming (AGILE-P1-009). */
    labels: [{ type: mongoose.Schema.Types.ObjectId, ref: "Label" }],
    /** Custom field values keyed by definition key (AGILE-P3-006). */
    customFields: { type: mongoose.Schema.Types.Mixed, default: {} },
    dueDate: { type: String },
    attachments: [attachmentSchema],
    comments: [commentSchema],
    commentsCount: { type: Number, default: 0 },
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization" },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project" },
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
    sprintId: { type: mongoose.Schema.Types.ObjectId, ref: "Sprint" },
    parentId: { type: mongoose.Schema.Types.ObjectId, ref: "Task" },
    storyPoints: { type: Number, default: 0 },
    backlogRank: { type: Number, default: 0 },
    sprintRank: { type: Number, default: 0 },
    position: { type: Number, default: 0 },
    submissions: [submissionSchema],
  },
  { timestamps: true }
);

taskSchema.index({ organizationId: 1 });
/** Board / sprint task lists (AGILE-P1-007). */
taskSchema.index({ organizationId: 1, sprintId: 1 });
/** Backlog ordered by rank: `{ sprintId: null, organizationId }` + `sort({ backlogRank: 1 })`. */
taskSchema.index({ organizationId: 1, backlogRank: 1 });
/** Board columns / status filters within a sprint. */
taskSchema.index({ organizationId: 1, sprintId: 1, status: 1 });
/** Board column ordering within sprint. */
taskSchema.index({ organizationId: 1, sprintId: 1, sprintRank: 1 });

taskSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret) => {
    (ret as any).id = (ret as any)._id?.toString();
    delete (ret as any)._id;
    delete (ret as any).__v;
    return ret;
  },
});

// Force schema refresh in development to avoid stale model issues
if (mongoose.models.Task) {
  console.log("[database] Re-registering Task model to pick up schema changes...");
  delete mongoose.models.Task;
}

export const Task = mongoose.model("Task", taskSchema);
