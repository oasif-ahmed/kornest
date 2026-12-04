import { RequestHandler, Request } from "express";
import { z } from "zod";
import mongoose from "mongoose";
import { Meeting, User, MeetingSession } from "../models";
import { EmailService } from "../services/EmailService";
import { getUserFromReq } from "../lib/requestAuth";
import { getAppBaseUrlWithSlash, isProductionEnv } from "../../shared/appUrl";

function getRequestBaseUrl(req: Request): string {
  if (!isProductionEnv()) {
    return getAppBaseUrlWithSlash();
  }

  const envUrl = process.env.APP_URL || process.env.FRONTEND_URL;
  if (envUrl) {
    return envUrl.replace(/\/?$/, "/");
  }

  let protocol = req.headers["x-forwarded-proto"] || req.protocol;
  if (Array.isArray(protocol)) protocol = protocol[0];
  if (typeof protocol === "string" && protocol.includes(",")) {
    protocol = protocol.split(",")[0].trim();
  }

  let host = req.headers["x-forwarded-host"] || req.get("host");
  if (Array.isArray(host)) host = host[0];
  if (typeof host === "string" && host.includes(",")) {
    host = host.split(",")[0].trim();
  }

  return `${protocol}://${host}/`;
}

/** ICE servers for WebRTC: STUN (always) + TURN from env (required for cross-network/cross-region). */
function getIceServers(): { urls: string | string[]; username?: string; credential?: string }[] {
  const servers: RTCIceServer[] = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ];
  const turnUri = process.env.TURN_URI || process.env.TURN_URL;
  if (turnUri && process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL) {
    servers.push({
      urls: turnUri,
      username: process.env.TURN_USERNAME,
      credential: process.env.TURN_CREDENTIAL,
    });
  }
  return servers;
}

async function getAuthUser(userId: string | undefined) {
  if (userId && mongoose.Types.ObjectId.isValid(userId)) {
    return await User.findById(userId);
  }
  return null;
}

/** For meeting join/get: no fallback to owner so unauthenticated users are treated as guests. */
async function getAuthUserForMeeting(userId: string | undefined) {
  if (userId && mongoose.Types.ObjectId.isValid(userId)) {
    const u = await User.findById(userId);
    if (u) return u;
  }
  return null;
}

const meetingSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  startTime: z.string(),
  endTime: z.string(),
  organizer: z.string().optional(),
  participants: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        avatar: z.string(),
        status: z.enum(["pending", "accepted", "rejected"]).default("accepted"),
      })
    )
    .default([]),
  isPublic: z
    .union([z.boolean(), z.literal("true"), z.literal("false")])
    .optional()
    .transform((v) => v === true || v === "true")
    .default(false),
  accessType: z.enum(["internal", "public", "invite-only"]).optional(),
  type: z.enum(["meeting", "room"]).default("meeting"),
  sendMail: z.boolean().optional(),
  guestEmails: z.array(z.string()).optional(),
  isRecurring: z.boolean().optional().default(false),
  recurrence: z
    .object({
      frequency: z.enum(["daily", "weekdays", "weekly"]),
      until: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
});

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function isEmailAddress(value: string) {
  return value.includes("@");
}

function guestParticipantFromEmail(email: string) {
  const normalized = normalizeEmail(email);
  const localPart = normalized.split("@")[0] || normalized;
  return {
    id: normalized,
    name: localPart,
    avatar: (localPart[0] || "G").toUpperCase(),
    status: "pending" as const,
  };
}

/** Merge guest emails into participants — no User record required for guest addresses. */
async function mergeGuestEmailsIntoParticipants(
  participants: Array<{ id: string; name: string; avatar: string; status?: string }>,
  guestEmails?: string[]
) {
  const final = [...participants];
  const knownEmails = new Set<string>();

  for (const p of final) {
    if (isEmailAddress(p.id)) {
      knownEmails.add(normalizeEmail(p.id));
      continue;
    }
    if (mongoose.Types.ObjectId.isValid(p.id)) {
      const user = await User.findById(p.id).select("email").lean();
      if (user?.email) knownEmails.add(normalizeEmail(user.email));
    }
  }

  for (const raw of guestEmails ?? []) {
    const email = normalizeEmail(raw);
    if (!isEmailAddress(email) || knownEmails.has(email)) continue;
    knownEmails.add(email);
    final.push(guestParticipantFromEmail(email));
  }

  return final;
}

