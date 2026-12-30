import { aiTutorMessages, aiTutorSessions, db } from "@meritquest/db";
import { aiTutorChatSchema } from "@meritquest/shared";
import { Hono } from "hono";
import { generateTutorReply, streamTutorReply } from "../ai";
import { EMAIL_NOT_VERIFIED_ERROR, getSessionUser } from "../auth";
import { logger } from "../logger";
import { checkRateLimit } from "../redis";

export const aiTutorRoute = new Hono();

aiTutorRoute.post("/chat", async (c) => {
  const user = await getSessionUser(c.req.raw.headers);
  if (user && !user.emailVerified) {
    return c.json(EMAIL_NOT_VERIFIED_ERROR, 403);
  }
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
    const reply = await generateTutorReply(messages, c.req.raw.signal);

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

aiTutorRoute.post("/chat/stream", async (c) => {
  const user = await getSessionUser(c.req.raw.headers);
  if (user && !user.emailVerified) {
    return c.json(EMAIL_NOT_VERIFIED_ERROR, 403);
  }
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

  let tokenStream: AsyncIterable<string>;
  try {
    tokenStream = await streamTutorReply(messages, c.req.raw.signal);
  } catch (err) {
    logger.error({ err }, "AI Tutor stream initialization error");
    const msg =
      err instanceof Error && err.message.includes("GROQ_API_KEY")
        ? "GROQ_API_KEY is not configured on the server."
        : "AI Tutor is temporarily unavailable. Please try again later.";
    return c.json({ error: msg }, 503);
  }

  const encoder = new TextEncoder();
  const readableStream = new ReadableStream({
    async start(controller) {
      let fullReply = "";
      try {
        for await (const delta of tokenStream) {
          fullReply += delta;
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ delta })}\n\n`));
        }

        let activeSessionId = sessionId;
        if (user && fullReply.length > 0) {
          try {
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
                { sessionId: activeSessionId, role: "assistant", content: fullReply },
              ]);
            }
          } catch (dbErr) {
            logger.error({ err: dbErr }, "Failed to persist streamed AI Tutor messages");
          }
        }

        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ done: true, sessionId: activeSessionId })}\n\n`),
        );
        controller.close();
      } catch (err) {
        if (!c.req.raw.signal.aborted) {
          logger.error({ err }, "AI Tutor mid-stream error");
          try {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ error: "Stream interrupted. Please try again." })}\n\n`,
              ),
            );
          } catch {
            // stream already closed
          }
        }
        controller.close();
      }
    },
  });

  return new Response(readableStream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
});
