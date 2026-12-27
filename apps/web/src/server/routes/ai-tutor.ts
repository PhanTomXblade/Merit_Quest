import { aiTutorMessages, aiTutorSessions, db } from "@meritquest/db";
import { aiTutorChatSchema } from "@meritquest/shared";
import { Hono } from "hono";
import { generateTutorReply } from "../ai";
import { getSessionUser } from "../auth";
import { logger } from "../logger";
import { checkRateLimit } from "../redis";

export const aiTutorRoute = new Hono();

aiTutorRoute.post("/chat", async (c) => {
  const user = await getSessionUser(c.req.raw.headers);
  const ip = c.req.header("x-forwarded-for") ?? "local";
  const rlKey = user ? `ai:${user.id}` : `ai:${ip}`;
  const rl = await checkRateLimit(rlKey, 20, 60);

  if (!rl.allowed) {
    return c.json({ error: "Rate limit exceeded. Please wait a minute before asking again." }, 429);
  }

  const body = await c.req.json().catch(() => null);
  const parsed = aiTutorChatSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid chat request" }, 400);
  }

  const { messages, questionContext, sessionId } = parsed.data;

  try {
    const reply = await generateTutorReply(messages);

    if (user) {
      let activeSessionId = sessionId;
      const latestUserMsg = [...messages].reverse().find((m) => m.role === "user");

      if (!activeSessionId) {
        const [created] = await db
          .insert(aiTutorSessions)
          .values({
            userId: user.id,
            title: (latestUserMsg?.content ?? "AI Tutor Session").slice(0, 80),
            questionContextJson: questionContext ?? null,
          })
          .returning({ id: aiTutorSessions.id });
        activeSessionId = created.id;
      }

      if (latestUserMsg && activeSessionId) {
        await db.insert(aiTutorMessages).values([
          { sessionId: activeSessionId, role: "user", content: latestUserMsg.content },
          { sessionId: activeSessionId, role: "assistant", content: reply },
        ]);
      }

      return c.json({ reply, sessionId: activeSessionId });
    }

    return c.json({ reply });
  } catch (err) {
    logger.error({ err }, "AI Tutor error");
    const msg =
      err instanceof Error && err.message.includes("GROQ_API_KEY")
        ? "GROQ_API_KEY is not configured on the server."
        : "AI Tutor is temporarily unavailable. Please try again later.";
    return c.json({ error: msg }, 503);
  }
});
