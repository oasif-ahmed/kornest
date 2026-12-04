import mongoose from "mongoose";

const TaskHistorySchema = new mongoose.Schema(
  {
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Task",
      required: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },
    sprintId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Sprint",
    },
    action: {
      type: String,
      enum: ["CREATED", "STATUS_CHANGE", "POINTS_CHANGE", "ASSIGNEE_CHANGE", "SPRINT_CHANGE", "PROJECT_CHANGE", "TEAM_CHANGE", "DELETED", "COMMENT_ADDED", "ATTACHMENT_ADDED"],
      required: true,
    },
    fromValue: mongoose.Schema.Types.Mixed,
    toValue: mongoose.Schema.Types.Mixed,
    timestamp: {
      type: Date,
      default: Date.now,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    userName: {
      type: String,
    },
  },
  { timestamps: true }
);

TaskHistorySchema.index({ organizationId: 1 });
TaskHistorySchema.index({ taskId: 1 });
TaskHistorySchema.index({ timestamp: -1 });

export const TaskHistory = (mongoose.models.TaskHistory ||
  mongoose.model("TaskHistory", TaskHistorySchema)) as any;
