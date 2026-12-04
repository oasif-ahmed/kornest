import sendEmail from "../../shared/sendMail";
import { emailConfig } from "../../shared/email.config";
import { BRAND_NAME, BRAND_MEET_NAME, BRAND_EMAIL, brandCopyright } from "../../shared/brand";

export class EmailService {
  /**
   * 1. sendBookingConfirmation(to, bookingData)
   * (Step 3 Point 3)
   */
  static async sendBookingConfirmation(to: string, bookingData: any) {
    const subject = `Booking Confirmation - ${bookingData.bookingNumber || bookingData.id || "Confirmed"}`;
    const html = `
      <div style="font-family: sans-serif; padding: 20px;">
        <h2>Booking Confirmed!</h2>
        <p>Your booking with ${emailConfig.smtp.fromName} has been confirmed.</p>
        <pre>${JSON.stringify(bookingData, null, 2)}</pre>
      </div>
    `;
    return sendEmail(to, subject, html);
  }

  /**
   * 2. sendOTPEmail(to, otpData)
   * (Step 3 Point 3)
   */
  static async sendOTPEmail(to: string, otpData: any) {
    const code = otpData.code || otpData.otp || otpData;
    const subject = `${code} is your verification code`;
    const html = `
      <div style="font-family: sans-serif; padding: 20px; text-align: center;">
        <h2>Your Verification Code</h2>
        <div style="font-size: 32px; font-weight: bold; letter-spacing: 4px; padding: 20px; background: #f1f5f9;">
          ${code}
        </div>
        <p>This code will expire shortly.</p>
      </div>
    `;
    return sendEmail(to, subject, html);
  }

  /**
   * 3. sendPaymentReceipt(to, paymentData)
   * (Step 3 Point 3)
   */
  static async sendPaymentReceipt(
    to: string,
    paymentData: {
      amount: string;
      currency?: string;
      organizationName?: string;
      plan?: string;
      invoiceId?: string;
      invoiceUrl?: string;
      periodEnd?: Date | string;
    }
  ) {
    const currency = paymentData.currency ?? "USD";
    const subject = `${BRAND_NAME} payment receipt — ${currency} ${paymentData.amount}`;
    const invoiceLink = paymentData.invoiceUrl
      ? `<a href="${paymentData.invoiceUrl}" style="color:#2563eb;">View invoice</a>`
      : "";

    const html = `
      <div style="font-family: 'Domine', Georgia, 'Times New Roman', Times, serif; max-width: 600px; margin: 0 auto; padding: 32px; color: #1e293b;">
        <h1 style="color: #0891b2; font-size: 22px; margin-bottom: 8px;">Payment received</h1>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          Thank you for your payment${paymentData.organizationName ? ` for <strong>${paymentData.organizationName}</strong>` : ""}.
        </p>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin: 24px 0;">
          <p style="margin: 0 0 8px 0;"><strong>Amount:</strong> ${currency} ${paymentData.amount}</p>
          ${paymentData.plan ? `<p style="margin: 0 0 8px 0;"><strong>Plan:</strong> ${paymentData.plan}</p>` : ""}
          ${paymentData.invoiceId ? `<p style="margin: 0 0 8px 0;"><strong>Invoice:</strong> ${paymentData.invoiceId}</p>` : ""}
          ${paymentData.periodEnd ? `<p style="margin: 0;"><strong>Current period ends:</strong> ${new Date(paymentData.periodEnd).toLocaleDateString()}</p>` : ""}
        </div>
        ${invoiceLink ? `<p style="font-size: 14px;">${invoiceLink}</p>` : ""}
        <p style="font-size: 12px; color: #94a3b8; margin-top: 32px;">
          Manage your subscription in Settings → Billing.
        </p>
      </div>
    `;
    return sendEmail(to, subject, html);
  }

  /**
   * 4. sendReviewRequest(to, reviewData)
   * (Step 3 Point 3)
   */
  static async sendReviewRequest(to: string, reviewData: any) {
    const subject = `How was your experience?`;
    const html = `
      <div style="font-family: sans-serif; padding: 20px;">
        <h2>We'd love your feedback</h2>
        <p>Please take a moment to review your recent experience.</p>
        <a href="${reviewData.reviewUrl || "#"}" style="padding: 10px 20px; background: #2563eb; color: #fff; text-decoration: none; border-radius: 5px;">
          Submit Review
        </a>
      </div>
    `;
    return sendEmail(to, subject, html);
  }

