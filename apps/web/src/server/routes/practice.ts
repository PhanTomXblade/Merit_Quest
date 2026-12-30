import { and, bookmarks, db, desc, eq, wrongQuestions } from "@meritquest/db";
import { questionIdentityKey, toggleBookmarkSchema } from "@meritquest/shared";
import { Hono } from "hono";
import { requireVerifiedUser } from "../auth";

export const practiceRoute = new Hono();

practiceRoute.get("/wrong-answers", async (c) => {
  const auth = await requireVerifiedUser(c.req.raw.headers);
  if (!auth.user) return c.json(auth.body, auth.status);
  const user = auth.user;

  const items = await db
    .select()
    .from(wrongQuestions)
    .where(eq(wrongQuestions.userId, user.id))
    .orderBy(desc(wrongQuestions.createdAt));

  return c.json({ items });
});

practiceRoute.delete("/wrong-answers/:id", async (c) => {
  const auth = await requireVerifiedUser(c.req.raw.headers);
  if (!auth.user) return c.json(auth.body, auth.status);
  const user = auth.user;

  const id = c.req.param("id");
  await db
    .delete(wrongQuestions)
    .where(and(eq(wrongQuestions.id, id), eq(wrongQuestions.userId, user.id)));

  return c.json({ ok: true });
});

practiceRoute.delete("/wrong-answers", async (c) => {
  const auth = await requireVerifiedUser(c.req.raw.headers);
  if (!auth.user) return c.json(auth.body, auth.status);
  const user = auth.user;

  await db.delete(wrongQuestions).where(eq(wrongQuestions.userId, user.id));
  return c.json({ ok: true });
});

practiceRoute.get("/bookmarks", async (c) => {
  const auth = await requireVerifiedUser(c.req.raw.headers);
  if (!auth.user) return c.json(auth.body, auth.status);
  const user = auth.user;

  const items = await db
    .select()
    .from(bookmarks)
    .where(eq(bookmarks.userId, user.id))
    .orderBy(desc(bookmarks.createdAt));

  return c.json({ items });
});

practiceRoute.post("/bookmarks/toggle", async (c) => {
  const auth = await requireVerifiedUser(c.req.raw.headers);
  if (!auth.user) return c.json(auth.body, auth.status);
  const user = auth.user;

  const body = await c.req.json().catch(() => null);
  const parsed = toggleBookmarkSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid bookmark" }, 400);
  }

  const data = parsed.data;
  const key = questionIdentityKey(data.subjectSlug, data.chapterTitle, data.text);

  const [existing] = await db
    .select()
    .from(bookmarks)
    .where(and(eq(bookmarks.userId, user.id), eq(bookmarks.questionKey, key)))
    .limit(1);

  if (existing) {
    await db.delete(bookmarks).where(eq(bookmarks.id, existing.id));
    return c.json({ bookmarked: false, questionKey: key });
  }

  await db.insert(bookmarks).values({
    userId: user.id,
    questionKey: key,
    subjectSlug: data.subjectSlug,
    subjectName: data.subjectName,
    chapterTitle: data.chapterTitle,
    text: data.text,
    options: data.options,
    correctOption: data.correctOption,
    explanation: data.explanation ?? null,
  });

  return c.json({ bookmarked: true, questionKey: key });
});

practiceRoute.delete("/bookmarks/:id", async (c) => {
  const auth = await requireVerifiedUser(c.req.raw.headers);
  if (!auth.user) return c.json(auth.body, auth.status);
  const user = auth.user;

  const id = c.req.param("id");
  await db.delete(bookmarks).where(and(eq(bookmarks.id, id), eq(bookmarks.userId, user.id)));

  return c.json({ ok: true });
});

practiceRoute.delete("/bookmarks", async (c) => {
  const auth = await requireVerifiedUser(c.req.raw.headers);
  if (!auth.user) return c.json(auth.body, auth.status);
  const user = auth.user;

  await db.delete(bookmarks).where(eq(bookmarks.userId, user.id));
  return c.json({ ok: true });
});
