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
    const port = Number(process.env.SMTP_PORT ?? 1025);
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST ?? "localhost",
      port,
      secure: port === 465,
      ...(smtpUser && smtpPass ? { auth: { user: smtpUser, pass: smtpPass } } : {}),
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

export async function sendVerificationEmailMessage({
  to,
  verifyUrl,
}: {
  to: string;
  verifyUrl: string;
}): Promise<boolean> {
  const subject = "Verify your MeritQuest account";
  const text = [
    "Welcome to MeritQuest!",
    "",
    "Please verify your email address by opening the link below:",
    verifyUrl,
    "",
    "If you did not create a MeritQuest account, you can safely ignore this email.",
  ].join("\n");

  const html = `
<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:24px;background-color:#0b1120;font-family:Inter,Arial,sans-serif;color:#e2e8f0;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background-color:#111827;border:1px solid rgba(255,255,255,0.1);border-radius:16px;padding:32px;">
      <tr>
        <td>
          <div style="font-size:20px;font-weight:700;color:#ffffff;margin-bottom:12px;">MeritQuest</div>
          <h1 style="font-size:22px;font-weight:700;color:#f8fafc;margin:0 0 12px;">Verify your email address</h1>
          <p style="font-size:15px;line-height:1.6;color:#cbd5e1;margin:0 0 24px;">
            Thanks for creating your MeritQuest account. Click the button below to confirm your email address and unlock your verified account status.
          </p>
          <p style="margin:0 0 24px;">
            <a href="${verifyUrl}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:linear-gradient(135deg,#06b6d4,#6366f1);color:#ffffff;font-weight:600;text-decoration:none;">
              Verify Email
            </a>
          </p>
          <p style="font-size:13px;line-height:1.5;color:#94a3b8;margin:0 0 8px;">
            Or copy and paste this link into your browser:
          </p>
          <p style="font-size:12px;line-height:1.5;word-break:break-all;color:#38bdf8;margin:0 0 24px;">
            ${verifyUrl}
          </p>
          <p style="font-size:12px;line-height:1.5;color:#64748b;margin:0;">
            If you did not create a MeritQuest account, you can safely ignore this email.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`.trim();

  return sendEmail({ to, subject, text, html });
}