  /**
   * 5. sendPasswordReset(to, resetData)
   * (Step 3 Point 3)
   */
  static async sendPasswordReset(to: string, resetData: any) {
    const resetLink = typeof resetData === "string" 
      ? `${emailConfig.frontendUrl}reset-password?token=${resetData}`
      : resetData.resetUrl || `${emailConfig.frontendUrl}reset-password?token=${resetData.token}`;
    
    const subject = "Reset your password";
    const html = `
      <div style="font-family: sans-serif; padding: 20px;">
        <h2>Password Reset Request</h2>
        <p>Click the button below to reset your password.</p>
        <p>This link expires in 1 hour.</p>
        <a href="${resetLink}" style="padding: 10px 20px; background: #2563eb; color: #fff; text-decoration: none; border-radius: 5px;">
          Reset Password
        </a>
      </div>
    `;
    return sendEmail(to, subject, html);
  }

  /**
   * Send a daily task summary email
   */
  static async sendTaskSummary(to: string, userName: string, tasks: any[]) {
    const subject = `Your Task Summary - ${new Date().toLocaleDateString()}`;
    
    const taskRows = tasks.map(task => `
      <div style="border-bottom: 1px solid #eee; padding: 15px 0;">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <strong style="font-size: 16px; color: #1e293b;">${task.title}</strong>
          <span style="padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: bold; text-transform: uppercase; 
            background: ${task.priority === 'high' ? '#fee2e2' : task.priority === 'medium' ? '#fef3c7' : '#f1f5f9'};
            color: ${task.priority === 'high' ? '#991b1b' : task.priority === 'medium' ? '#92400e' : '#475569'};">
            ${task.priority || 'medium'}
          </span>
        </div>
        <p style="color: #64748b; font-size: 14px; margin: 8px 0;">${task.description || 'No description'}</p>
        <div style="font-size: 12px; color: #94a3b8;">
          Status: <span style="color: #3b82f6;">${task.status === 'in-progress' ? 'In Progress' : 'To Do'}</span>
        </div>
      </div>
    `).join("");

    const html = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b;">
        <h1 style="color: #2563eb; border-bottom: 2px solid #2563eb; padding-bottom: 10px;">Hello, ${userName}!</h1>
        <p>Here is your summary of active tasks for today:</p>
        
        <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0;">
          ${tasks.length > 0 ? taskRows : '<p style="text-align: center; color: #64748b;">You have no active tasks currently. Great job!</p>'}
        </div>
        
        <p style="font-size: 14px; color: #64748b; text-align: center; margin-top: 30px;">
          Keep productive! <br>
          <a href="${emailConfig.frontendUrl}" style="color: #2563eb;">View your task board</a>
        </p>
      </div>
    `;

    return sendEmail(to, subject, html);
  }

  /**
   * Send a team invitation email (Legacy)
   */
  static async sendInvitationEmail(to: string, orgName: string, token: string) {
    const inviteLink = `${emailConfig.frontendUrl}accept-invite?token=${token}`;
    const subject = `You've been invited to join ${orgName}`;
    
    const html = `
      <div style="font-family: sans-serif; padding: 20px;">
        <h2>Team Invitation</h2>
        <p>You have been invited to join the <strong>${orgName}</strong> team.</p>
        <a href="${inviteLink}" style="padding: 10px 20px; background: #2563eb; color: #fff; text-decoration: none; border-radius: 5px;">
          Accept Invitation
        </a>
      </div>
    `;

    return sendEmail(to, subject, html);
  }

  /**
   * Send a 6-digit email verification code for signup.
   */
  static async sendEmailVerificationCode(to: string, name: string, code: string) {
    const subject = `${code} is your ${BRAND_NAME} verification code`;
    const html = `
      <div style="font-family: 'Domine', Georgia, 'Times New Roman', Times, serif; max-width: 600px; margin: 0 auto; padding: 40px; border: 1px solid #f0f0f0; border-radius: 12px; background-color: #ffffff;">
        <div style="margin-bottom: 32px; text-align: center;">
          <h1 style="color: #1e293b; font-size: 24px; font-weight: 700; margin: 0;">${BRAND_NAME}</h1>
        </div>
        <h2 style="color: #020617; font-size: 20px; font-weight: 600; margin-bottom: 16px;">Welcome, ${name}!</h2>
        <p style="color: #475569; font-size: 16px; line-height: 24px; margin-bottom: 24px;">
          Enter this code in the app to verify your email and finish creating your account.
        </p>
        <div style="text-align: center; margin: 32px 0;">
          <div style="display: inline-block; font-size: 32px; font-weight: bold; letter-spacing: 8px; padding: 20px 32px; background: #f1f5f9; border-radius: 12px; color: #0f172a;">
            ${code}
          </div>
        </div>
        <p style="color: #64748b; font-size: 14px; line-height: 22px; text-align: center;">
          This code expires in 10 minutes. If you did not sign up, you can ignore this email.
        </p>
        <div style="border-top: 1px solid #f1f5f9; padding-top: 24px; text-align: center; margin-top: 32px;">
          <p style="color: #94a3b8; font-size: 12px; margin: 0;">${brandCopyright()}</p>
        </div>
      </div>
    `;
    return sendEmail(to, subject, html);
  }

