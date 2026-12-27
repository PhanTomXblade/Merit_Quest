import nodemailer from "nodemailer";
import { Resend } from "resend";
import { logger } from "./logger";

interface SendEmailParams {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export async function sendEmail({ to, subject, text, html }: SendEmailParams): Promise<boolean> {
  const from = process.env.EMAIL_FROM ?? "noreply@meritquest.local";
  const resendKey = process.env.RESEND_API_KEY;

  if (resendKey && process.env.NODE_ENV === "production") {
    try {
      const resend = new Resend(resendKey);
      await resend.emails.send({
        from,
        to,
        subject,
        text,
        html,
      });
      return true;
    } catch (err) {
      logger.error({ err }, "Failed to send email via Resend");
      return false;
    }
  }

  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST ?? "localhost",
      port: Number(process.env.SMTP_PORT ?? 1025),
      secure: false,
    });

    await transporter.sendMail({
      from,
      to,
      subject,
      text,
      html,
    });
    return true;
  } catch (err) {
    logger.warn({ err }, "SMTP email delivery skipped (Mailpit not running)");
    return false;
  }
}
