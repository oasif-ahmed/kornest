import { RequestHandler } from "express";
import { getUserFromReq } from "../lib/requestAuth";
import {
  dismissAllNotifications,
  dismissNotification,
  getUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../services/notificationService";

export const getNotifications: RequestHandler = async (req, res) => {
  try {
    const user = await getUserFromReq(req);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 30;
    const unreadOnly = req.query.unreadOnly === "true";

    const result = await listNotifications(user._id.toString(), { limit, unreadOnly });
    res.json(result);
  } catch (error) {
    console.error("[notifications] list error:", error);
    res.status(500).json({ error: "Failed to fetch notifications" });
  }
};

export const getNotificationsUnreadCount: RequestHandler = async (req, res) => {
  try {
    const user = await getUserFromReq(req);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const count = await getUnreadCount(user._id.toString());
    res.json({ unreadCount: count });
  } catch (error) {
    console.error("[notifications] unread count error:", error);
    res.status(500).json({ error: "Failed to fetch unread count" });
  }
};

export const markNotificationReadHandler: RequestHandler = async (req, res) => {
  try {
    const user = await getUserFromReq(req);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const notification = await markNotificationRead(user._id.toString(), req.params.id);
    if (!notification) return res.status(404).json({ error: "Notification not found" });

    res.json({ notification });
  } catch (error) {
    console.error("[notifications] mark read error:", error);
    res.status(500).json({ error: "Failed to mark notification read" });
  }
};

export const markAllNotificationsReadHandler: RequestHandler = async (req, res) => {
  try {
    const user = await getUserFromReq(req);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const modified = await markAllNotificationsRead(user._id.toString());
    res.json({ success: true, modified });
  } catch (error) {
    console.error("[notifications] mark all read error:", error);
    res.status(500).json({ error: "Failed to mark all notifications read" });
  }
};

export const dismissNotificationHandler: RequestHandler = async (req, res) => {
  try {
    const user = await getUserFromReq(req);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const ok = await dismissNotification(user._id.toString(), req.params.id);
    if (!ok) return res.status(404).json({ error: "Notification not found" });

    res.json({ success: true });
  } catch (error) {
    console.error("[notifications] dismiss error:", error);
    res.status(500).json({ error: "Failed to dismiss notification" });
  }
};

export const dismissAllNotificationsHandler: RequestHandler = async (req, res) => {
  try {
    const user = await getUserFromReq(req);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const modified = await dismissAllNotifications(user._id.toString());
    res.json({ success: true, modified });
  } catch (error) {
    console.error("[notifications] dismiss all error:", error);
    res.status(500).json({ error: "Failed to clear notifications" });
  }
};