function normalizeParticipantStatus(
  participant: { id: string; name: string; avatar: string; status?: string },
  organizerId?: string
) {
  if (participant.status) return participant;
  const isOrganizer = organizerId && participant.id === organizerId;
  return { ...participant, status: isOrganizer ? "accepted" : "pending" };
}

function normalizeMeetingParticipants(meeting: any) {
  const organizerId =
    meeting.organizer?._id?.toString?.() ??
    meeting.organizer?.toString?.() ??
    undefined;
  return {
    ...meeting,
    participants: (meeting.participants || []).map((p: any) =>
      normalizeParticipantStatus(p, organizerId)
    ),
  };
}

export const getMeetings: RequestHandler = async (req, res) => {
  try {
    const userId = req.headers["x-user-id"] as string;
    const user = await getAuthUser(userId);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const { type } = req.query;
    const filter: any = { organizationId: user.organizationId };
    
    if (type === "meeting") {
      // Show meetings explicitly marked as 'meeting' OR those with no type (legacy data)
      filter.$or = [{ type: "meeting" }, { type: { $exists: false } }];
    } else if (type === "room") {
      filter.type = "room";
    }

    const meetings = await Meeting.find(filter)
      .populate("organizer", "firstName lastName")
      .sort({ startTime: 1 })
      .lean();
    res.json({
      meetings: meetings.map((m: any) => {
        const normalized = normalizeMeetingParticipants(m);
        return {
          ...normalized,
          id: m._id.toString(),
          isPublic: m.isPublic === true,
        };
      }),
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch meetings" });
  }
};

export const getMeetingById: RequestHandler = async (req, res) => {
  try {
    const userId = req.headers["x-user-id"] as string;
    const user = await getAuthUserForMeeting(userId);
    const { id } = req.params;

    // Check if id is a valid MongoDB ObjectId
    const isObjectId = mongoose.Types.ObjectId.isValid(id as string);
    const query: any = isObjectId ? { _id: id } : { title: id };

    let meeting;
    if (user) {
      meeting = await Meeting.findOne({
        ...query,
        $or: [{ organizationId: user.organizationId }, { isPublic: true }],
      })
        .populate("organizer", "firstName lastName")
        .lean();
    } else {
      meeting = await Meeting.findOne({
        ...query,
        isPublic: true,
      })
        .populate("organizer", "firstName lastName")
        .lean();
    }

    if (!meeting) return res.status(404).json({ error: "Meeting not found" });

    const normalized = normalizeMeetingParticipants(meeting);

    res.json({
      ...normalized,
      id: (meeting as any)._id.toString(),
      isGuest: !user,
      isPublic: (meeting as any).isPublic === true,
      iceServers: getIceServers(),
    });
  } catch (error) {
    console.error("Fetch meeting error:", error);
    res.status(500).json({ error: "Failed to fetch meeting" });
  }
};

const sendInvitations = async (meeting: any, organizerName: string, baseUrl?: string) => {
  console.log(`\n📧 [Email Dispatch] Initiating sendInvitations for meeting "${meeting.title}" (ID: ${meeting._id || meeting.id})`);
  console.log(`👥 [Email Dispatch] All participants in meeting:`, (meeting.participants || []).map((p: any) => `${p.name} (${p.id}) - Status: ${p.status}`));
  
  const pendingParticipants = (meeting.participants || []).filter(
    (p: any) => !p.status || p.status === "pending"
  );
  
  console.log(`⏳ [Email Dispatch] Pending participants to be emailed:`, pendingParticipants.map((p: any) => `${p.name} (${p.id})`));
  
  const promises = pendingParticipants.map(async (p: any) => {
    // Guest invitees store the email directly as id — no database lookup needed
    const email = isEmailAddress(p.id)
      ? normalizeEmail(p.id)
      : await (async () => {
          const user = await User.findById(p.id).select("email").lean();
          if (user?.email) return normalizeEmail(user.email);
          console.error(`❌ [Email Dispatch] Could not find email for user ID ${p.id}`);
          return null;
        })();

    if (!email) return;

    console.log(`🚀 [Email Dispatch] Sending invitation email to: ${email}`);
    return EmailService.sendMeetingInvitation(email, {
      id: meeting._id ? meeting._id.toString() : meeting.id,
      title: meeting.title,
      description: meeting.description,
      startTime: meeting.startTime,
      endTime: meeting.endTime,
      organizerName,
    }, baseUrl).then(() => {
      console.log(`✅ [Email Dispatch] Success: Invitation email successfully sent to ${email}`);
    }).catch(err => {
      console.error(`❌ [Email Dispatch] Failed to send invitation to ${email}:`, err);
    });
  });
  
  await Promise.all(promises);
  console.log(`📧 [Email Dispatch] Completed dispatch process for meeting "${meeting.title}"\n`);
};

export const createMeeting: RequestHandler = async (req, res) => {
  try {
    const { requireOrgContext, assertWriteAccess, assertModule, gateError } = await import(
      "../lib/featureGate"
    );
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;
    if (!assertModule(ctx, res, "rooms")) return;

    const data = meetingSchema.parse(req.body);

    if (data.type === "room") {
      const { assertRoomCreateAllowed } = await import("../lib/videoUsage");
      const roomCheck = await assertRoomCreateAllowed(ctx.org);
      if (!roomCheck.allowed) {
        return gateError(
          res,
          (roomCheck.reason ?? "room_limit") as import("../lib/featureGate").GateErrorCode,
          roomCheck.message ?? "Room limit reached.",
          { module: "rooms" }
        );
      }
    }

    const user = ctx.user;
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const accessType = data.accessType || (data.isPublic === true ? "public" : "internal");
    const isPublic = accessType === "public";

    let finalParticipants = await mergeGuestEmailsIntoParticipants(
      [...(data.participants ?? [])] as Array<{ id: string; name: string; avatar: string; status?: string }>,
      data.guestEmails
    );

    // Force organizer status to 'accepted' only if it matches their internal user _id.
    // If they explicitly invited their own email address as a guest, we keep it as 'pending'
    // so they can receive the invitation mail and fully test the accept/decline RSVP flow!
    console.log(`🛠️ [Create Meeting] Processing participant statuses. Logged-in user _id: ${user._id}, email: ${user.email}`);
    finalParticipants.forEach((p: any) => {
      if (p.id === user._id.toString()) {
        p.status = "accepted";
        console.log(`➡️ Participant ${p.name} (${p.id}) matches organizer user _id. Forced to 'accepted'.`);
      } else {
        console.log(`➡️ Participant ${p.name} (${p.id}) status is: ${p.status}`);
      }
    });

    const participantsWithStatus = finalParticipants.map((p: any) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      status: p.status ?? (p.id === user._id.toString() ? "accepted" : "pending"),
    }));

    const isRecurring = data.isRecurring === true;
    const recurrence =
      isRecurring && data.recurrence?.frequency
        ? {
            frequency: data.recurrence.frequency,
            until: data.recurrence.until ?? null,
          }
        : null;

    const meeting = await Meeting.create({
      title: data.title,
      description: data.description,
      startTime: data.startTime,
      endTime: data.endTime,
      organizer: user._id,
      participants: participantsWithStatus,
      status: "scheduled",
      type: data.type,
      organizationId: user.organizationId,
      isPublic,
      accessType,
      isRecurring,
      recurrence,
    });
    
    const populatedMeeting = await Meeting.findById(meeting._id)
      .populate("organizer", "firstName lastName")
      .lean();
    
    if (data.sendMail === true) {
      const organizerName = `${user.firstName} ${user.lastName}`;
      const baseUrl = getRequestBaseUrl(req);
      // Use in-memory participants so RSVP status is correct even if a stale schema omitted the field on read
      await sendInvitations(
        { ...populatedMeeting, participants: participantsWithStatus },
        organizerName,
        baseUrl
      );
    }

    res.status(201).json({ 
      ...populatedMeeting,
      participants: participantsWithStatus,
      id: (populatedMeeting as any)._id.toString(), 
      type: (populatedMeeting as any).type || data.type || "meeting",
      isPublic,
      accessType,
      isRecurring,
      recurrence,
    });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("Create meeting error:", error);
    res.status(500).json({ error: "Failed to create meeting" });
  }
};

