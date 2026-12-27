import { contactMessages, db } from "@meritquest/db";
import { contactMessageSchema } from "@meritquest/shared";
import { Hono } from "hono";
import { sendEmail } from "../email";

export const contactRoute = new Hono();

contactRoute.post("/", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = contactMessageSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid contact message" }, 400);
  }

  const { name, email, subject, message } = parsed.data;

  const [saved] = await db
    .insert(contactMessages)
    .values({ name, email, subject, message })
    .returning();

  await sendEmail({
    to: process.env.CONTACT_RECEIVER_EMAIL ?? "meritquest002@gmail.com",
    subject: `[MeritQuest Contact] ${subject}`,
    text: `From: ${name} <${email}>\n\n${message}`,
  });

  return c.json({ ok: true, id: saved.id }, 201);
});
