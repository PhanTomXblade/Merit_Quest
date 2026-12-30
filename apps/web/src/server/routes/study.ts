import { asc, db, eq, studyChapters, studySets, studyTopics } from "@meritquest/db";
import { Hono } from "hono";
import { rejectIfUnverifiedUser } from "../auth";
import { cacheGet, cacheSet } from "../redis";

export const studyRoute = new Hono();

studyRoute.get("/", async (c) => {
  const auth = await rejectIfUnverifiedUser(c.req.raw.headers);
  if (auth.blocked) return c.json(auth.body, auth.status);

  const cacheKey = "study:sets:v1";
  const cached = await cacheGet<unknown[]>(cacheKey);
  if (cached) {
    return c.json({ sets: cached });
  }

  const sets = await db.select().from(studySets).orderBy(asc(studySets.sortOrder));
  const chapters = await db.select().from(studyChapters);
  const topics = await db
    .select({ id: studyTopics.id, studyChapterId: studyTopics.studyChapterId })
    .from(studyTopics);

  const chapterToSet = new Map(chapters.map((ch) => [ch.id, ch.studySetId]));
  const chapterCounts = new Map<string, number>();
  for (const ch of chapters) {
    chapterCounts.set(ch.studySetId, (chapterCounts.get(ch.studySetId) ?? 0) + 1);
  }

  const topicCounts = new Map<string, number>();
  for (const t of topics) {
    const setId = chapterToSet.get(t.studyChapterId);
    if (setId) {
      topicCounts.set(setId, (topicCounts.get(setId) ?? 0) + 1);
    }
  }

  const payload = sets.map((s) => ({
    ...s,
    chapterCount: chapterCounts.get(s.id) ?? 0,
    topicCount: topicCounts.get(s.id) ?? 0,
  }));

  await cacheSet(cacheKey, payload, 300);
  return c.json({ sets: payload });
});

studyRoute.get("/:slug", async (c) => {
  const auth = await rejectIfUnverifiedUser(c.req.raw.headers);
  if (auth.blocked) return c.json(auth.body, auth.status);

  const slug = c.req.param("slug");
  const cacheKey = `study:set:${slug}:v1`;
  const cached = await cacheGet<Record<string, unknown>>(cacheKey);
  if (cached) {
    return c.json(cached);
  }

  const [set] = await db.select().from(studySets).where(eq(studySets.slug, slug)).limit(1);
  if (!set) {
    return c.json({ error: "Study set not found" }, 404);
  }

  const chs = await db
    .select()
    .from(studyChapters)
    .where(eq(studyChapters.studySetId, set.id))
    .orderBy(asc(studyChapters.sortOrder));

  const chaptersWithTopics = await Promise.all(
    chs.map(async (ch) => {
      const topics = await db
        .select()
        .from(studyTopics)
        .where(eq(studyTopics.studyChapterId, ch.id))
        .orderBy(asc(studyTopics.sortOrder));
      return { ...ch, topics };
    }),
  );

  const payload = { set, chapters: chaptersWithTopics };
  await cacheSet(cacheKey, payload, 300);
  return c.json(payload);
});