export const updateMeeting: RequestHandler = async (req, res) => {
  try {
    const userId = req.headers["x-user-id"] as string;
    const user = await getAuthUser(userId);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const data = meetingSchema.partial().parse(req.body);
    delete data.organizer;

    let updateSet: any = { ...data };
    delete updateSet.guestEmails;
    delete updateSet.sendMail;

    if (data.guestEmails) {
      const existingMeeting = await Meeting.findOne({ _id: req.params.id, organizationId: user.organizationId });
      if (existingMeeting) {
        const baseParticipants = (data.participants ?? existingMeeting.participants ?? []) as Array<{
          id: string;
          name: string;
          avatar: string;
          status?: string;
        }>;
        updateSet.participants = await mergeGuestEmailsIntoParticipants(
          [...baseParticipants],
          data.guestEmails
        );
      }
    }

    // Force organizer status to 'accepted' only if it matches their internal user _id.
    // If they explicitly invited their own email address as a guest, we keep it as 'pending'
    // so they can receive the invitation mail and fully test the accept/decline RSVP flow!
    if (data.participants) {
      console.log(`🛠️ [Update Meeting] Processing participant statuses. Logged-in user _id: ${user._id}, email: ${user.email}`);
      updateSet.participants.forEach((p: any) => {
        if (p.id === user._id.toString()) {
          p.status = "accepted";
          console.log(`➡️ Participant ${p.name} (${p.id}) matches organizer user _id. Forced to 'accepted'.`);
        } else {
          console.log(`➡️ Participant ${p.name} (${p.id}) status is: ${p.status}`);
        }
      });
    }

    if (data.participants || data.guestEmails) {
      const participants = updateSet.participants ?? [];
      updateSet.participants = participants.map((p: any) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        status: p.status ?? (p.id === user._id.toString() ? "accepted" : "pending"),
      }));
    }

    if (data.accessType) {
      updateSet.isPublic = data.accessType === "public";
    } else if (data.isPublic !== undefined) {
      updateSet.accessType = data.isPublic === true ? "public" : "internal";
    }

    if (data.isRecurring !== undefined) {
      updateSet.isRecurring = data.isRecurring === true;
      if (!updateSet.isRecurring) {
        updateSet.recurrence = null;
      } else if (data.recurrence?.frequency) {
        updateSet.recurrence = {
          frequency: data.recurrence.frequency,
          until: data.recurrence.until ?? null,
        };
      }
    } else if (data.recurrence !== undefined) {
      updateSet.recurrence = data.recurrence;
      if (data.recurrence?.frequency) {
        updateSet.isRecurring = true;
      }
    }

    const meeting = await Meeting.findOneAndUpdate(
      { _id: req.params.id, organizationId: user.organizationId },
      { $set: updateSet },
      { new: true }
    )
      .populate("organizer", "firstName lastName")
      .lean();

    if (!meeting) return res.status(404).json({ error: "Meeting not found" });

    const normalized = normalizeMeetingParticipants(meeting);

    if (data.sendMail === true) {
      const organizerName = `${user.firstName} ${user.lastName}`;
      const baseUrl = getRequestBaseUrl(req);
      await sendInvitations(normalized, organizerName, baseUrl);
    }

    res.json({
      ...normalized,
      id: (meeting as any)._id.toString(),
      isPublic: (meeting as any).isPublic === true,
      accessType: (meeting as any).accessType,
      isRecurring: (meeting as any).isRecurring === true,
      recurrence: (meeting as any).recurrence ?? null,
    });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("Update meeting error:", error);
    res.status(500).json({ error: "Failed to update meeting" });
  }
};

