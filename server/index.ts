import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import { handleDemo } from "./routes/demo";
import { handleMeetHealth } from "./routes/meet-health";
import { handleMetrics } from "./routes/metrics";
import { handleStorageHealth } from "./routes/storage-health";
import { RequestHandler } from "express";
import { 
  handleLogin, 
  handleSignup, 
  handleForgotPassword,
  handleResetPassword,
  handleChangePassword,
  handleVerifyEmail,
  handleVerifyEmailCode,
  handleResendVerification,
  handleInvite,
  handleGetInvite,
  handleAcceptInvite,
  handleGetInvites,
  handleCancelInvite,
  handleGetMembers,
  handleUpdateMemberRole,
  handleRemoveMember,
  handleSetup2FA,
  handleVerify2FA,
  handleDisable2FA,
  handleGetMe,
  handleUpdateProfile,
  handleOAuthLogin,
  handleTransferOwnership,
} from "./routes/auth";
import {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteSubmission,
  deleteTask,
  addComment,
  addAttachment,
  getBacklog,
  clearBacklog,
  moveTask,
  reorderTasks,
  getActivity,
  getTaskHistory,
  bulkUpdateTasks,
} from "./routes/tasks";
import {
  getLabels,
  createLabel,
  updateLabel,
  deleteLabel,
} from "./routes/labels";
import {
  getOrgAgileSettings,
  patchOrgAgileSettings,
} from "./routes/orgSettings";
import { globalSearch } from "./routes/search";
import { handleUpload } from "./routes/upload";
import { handleFileDownload } from "./routes/download";
import {
  confirmBillingCheckout,
  createBillingCheckout,
  createBillingPortal,
  getBillingInvoices,
  getBillingPlan,
  handleStripeWebhook,
} from "./routes/billing";
import { getOnboarding, patchOnboarding, resetOnboarding } from "./routes/onboarding";
import {
  getChannels,
  getMessages,
  sendMessage,
  editMessage,
  addReaction,
  createChannel,
  getTeamMembers,
  getRecentConversations,
  deleteChannel,
  updateChannelMembers,
  getChatUnreadCount,
  markConversationAsRead,
  markChannelAsRead,
} from "./routes/chat";
import {
  getMeetings,
  getMeetingById,
  createMeeting,
  updateMeeting,
  deleteMeeting,
  joinMeeting,
  handleRespondToMeeting,
  handleSendMeetingInvites,
  getMeetingHistory,
} from "./routes/meetings";
import {
  getMeetingRecordings,
  deleteMeetingRecording,
} from "./routes/meeting-recordings";
import {
  getSprints,
  getSprintById,
  createSprint,
  updateSprint,
  deleteSprint,
  getBurndown,
  getBurnup,
  startSprint,
  completeSprint,
} from "./routes/sprints";
import { getFlowMetrics, getForecast, exportTasksCsv, getEscapedDefects } from "./routes/reports";
import {
  getCustomFields,
  createCustomField,
  updateCustomField,
  deleteCustomField,
} from "./routes/customFields";
import {
  getDocs,
  getDocById,
  createDoc,
  updateDoc,
  deleteDoc,
  restoreDoc,
  reorderDoc,
  verifyDocPassword,
  addDocLinkedItem,
  removeDocLinkedItem,
  getDocFavorites,
  addDocFavorite,
  removeDocFavorite,
  transferDocOwnership,
} from "./routes/docs";
import {
  handleGetUsers,
  handleAddUser,
  handleUpdateUserRole,
  handleUpdateUserStatus,
  handleDeleteUser,
  handleGetEmailSettings,
  handleUpdateEmailSettings,
  handleSendTestEmail,
  handleGetStats,
  handleGetAdminActivity,
} from "./routes/admin";
import {
  getTeams,
  getTeamById,
  addTeamMember,
  removeTeamMember,
  createTeam,
  updateTeam,
  deleteTeam,
  patchTeamMemberRole,
  transferTeamAdmin,
} from "./routes/teams";
import {
  getProjects,
  getProjectById,
  getProjectTasks,
  createProject,
  updateProject,
  deleteProject,
  addMilestone,
  updateMilestone,
  deleteMilestone,
  patchProjectMemberRole,
  patchProjectSettings,
} from "./routes/projects";
import { handleGetAgoraToken } from "./routes/agora";
import {
  getChannels as getNoticeChannels,
  createChannel as createNoticeChannel,
  updateChannel as updateNoticeChannel,
  deleteNoticeChannel,
  getNotices,
  searchNotices,
  getNoticeById,
  getStats as getNoticeStats,
  createNotice,
  updateNotice,
  deleteNotice,
  markAsRead as markNoticeAsRead,
  acknowledgeNotice as acknowledgeNoticeHandler,
  getNoticeReceipts,
  exportNoticeReceipts,
  getNoticeAuditLogs,
  getNoticeComments,
  createNoticeComment,
  deleteNoticeComment,
} from "./routes/notices";
import {
  getNotifications,
  getNotificationsUnreadCount,
  markNotificationReadHandler,
  markAllNotificationsReadHandler,
  dismissNotificationHandler,
  dismissAllNotificationsHandler,
} from "./routes/notifications";
import {
  getLeaveBalance,
  getLeaveRequests,
  createLeaveRequest,
  updateLeaveRequest,
  getLeaveStats,
  getLeaveReports,
  getLeavePolicies,
  createLeavePolicy,
  updateLeavePolicy,
  deleteLeavePolicy,
  assignLeavePolicy,
  getLeaveAssignments,
  removeLeaveAssignment,
  getLeaveConflicts,
  getLeaveBalances,
  getLeaveCapacity,
  getLeaveApprovalPreview,
  getLeaveHolidays,
  createLeaveHoliday,
  deleteLeaveHoliday,
  seedLeaveHolidays,
  exportLeaveData,
  getLeaveDelegation,
  updateLeaveDelegation,
  updateLeaveNotificationPrefs,
  getLeaveManagerMeta,
  updateOrgLeaveSettings,
  overrideLeaveBalance,
  runLeaveAccrualJob,
  runLeaveCarryForwardJob,
} from "./routes/leave";
import {
  getSupportArticles,
  getSupportStatus,
  getSupportTickets,
  getSupportTicketById,
  createSupportTicket,
  replySupportTicket,
} from "./routes/support";
import {
  handlePlatformLogin,
  handleGetPlatformMe,
  handleUpdatePlatformMe,
  handleListPlatformAdmins,
  handleCreatePlatformAdmin,
  handleUpdatePlatformAdmin,
  handleResetPlatformAdminPassword,
  handleChangePlatformAdminPassword,
  handleGetOverview,
  handleGetOrgs,
  handleGetOrgDetail,
  handleChangePlan,
  handleChangeStatus,
  handleExtendTrial,
  handleGetBillingOverview,
  handleGetBillingInvoices,
  handleGetTrials,
  handleGetPublicSettings,
  handleGetSettings,
  handleUpdateSettings,
  handleUpdateOrgNotes,
  handleGetOrgMembers,
  handleGetOrgActivity,
  handleGetOrgUserActivity,
  handleGetActivityLogs,
  handleGetOrgInvoices,
  handleExportOrgsCsv,
} from "./routes/platform";
import {
  handleGetPlatformSupportStats,
  handleListPlatformSupportTickets,
  handleGetPlatformSupportTicket,
  handleUpdatePlatformSupportTicket,
  handleReplyPlatformSupportTicket,
  handleDeletePlatformSupportTicket,
  handleUploadPlatformSupportAttachment,
  handleDownloadPlatformSupportFile,
  handleListPlatformSupportArticles,
  handleCreatePlatformSupportArticle,
  handleUpdatePlatformSupportArticle,
  handleDeletePlatformSupportArticle,
} from "./routes/platformSupport";