  /** @deprecated Link-based verification — use sendEmailVerificationCode */
  static async sendVerificationEmail(to: string, name: string, token: string) {
    return this.sendEmailVerificationCode(to, name, token);
  }

  /**
   * Send a password reset email (Legacy/Wrapper for sendPasswordReset)
   */
  static async sendPasswordResetEmail(to: string, token: string) {
    return this.sendPasswordReset(to, token);
  }

  /**
   * Send a 2FA code via email (Legacy/Wrapper for sendOTPEmail)
   */
  static async send2FACode(to: string, code: string) {
    return this.sendOTPEmail(to, code);
  }

  /**
   * Send a meeting/room invitation email with Accept/Decline + calendar links
   */
  static async sendMeetingInvitation(
    to: string, 
    meetingData: { id: string; title: string; description?: string; startTime: string; endTime: string; organizerName: string },
    baseUrl?: string
  ) {
    const startDate = new Date(meetingData.startTime);
    const endDate = new Date(meetingData.endTime);

    const start = startDate.toLocaleString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    
    const end = endDate.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
    
    const base = (baseUrl || emailConfig.frontendUrl).replace(/\/?$/, "/");
    const acceptLink = `${base}api/meetings/${meetingData.id}/respond?status=accepted&email=${encodeURIComponent(to)}`;
    const rejectLink = `${base}api/meetings/${meetingData.id}/respond?status=rejected&email=${encodeURIComponent(to)}`;
    const meetingLink = `${base}meetings/${meetingData.id}`;

    const calendarDetails = [
      meetingData.description?.trim(),
      `Join: ${meetingLink}`,
      `Organizer: ${meetingData.organizerName}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    const googleCalUrl = buildGoogleCalendarUrl({
      title: meetingData.title,
      start: startDate,
      end: endDate,
      details: calendarDetails,
      location: meetingLink,
    });
    const outlookCalUrl = buildOutlookCalendarUrl({
      title: meetingData.title,
      start: startDate,
      end: endDate,
      details: calendarDetails,
      location: meetingLink,
    });
    const icsContent = buildMeetingIcs({
      id: meetingData.id,
      title: meetingData.title,
      description: calendarDetails,
      start: startDate,
      end: endDate,
      organizerName: meetingData.organizerName,
      location: meetingLink,
      attendeeEmail: to,
    });
    
    const subject = `Invitation: ${meetingData.title} @ ${start}`;
    
    const html = `
      <div style="font-family: 'Domine', Georgia, 'Times New Roman', Times, serif; max-width: 600px; margin: 0 auto; padding: 40px; border: 1px solid #f0f0f0; border-radius: 16px; background-color: #ffffff; color: #1e293b; box-shadow: 0 4px 12px rgba(0,0,0,0.02);">
        <div style="margin-bottom: 24px; text-align: center;">
          <span style="font-size: 11px; font-weight: 800; color: #00ACEC; text-transform: uppercase; letter-spacing: 2px;">${BRAND_MEET_NAME}</span>
          <h2 style="color: #0f172a; font-size: 24px; font-weight: 800; margin-top: 8px; margin-bottom: 0;">Meeting Invitation</h2>
        </div>
        
        <div style="background-color: #f8fafc; border-radius: 12px; padding: 24px; margin-bottom: 32px; border: 1px solid #e2e8f0;">
          <h3 style="color: #0f172a; font-size: 18px; font-weight: 700; margin: 0 0 12px 0;">${meetingData.title}</h3>
          ${meetingData.description ? `<p style="color: #475569; font-size: 14px; margin: 0 0 16px 0; line-height: 1.5;">${meetingData.description}</p>` : ''}
          
          <table style="width: 100%; border-collapse: collapse; font-size: 14px; color: #475569;">
            <tr>
              <td style="padding: 6px 0; font-weight: bold; width: 100px;">When:</td>
              <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${start} - ${end}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; font-weight: bold;">Organizer:</td>
              <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${meetingData.organizerName}</td>
            </tr>
          </table>
        </div>
        
        <p style="font-size: 15px; text-align: center; margin-bottom: 24px; color: #475569;">Please click below to let us know if you can attend:</p>
        
        <div style="text-align: center; margin-bottom: 28px;">
          <a href="${acceptLink}" style="display: inline-block; padding: 12px 32px; background-color: #00ACEC; color: #ffffff; font-weight: bold; text-decoration: none; border-radius: 8px; box-shadow: 0 4px 6px rgba(0, 172, 236, 0.15); margin-right: 12px;">
            Accept
          </a>
          <a href="${rejectLink}" style="display: inline-block; padding: 12px 32px; background-color: #fef2f2; color: #ef4444; font-weight: bold; text-decoration: none; border-radius: 8px; border: 1px solid #fee2e2;">
            Decline
          </a>
        </div>

        <p style="font-size: 13px; text-align: center; margin: 0 0 12px 0; color: #64748b; font-weight: 600;">Add to your calendar</p>
        <div style="text-align: center; margin-bottom: 36px;">
          <a href="${googleCalUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 10px 18px; background-color: #ffffff; color: #1a73e8; font-weight: 700; font-size: 13px; text-decoration: none; border-radius: 8px; border: 1px solid #dadce0; margin: 0 6px 8px 6px;">
            Google Calendar
          </a>
          <a href="${outlookCalUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 10px 18px; background-color: #ffffff; color: #0078d4; font-weight: 700; font-size: 13px; text-decoration: none; border-radius: 8px; border: 1px solid #c7e0f4; margin: 0 6px 8px 6px;">
            Outlook Calendar
          </a>
        </div>
        
        <div style="border-top: 1px solid #f1f5f9; padding-top: 24px; text-align: center; font-size: 12px; color: #94a3b8;">
          <p style="margin: 0 0 6px 0;">This email is sent on behalf of ${meetingData.organizerName}.</p>
          <p style="margin: 0;">${brandCopyright()}</p>
        </div>
      </div>
    `;

    return sendEmail(to, subject, html, undefined, {
      icsContent,
      icsFilename: "meeting-invite.ics",
    });
  }

  /** Leave management transactional email (LEAVE-P1-003) */
  static async sendLeaveEmail(
    to: string,
    options: {
      subject: string;
      headline: string;
      body: string;
      ctaLabel: string;
      ctaPath: string;
    }
  ) {
    const base = emailConfig.frontendUrl.replace(/\/?$/, "/");
    const link = `${base}${options.ctaPath.replace(/^\//, "")}`;
    const html = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b;">
        <h1 style="color: #2563eb; font-size: 20px;">${options.headline}</h1>
        <p style="font-size: 15px; line-height: 1.6; color: #475569;">${options.body}</p>
        <p style="margin: 28px 0;">
          <a href="${link}" style="display:inline-block;padding:12px 20px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">
            ${options.ctaLabel}
          </a>
        </p>
        <p style="font-size: 12px; color: #94a3b8;">${BRAND_NAME} Leave Management</p>
      </div>
    `;
    return sendEmail(to, options.subject, html);
  }
}

/** UTC stamp for Google Calendar / ICS: 20260720T115400Z */
function toUtcCompact(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function buildGoogleCalendarUrl(opts: {
  title: string;
  start: Date;
  end: Date;
  details?: string;
  location?: string;
}): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: opts.title,
    dates: `${toUtcCompact(opts.start)}/${toUtcCompact(opts.end)}`,
  });
  if (opts.details) params.set("details", opts.details);
  if (opts.location) params.set("location", opts.location);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function buildOutlookCalendarUrl(opts: {
  title: string;
  start: Date;
  end: Date;
  details?: string;
  location?: string;
}): string {
  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: opts.title,
    startdt: opts.start.toISOString(),
    enddt: opts.end.toISOString(),
  });
  if (opts.details) params.set("body", opts.details);
  if (opts.location) params.set("location", opts.location);
  return `https://outlook.office.com/calendar/0/deeplink/compose?${params.toString()}`;
}

function buildMeetingIcs(opts: {
  id: string;
  title: string;
  description?: string;
  start: Date;
  end: Date;
  organizerName: string;
  location?: string;
  attendeeEmail: string;
}): string {
  const uid = `${opts.id}@kornest.app`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Kornest//Meetings//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${toUtcCompact(new Date())}`,
    `DTSTART:${toUtcCompact(opts.start)}`,
    `DTEND:${toUtcCompact(opts.end)}`,
    `SUMMARY:${escapeIcsText(opts.title)}`,
    opts.description ? `DESCRIPTION:${escapeIcsText(opts.description)}` : "",
    opts.location ? `LOCATION:${escapeIcsText(opts.location)}` : "",
    `ORGANIZER;CN=${escapeIcsText(opts.organizerName)}:mailto:${emailConfig.smtp.fromEmail || BRAND_EMAIL.noreply}`,
    `ATTENDEE;CN=${escapeIcsText(opts.attendeeEmail)};RSVP=TRUE:mailto:${opts.attendeeEmail}`,
    "STATUS:CONFIRMED",
    "SEQUENCE:0",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.filter(Boolean).join("\r\n");
}
