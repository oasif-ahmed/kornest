
import nodemailer from "nodemailer";
import { emailConfig } from "./email.config";

type FromOverride = { email?: string; name: string };

type SendEmailOptions = {
  /** ICS calendar invite — helps Gmail/Outlook show native "Add to Calendar" */
  icsContent?: string;
  icsFilename?: string;
};

let transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: emailConfig.smtp.host,
      port: emailConfig.smtp.port,
      secure: emailConfig.smtp.secure,
      auth: {
        user: emailConfig.smtp.user,
        pass: emailConfig.smtp.pass,
      },
      tls: emailConfig.tls,
      connectionTimeout: emailConfig.timeouts.connectionTimeout,
      greetingTimeout: emailConfig.timeouts.greetingTimeout,
      socketTimeout: emailConfig.timeouts.socketTimeout,
      family: 4, // Force IPv4
    } as any);
  }
  return transporter;
}

const sendEmail = async (
  to: string,
  subject: string,
  html: string,
  fromOverride?: FromOverride,
  options?: SendEmailOptions
) => {
  try {
    const currentTransporter = getTransporter();
    const fromName = fromOverride?.name || emailConfig.smtp.fromName;
    const fromEmail = fromOverride?.email || emailConfig.smtp.fromEmail;

    if (!fromName || !fromEmail) {
      throw new Error("Email cannot be sent: missing From address");
    }

    const mail: nodemailer.SendMailOptions = {
      from: `"${fromName}" <${fromEmail}>`,
      to,
      subject,
      html,
    };

    if (options?.icsContent) {
      mail.icalEvent = {
        filename: options.icsFilename || "invite.ics",
        method: "REQUEST",
        content: options.icsContent,
      };
    }

    return currentTransporter.sendMail(mail);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error(`EMAIL_SEND_ERROR to ${to}: ${errorMessage}`);
    throw error;
  }
};

export default sendEmail;
export { sendEmail as emailSender };