// Configure multer for video uploads (max 2GB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 * 1024 },
});

export function createServer() {
  const app = express();

  // Middleware
  app.use(cors());

  // Stripe webhook requires raw body — must register before express.json()
  app.post(
    "/api/billing/webhook",
    express.raw({ type: "application/json" }),
    handleStripeWebhook
  );

  // Large limit: clients upload base64 JSON (~4/3 size of binary); must stay below reverse-proxy body limits on Hetzner/nginx
  app.use(express.json({ limit: "100mb" }));
  app.use(express.urlencoded({ extended: true, limit: "100mb" }));

  // Example API routes
  app.get("/api/ping", (_req, res) => {
    const ping = process.env.PING_MESSAGE ?? "ping";
    res.json({ message: ping });
  });

  app.get("/api/health/meet", handleMeetHealth);
  app.get("/api/health/storage", handleStorageHealth);
  app.get("/metrics", handleMetrics);

  app.get("/api/demo", handleDemo);

  // Upload (must be before parametric routes)
  app.post("/api/upload", handleUpload);
  app.get("/api/files/download", handleFileDownload);

  // Billing
  app.get("/api/billing/plan", getBillingPlan);
  app.get("/api/billing/invoices", getBillingInvoices);
  app.post("/api/billing/checkout", createBillingCheckout);
  app.post("/api/billing/checkout/confirm", confirmBillingCheckout);
  app.post("/api/billing/portal", createBillingPortal);

  // Onboarding
  app.get("/api/onboarding", getOnboarding);
  app.patch("/api/onboarding", patchOnboarding);
  app.post("/api/onboarding/reset", resetOnboarding);

  // Auth routes
  app.post("/api/auth/login", handleLogin);
  app.post("/api/auth/signup", handleSignup);
  app.post("/api/auth/forgot-password", handleForgotPassword);
  app.post("/api/auth/reset-password", handleResetPassword);
  app.post("/api/auth/change-password", handleChangePassword);
  app.post("/api/auth/verify-email", handleVerifyEmail);
  app.post("/api/auth/verify-email-code", handleVerifyEmailCode);
  app.post("/api/auth/resend-verification", handleResendVerification);
  app.get("/api/auth/me", handleGetMe);
  app.put("/api/auth/profile", handleUpdateProfile);

  // Platform admin routes (separate platform_admins collection)
  app.post("/api/platform/auth/login", handlePlatformLogin);
  app.get("/api/platform/me", handleGetPlatformMe);
  app.patch("/api/platform/me", handleUpdatePlatformMe);
  app.get("/api/platform/admins", handleListPlatformAdmins);
  app.post("/api/platform/admins", handleCreatePlatformAdmin);
  app.patch("/api/platform/admins/me/password", handleChangePlatformAdminPassword);
  app.post("/api/platform/admins/:id/reset-password", handleResetPlatformAdminPassword);
  app.patch("/api/platform/admins/:id", handleUpdatePlatformAdmin);
  app.get("/api/platform/overview", handleGetOverview);
  app.get("/api/platform/orgs/export.csv", handleExportOrgsCsv);
  app.get("/api/platform/orgs", handleGetOrgs);
  app.get("/api/platform/orgs/:id", handleGetOrgDetail);
  app.patch("/api/platform/orgs/:id/plan", handleChangePlan);
  app.patch("/api/platform/orgs/:id/status", handleChangeStatus);
  app.patch("/api/platform/orgs/:id/trial", handleExtendTrial);
  app.patch("/api/platform/orgs/:id/notes", handleUpdateOrgNotes);
  app.get("/api/platform/orgs/:id/members", handleGetOrgMembers);
  app.get("/api/platform/orgs/:id/activity", handleGetOrgActivity);
  app.get("/api/platform/orgs/:id/user-activity", handleGetOrgUserActivity);
  app.get("/api/platform/activity", handleGetActivityLogs);
  app.get("/api/platform/orgs/:id/invoices", handleGetOrgInvoices);
  app.get("/api/platform/billing/overview", handleGetBillingOverview);
  app.get("/api/platform/billing/invoices", handleGetBillingInvoices);
  app.get("/api/platform/trials", handleGetTrials);
  app.get("/api/platform/settings/public", handleGetPublicSettings);
  app.get("/api/platform/settings", handleGetSettings);
  app.patch("/api/platform/settings", handleUpdateSettings);

  // Platform support management
  app.get("/api/platform/support/stats", handleGetPlatformSupportStats);
  app.get("/api/platform/support/tickets", handleListPlatformSupportTickets);
  app.get("/api/platform/support/tickets/:id", handleGetPlatformSupportTicket);
  app.patch("/api/platform/support/tickets/:id", handleUpdatePlatformSupportTicket);
  app.post("/api/platform/support/tickets/:id/replies", handleReplyPlatformSupportTicket);
  app.post(
    "/api/platform/support/tickets/:id/upload",
    ...handleUploadPlatformSupportAttachment
  );
  app.get(
    "/api/platform/support/tickets/:id/files/download",
    handleDownloadPlatformSupportFile
  );
  app.delete("/api/platform/support/tickets/:id", handleDeletePlatformSupportTicket);
  app.get("/api/platform/support/articles", handleListPlatformSupportArticles);
  app.post("/api/platform/support/articles", handleCreatePlatformSupportArticle);
  app.patch("/api/platform/support/articles/:id", handleUpdatePlatformSupportArticle);
  app.delete("/api/platform/support/articles/:id", handleDeletePlatformSupportArticle);
  
  // OAuth stub — only registered when explicitly enabled (real OAuth not implemented yet)
  if (process.env.OAUTH_ENABLED === "true") {
    app.post("/api/auth/oauth/:provider", handleOAuthLogin);
  }
  
  // Organization & Team routes
  app.post("/api/auth/invite", handleInvite);
  app.get("/api/auth/invite", handleGetInvite);
  app.post("/api/auth/accept-invite", handleAcceptInvite);
  app.get("/api/auth/invites", handleGetInvites);
  app.delete("/api/auth/invites/:id", handleCancelInvite);
  app.get("/api/auth/members", handleGetMembers);
  app.patch("/api/auth/members/:userId/role", handleUpdateMemberRole);
  app.delete("/api/auth/members/:userId", handleRemoveMember);
  app.post("/api/auth/transfer-ownership", handleTransferOwnership);
  
  // Sub-Team routes
  app.get("/api/teams", getTeams);
  app.get("/api/teams/:id", getTeamById);
  app.post("/api/teams", createTeam);
  app.patch("/api/teams/:id", updateTeam);
  app.delete("/api/teams/:id", deleteTeam);
  app.post("/api/teams/:id/members", addTeamMember);
  app.delete("/api/teams/:id/members/:memberId", removeTeamMember);
  app.patch("/api/teams/:id/members/:memberId/role", patchTeamMemberRole);
  app.post("/api/teams/:id/transfer-admin", transferTeamAdmin);
  
  // Project routes
  app.get("/api/projects", getProjects);
  app.get("/api/projects/:id/tasks", getProjectTasks);
  app.get("/api/projects/:id", getProjectById);
  app.post("/api/projects", createProject);
  app.patch("/api/projects/:id", updateProject);
  app.patch("/api/projects/:id/members", patchProjectMemberRole);
  app.patch("/api/projects/:id/settings", patchProjectSettings);
  app.delete("/api/projects/:id", deleteProject);
  app.post("/api/projects/:id/milestones", addMilestone);
  app.patch("/api/projects/:id/milestones/:milestoneId", updateMilestone);
  app.delete("/api/projects/:id/milestones/:milestoneId", deleteMilestone);
  
  // 2FA routes
  app.post("/api/auth/2fa/setup", handleSetup2FA);
  app.post("/api/auth/2fa/verify", handleVerify2FA);
  app.delete("/api/auth/2fa", handleDisable2FA);

  app.patch("/api/onboarding", patchOnboarding);
  app.post("/api/onboarding/reset", resetOnboarding);

  app.get("/api/search", globalSearch);

  // Org agile settings (WIP, templates, automation) — AGILE-P2
  app.get("/api/org/agile-settings", getOrgAgileSettings);
  app.patch("/api/org/agile-settings", patchOrgAgileSettings);

  // Task routes
  app.get("/api/tasks", getTasks);
  app.get("/api/tasks/activity", getActivity);
  app.get("/api/tasks/backlog", getBacklog);
  app.delete("/api/tasks/backlog", clearBacklog);
  app.get("/api/tasks/:id", getTaskById);
  app.get("/api/tasks/:id/history", getTaskHistory);
  app.post("/api/tasks", createTask);
  app.patch("/api/tasks/move", moveTask);
  app.patch("/api/tasks/reorder", reorderTasks);
  app.patch("/api/tasks/bulk", bulkUpdateTasks);
  app.patch("/api/tasks/:id", updateTask);
  app.delete("/api/tasks/:id/submissions/:index", deleteSubmission);
  app.delete("/api/tasks/:id", deleteTask);
  app.post("/api/tasks/:id/comments", addComment);
  app.post("/api/tasks/:id/attachments", addAttachment);

  // Task labels (AGILE-P1-009)
  app.get("/api/labels", getLabels);
  app.post("/api/labels", createLabel);
  app.patch("/api/labels/:id", updateLabel);
  app.delete("/api/labels/:id", deleteLabel);

  app.get("/api/custom-fields", getCustomFields);
  app.post("/api/custom-fields", createCustomField);
  app.patch("/api/custom-fields/:id", updateCustomField);
  app.delete("/api/custom-fields/:id", deleteCustomField);

  // Chat routes
  app.get("/api/channels", getChannels);
  app.post("/api/channels", createChannel);
  app.delete("/api/channels/:channelId", deleteChannel);
  app.get("/api/team-members", getTeamMembers);
  app.get("/api/conversations", getRecentConversations);
  app.post("/api/conversations/read", markConversationAsRead);
  app.post("/api/channels/:channelId/read", markChannelAsRead);
  app.get("/api/chat/unread-count", getChatUnreadCount);
  app.get("/api/messages", getMessages);
  app.post("/api/messages", sendMessage);
  app.patch("/api/messages/:messageId", editMessage);
  app.post("/api/messages/:messageId/reaction", addReaction);
  app.post("/api/channels/:channelId/members", updateChannelMembers);

  // Meetings routes
  app.get("/api/meetings", getMeetings);
  app.get("/api/meetings/recordings", getMeetingRecordings);
  app.delete("/api/meetings/recordings/:fileId", deleteMeetingRecording);
  app.get("/api/meetings/history", getMeetingHistory);
  app.get("/api/meetings/:id/respond", handleRespondToMeeting);
  app.post("/api/meetings/:id/send-invites", handleSendMeetingInvites);
  app.get("/api/meetings/:id", getMeetingById);
  app.post("/api/meetings", createMeeting);
  app.patch("/api/meetings/:id", updateMeeting);
  app.delete("/api/meetings/:id", deleteMeeting);
  app.post("/api/meetings/:id/join", joinMeeting);

  // Admin routes
  app.get("/api/admin/users", handleGetUsers);
  app.post("/api/admin/users", handleAddUser);
  app.patch("/api/admin/users/:userId/role", handleUpdateUserRole);
  app.patch("/api/admin/users/:userId/status", handleUpdateUserStatus);
  app.delete("/api/admin/users/:userId", handleDeleteUser);
  app.get("/api/admin/email-settings", handleGetEmailSettings);
  app.put("/api/admin/email-settings", handleUpdateEmailSettings);
  app.post("/api/admin/email-test", handleSendTestEmail);
  app.get("/api/admin/stats", handleGetStats);
  app.get("/api/admin/activity", handleGetAdminActivity);

  // Sprint Routes
  app.get("/api/sprints", getSprints);
  app.post("/api/sprints", createSprint);
  app.get("/api/sprints/:id", getSprintById);
  app.patch("/api/sprints/:id", updateSprint);
  app.delete("/api/sprints/:id", deleteSprint);
  app.patch("/api/sprints/:id/start", startSprint);
  app.patch("/api/sprints/:id/complete", completeSprint);
  app.get("/api/sprints/:id/burndown", getBurndown);
  app.get("/api/sprints/:id/burnup", getBurnup);
  app.get("/api/reports/flow-metrics", getFlowMetrics);
  app.get("/api/reports/forecast", getForecast);
  app.get("/api/reports/export.csv", exportTasksCsv);
  app.get("/api/reports/escaped-defects", getEscapedDefects);

  // Document routes
  app.get("/api/docs", getDocs);
  app.post("/api/docs", createDoc);
  app.get("/api/docs/favorites", getDocFavorites);
  app.get("/api/docs/:id", getDocById);
  app.patch("/api/docs/:id", updateDoc);
  app.delete("/api/docs/:id", deleteDoc);
  app.post("/api/docs/:id/restore", restoreDoc);
  app.post("/api/docs/:id/favorite", addDocFavorite);
  app.delete("/api/docs/:id/favorite", removeDocFavorite);
  app.post("/api/docs/:id/transfer-ownership", transferDocOwnership);
  app.patch("/api/docs/:id/reorder", reorderDoc);
  app.post("/api/docs/:id/verify", verifyDocPassword);
  app.post("/api/docs/:id/linked-items", addDocLinkedItem);
  app.delete("/api/docs/:id/linked-items", removeDocLinkedItem);

  // Agora routes
  app.get("/api/agora/token", handleGetAgoraToken);

  // Notification routes
  app.get("/api/notifications", getNotifications);
  app.get("/api/notifications/unread-count", getNotificationsUnreadCount);
  app.patch("/api/notifications/read-all", markAllNotificationsReadHandler);
  app.patch("/api/notifications/:id/read", markNotificationReadHandler);
  app.delete("/api/notifications", dismissAllNotificationsHandler);
  app.delete("/api/notifications/:id", dismissNotificationHandler);

  // Notice routes
  app.get("/api/notices/channels", getNoticeChannels);
  app.post("/api/notices/channels", createNoticeChannel);
  app.patch("/api/notices/channels/:id", updateNoticeChannel);
  app.delete("/api/notices/channels/:id", deleteNoticeChannel);
  app.get("/api/notices", getNotices);
  app.get("/api/notices/stats", getNoticeStats);
  app.get("/api/notices/search", searchNotices);
  app.post("/api/notices", createNotice);
  app.get("/api/notices/:id", getNoticeById);
  app.patch("/api/notices/:id", updateNotice);
  app.delete("/api/notices/:id", deleteNotice);
  app.post("/api/notices/:id/read", markNoticeAsRead);
  app.post("/api/notices/:id/acknowledge", acknowledgeNoticeHandler);
  app.get("/api/notices/:id/receipts", getNoticeReceipts);
  app.get("/api/notices/:id/receipts/export", exportNoticeReceipts);
  app.get("/api/notices/:id/audit", getNoticeAuditLogs);
  app.get("/api/notices/:id/comments", getNoticeComments);
  app.post("/api/notices/:id/comments", createNoticeComment);
  app.delete("/api/notices/:id/comments/:commentId", deleteNoticeComment);

  // Leave Management routes
  app.get("/api/leave/balance", getLeaveBalance);
  app.get("/api/leave/requests", getLeaveRequests);
  app.post("/api/leave/requests", createLeaveRequest);
  app.patch("/api/leave/requests/:id", updateLeaveRequest);
  app.get("/api/leave/stats", getLeaveStats);
  app.get("/api/leave/reports", getLeaveReports);
  app.get("/api/leave/policies", getLeavePolicies);
  app.post("/api/leave/policies", createLeavePolicy);
  app.patch("/api/leave/policies/:id", updateLeavePolicy);
  app.delete("/api/leave/policies/:id", deleteLeavePolicy);
  app.post("/api/leave/assign", assignLeavePolicy);
  app.get("/api/leave/assignments", getLeaveAssignments);
  app.post("/api/leave/assignments/remove", removeLeaveAssignment);
  app.get("/api/leave/conflicts", getLeaveConflicts);
  app.get("/api/leave/balances", getLeaveBalances);
  app.get("/api/leave/capacity", getLeaveCapacity);
  app.get("/api/leave/approval-preview", getLeaveApprovalPreview);
  app.get("/api/leave/holidays", getLeaveHolidays);
  app.post("/api/leave/holidays", createLeaveHoliday);
  app.delete("/api/leave/holidays/:id", deleteLeaveHoliday);
  app.post("/api/leave/holidays/seed", seedLeaveHolidays);
  app.get("/api/leave/export", exportLeaveData);
  app.get("/api/leave/delegation", getLeaveDelegation);
  app.put("/api/leave/delegation", updateLeaveDelegation);
  app.put("/api/leave/notification-preferences", updateLeaveNotificationPrefs);
  app.get("/api/leave/manager-meta", getLeaveManagerMeta);
  app.patch("/api/leave/org-settings", updateOrgLeaveSettings);
  app.patch("/api/leave/balance/override", overrideLeaveBalance);
  app.post("/api/leave/jobs/accrual", runLeaveAccrualJob);
  app.post("/api/leave/jobs/carry-forward", runLeaveCarryForwardJob);

  // Support Center
  app.get("/api/support/articles", getSupportArticles);
  app.get("/api/support/status", getSupportStatus);
  app.get("/api/support/tickets", getSupportTickets);
  app.post("/api/support/tickets", createSupportTicket);
  app.get("/api/support/tickets/:id", getSupportTicketById);
  app.post("/api/support/tickets/:id/replies", replySupportTicket);

  return app;
}