export const deleteMeeting: RequestHandler = async (req, res) => {
  try {
    const userId = req.headers["x-user-id"] as string;
    const user = await getAuthUser(userId);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const meeting = await Meeting.findOneAndDelete({
      _id: req.params.id,
      organizationId: user.organizationId,
    });
    if (!meeting) return res.status(404).json({ error: "Meeting not found" });
    res.json({ message: "Meeting deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete meeting" });
  }
};

export const joinMeeting: RequestHandler = async (req, res) => {
  try {
    const userId = req.headers["x-user-id"] as string;
    const user = await getAuthUserForMeeting(userId);

    let meeting;
    if (user) {
      meeting = await Meeting.findOne({
        _id: req.params.id,
        $or: [
          { organizationId: user.organizationId },
          { isPublic: true }
        ]
      })
        .populate("organizer", "firstName lastName")
        .lean();
    } else {
      meeting = await Meeting.findOne({
        _id: req.params.id,
        isPublic: true
      })
        .populate("organizer", "firstName lastName")
        .lean();
    }
    
    if (!meeting) return res.status(404).json({ error: "Meeting not found or access denied" });

    // Enforce "invite-only" access restrictions
    if (meeting.accessType === "invite-only") {
      if (!user) {
        return res.status(403).json({
          error: "invite-only-not-accepted",
          message: "Guests are not allowed in invite-only meetings."
        });
      }
      
      const isOrganizer = meeting.organizer && (
        (typeof meeting.organizer === "object" && (meeting.organizer as any)._id?.toString() === user._id.toString()) ||
        meeting.organizer.toString() === user._id.toString()
      );

      if (!isOrganizer) {
        const participant = meeting.participants?.find((p: any) => {
          if (p.id === user._id.toString()) return true;
          if (user.email && p.id.toLowerCase().trim() === user.email.toLowerCase().trim()) return true;
          return false;
        });

        if (!participant || participant.status !== "accepted") {
          return res.status(403).json({
            error: "invite-only-not-accepted",
            message: "You have not accepted the invite to this meeting yet. It is for invite-only meetings."
          });
        }
      }
    }
    
    const token = `token-${Date.now()}`;
    res.json({
      meeting: { ...meeting, id: (meeting as any)._id.toString() },
      token,
      rtcConfig: { iceServers: getIceServers() },
      isGuest: !user
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to join meeting" });
  }
};

export const handleRespondToMeeting: RequestHandler = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, email } = req.query;

    if (!status || !email || (status !== "accepted" && status !== "rejected")) {
      return res.status(400).send("Invalid response parameters.");
    }

    const meeting = await Meeting.findById(id).populate("organizer", "firstName lastName");
    if (!meeting) {
      return res.status(404).send("Meeting not found.");
    }

    const user = await User.findOne({ email: normalizeEmail(email as string) });
    const normalizedRespondEmail = normalizeEmail(email as string);
    const participant = meeting.participants.find((p: any) => {
      if (isEmailAddress(p.id) && normalizeEmail(p.id) === normalizedRespondEmail) return true;
      if (user && p.id === user._id.toString()) return true;
      return false;
    });

    if (!participant) {
      return res.status(404).send("You are not listed as an invited participant for this meeting.");
    }

    participant.status = status;
    await meeting.save();

    const baseUrl = getRequestBaseUrl(req);
    const joinLink = `${baseUrl}meetings/${id}`;

    // If client requests JSON (React frontend dynamic RSVP action), return a JSON response
    if (req.accepts("html") !== "html" || req.headers["accept"]?.includes("application/json")) {
      return res.json({
        success: true,
        message: `Response recorded as ${status} successfully.`,
        meeting: {
          id: meeting._id.toString(),
          title: meeting.title,
          status: meeting.status,
        }
      });
    }

    const start = new Date(meeting.startTime).toLocaleString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    const organizer = meeting.organizer as any;
    const organizerName = organizer ? `${organizer.firstName} ${organizer.lastName}` : "the Organizer";

    const htmlResponse = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Response Recorded - Kornest</title>
        <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;800&display=swap" rel="stylesheet">
        <style>
          body {
            font-family: 'Outfit', sans-serif;
            background: linear-gradient(135deg, #f0fdfa 0%, #e0f2fe 50%, #eff6ff 100%);
            margin: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            color: #1e293b;
          }
          .card {
            background: rgba(255, 255, 255, 0.7);
            backdrop-filter: blur(20px);
            -webkit-backdrop-filter: blur(20px);
            border: 1px solid rgba(255, 255, 255, 0.4);
            border-radius: 40px;
            padding: 48px;
            max-width: 500px;
            width: 90%;
            text-align: center;
            box-shadow: 0 20px 40px rgba(0, 172, 236, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.6);
          }
          .icon-container {
            width: 80px;
            height: 80px;
            margin: 0 auto 24px auto;
            border-radius: 28px;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 10px 20px rgba(0, 0, 0, 0.03);
          }
          .icon-success {
            background: linear-gradient(135deg, #e0f2fe 0%, #bae6fd 100%);
            color: #0284c7;
          }
          .icon-decline {
            background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%);
            color: #dc2626;
          }
          h1 {
            font-size: 28px;
            font-weight: 800;
            margin: 0 0 12px 0;
            color: #0f172a;
            letter-spacing: -0.5px;
          }
          p.subtitle {
            font-size: 15px;
            color: #64748b;
            margin: 0 0 32px 0;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 1px;
          }
          .details-box {
            background: #ffffff;
            border: 1px solid #f1f5f9;
            border-radius: 24px;
            padding: 24px;
            margin-bottom: 32px;
            text-align: left;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.01);
          }
          .details-box h3 {
            font-size: 18px;
            font-weight: 800;
            color: #0f172a;
            margin: 0 0 8px 0;
          }
          .details-box p {
            font-size: 14px;
            color: #475569;
            margin: 0;
            line-height: 1.5;
          }
          .details-box .time {
            font-size: 13px;
            font-weight: 800;
            color: #00ACEC;
            margin-top: 12px;
            text-transform: uppercase;
          }
          .btn {
            display: inline-block;
            width: 100%;
            box-sizing: border-box;
            padding: 16px 32px;
            background: #0f172a;
            color: #ffffff;
            font-size: 15px;
            font-weight: 800;
            text-decoration: none;
            border-radius: 16px;
            transition: all 0.2s;
            box-shadow: 0 10px 20px rgba(15, 23, 42, 0.1);
          }
          .btn:hover {
            background: #1e293b;
            transform: translateY(-2px);
          }
          .footer {
            font-size: 12px;
            color: #94a3b8;
            margin-top: 32px;
          }
        </style>
        <script>
          function copyMeetLink() {
            var copyText = document.getElementById("meetLink");
            copyText.select();
            copyText.setSelectionRange(0, 99999); /* For mobile devices */
            navigator.clipboard.writeText(copyText.value);
            
            // Show feedback
            var btn = event.target;
            var originalText = btn.innerText;
            btn.innerText = "Copied!";
            btn.style.background = "#dcfce7";
            btn.style.color = "#15803d";
            setTimeout(function() {
              btn.innerText = originalText;
              btn.style.background = "#e0f2fe";
              btn.style.color = "#0284c7";
            }, 2000);
          }
        </script>
      </head>
      <body>
        <div class="card">
          <div class="icon-container ${status === 'accepted' ? 'icon-success' : 'icon-decline'}">
            ${status === 'accepted' 
              ? `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`
              : `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`
            }
          </div>
          <h1>Invitation ${status === 'accepted' ? 'Accepted' : 'Declined'}</h1>
          <p class="subtitle">Response successfully recorded</p>
          
          <div class="details-box">
            <h3>${meeting.title}</h3>
            ${meeting.description ? `<p>${meeting.description}</p>` : ''}
            <div class="time">${start}</div>
          </div>
          
          ${status === 'accepted' 
            ? `
            <div style="margin-top: 24px; margin-bottom: 24px; text-align: left; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 20px; padding: 20px;">
              <p style="margin: 0 0 10px 0; font-size: 11px; font-weight: 800; color: #94a3b8; text-transform: uppercase; letter-spacing: 1px;">Meeting Join Link</p>
              <div style="display: flex; gap: 8px; align-items: center; background: #ffffff; border: 1px solid #f1f5f9; border-radius: 12px; padding: 12px; margin-bottom: 16px;">
                <input type="text" id="meetLink" value="${joinLink}" readonly style="flex: 1; border: none; font-size: 13px; font-weight: 600; color: #475569; outline: none; background: transparent;" />
                <button onclick="copyMeetLink()" style="background: #e0f2fe; border: none; border-radius: 8px; color: #0284c7; padding: 8px 12px; font-size: 12px; font-weight: 800; cursor: pointer; transition: all 0.2s; outline: none;">Copy</button>
              </div>
              <a href="${joinLink}" style="display: block; text-align: center; padding: 16px; background: linear-gradient(135deg, #00ACEC 0%, #2563eb 100%); color: #ffffff; font-size: 14px; font-weight: 800; text-decoration: none; border-radius: 14px; box-shadow: 0 8px 16px rgba(0, 172, 236, 0.15); transition: all 0.2s;">Join Meeting Room Now</a>
            </div>
            
            <a href="/meetings" class="btn" style="background: transparent; border: 1px solid #e2e8f0; color: #64748b; box-shadow: none; margin-top: 12px;">Go to Meetings Hub</a>
            ` 
            : `<div style="font-size: 14px; color: #64748b; font-weight: 600;">You can change your response by clicking the other link in the email.</div>`
          }
          
          <div class="footer">
            &copy; 2026 Kornest. All rights reserved.
          </div>
        </div>
      </body>
      </html>
    `;

    res.send(htmlResponse);
  } catch (error) {
    console.error("Respond invitation error:", error);
    res.status(500).send("Failed to record your response. Please try again.");
  }
};

export const getMeetingHistory: RequestHandler = async (req, res) => {
  try {
    const user = await getUserFromReq(req);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const engineParam = (req.query.engine as string | undefined)?.toLowerCase();
    const typeParam = (req.query.type as string | undefined)?.toLowerCase();

    const filter: Record<string, unknown> = {
      organizationId: user.organizationId,
    };

    if (engineParam === "sfu" || engineParam === "agora") {
      filter.videoEngine = engineParam;
    }

    let sessions = await MeetingSession.find(filter)
      .sort({ endedAt: -1 })
      .limit(200)
      .lean();

    if (typeParam === "meeting" || typeParam === "room") {
      const meetingIds = sessions
        .map((s: any) => s.meetingId)
        .filter((id: unknown) => id != null);

      if (meetingIds.length > 0) {
        const allowedMeetings = await Meeting.find({
          _id: { $in: meetingIds },
          organizationId: user.organizationId,
          type: typeParam,
        })
          .select("_id")
          .lean();

        const allowedIds = new Set(allowedMeetings.map((m: any) => m._id.toString()));
        sessions = sessions.filter(
          (s: any) => s.meetingId && allowedIds.has(s.meetingId.toString())
        );
      } else {
        sessions = [];
      }
    }

    res.json({
      sessions: sessions.map((s: any) => ({
        id: s._id.toString(),
        meetingId: s.meetingId?.toString(),
        roomId: s.roomId,
        meetingTitle: s.meetingTitle,
        startedAt: s.startedAt,
        endedAt: s.endedAt,
        durationSeconds: s.durationSeconds,
        participantCount: s.participantCount ?? 0,
        videoEngine: s.videoEngine,
      })),
    });
  } catch (error) {
    console.error("Failed to fetch meeting history:", error);
    res.status(500).json({ error: "Failed to fetch meeting history" });
  }
};

export const handleSendMeetingInvites: RequestHandler = async (req, res) => {
  try {
    const userId = req.headers["x-user-id"] as string;
    const user = await getAuthUser(userId);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const { id } = req.params;
    const meeting = await Meeting.findOne({ _id: id, organizationId: user.organizationId });
    if (!meeting) return res.status(404).json({ error: "Meeting not found" });

    const organizerName = `${user.firstName} ${user.lastName}`;
    const normalized = normalizeMeetingParticipants(meeting.toObject());
    const baseUrl = getRequestBaseUrl(req);
    await sendInvitations(normalized, organizerName, baseUrl);

    res.json({ message: "Invitation emails sent successfully to all pending participants" });
  } catch (error) {
    console.error("Manual invite sending error:", error);
    res.status(500).json({ error: "Failed to send invitation emails" });
  }
};
