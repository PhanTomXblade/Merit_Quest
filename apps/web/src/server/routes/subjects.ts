import { asc, chapters, count, db, eq, questions, subjects } from "@meritquest/db";
import { Hono } from "hono";
import { rejectIfUnverifiedUser, requireVerifiedUser } from "../auth";
import { cacheGet, cacheSet } from "../redis";

export const subjectsRoute = new Hono();

subjectsRoute.get("/", async (c) => {
  const cacheKey = "subjects:list:v1";
  const cached = await cacheGet<unknown[]>(cacheKey);
  if (cached) {
    return c.json({ subjects: cached });
  }

  const allSubjects = await db.select().from(subjects).orderBy(asc(subjects.sortOrder));
  const chapterCounts = await db
    .select({
      subjectId: chapters.subjectId,
      total: count(chapters.id),
    })
    .from(chapters)
    .groupBy(chapters.subjectId);

  const questionCounts = await db
    .select({
      subjectId: questions.subjectId,
      total: count(questions.id),
    })
    .from(questions)
    .groupBy(questions.subjectId);

  const chapterMap = new Map(chapterCounts.map((r) => [r.subjectId, Number(r.total)]));
  const questionMap = new Map(questionCounts.map((r) => [r.subjectId, Number(r.total)]));

  const result = allSubjects.map((s) => ({
    ...s,
    chapterCount: chapterMap.get(s.id) ?? 0,
    questionCount: questionMap.get(s.id) ?? 0,
  }));

  await cacheSet(cacheKey, result, 300);
  return c.json({ subjects: result });
});

subjectsRoute.get("/:slug", async (c) => {
  const auth = await rejectIfUnverifiedUser(c.req.raw.headers);
  if (auth.blocked) return c.json(auth.body, auth.status);

  const slug = c.req.param("slug");
  const cacheKey = `subjects:detail:${slug}:v1`;
  const cached = await cacheGet<Record<string, unknown>>(cacheKey);
  if (cached) {
    return c.json(cached);
  }

  const [subject] = await db.select().from(subjects).where(eq(subjects.slug, slug)).limit(1);
  if (!subject) {
    return c.json({ error: "Subject not found" }, 404);
  }

  const subjectChapters = await db
    .select()
    .from(chapters)
    .where(eq(chapters.subjectId, subject.id))
    .orderBy(asc(chapters.sortOrder));

  const qCounts = await db
    .select({
      chapterId: questions.chapterId,
      total: count(questions.id),
    })
    .from(questions)
    .where(eq(questions.subjectId, subject.id))
    .groupBy(questions.chapterId);

  const qMap = new Map(qCounts.map((r) => [r.chapterId, Number(r.total)]));

  const payload = {
    subject,
    chapters: subjectChapters.map((ch) => ({
      ...ch,
      questionCount: qMap.get(ch.id) ?? 0,
    })),
  };

  await cacheSet(cacheKey, payload, 300);
  return c.json(payload);
});

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

subjectsRoute.get("/:slug/chapters/:chapterSlug", async (c) => {
  const auth = await requireVerifiedUser(c.req.raw.headers);
  if (!auth.user) return c.json(auth.body, auth.status);

  const slug = c.req.param("slug");
  const chapterSlug = c.req.param("chapterSlug");
  const decodedInput = safeDecode(chapterSlug);
  const encodedInput = encodeURIComponent(decodedInput);

  const cacheKey = `subjects:chapter:${slug}:${encodedInput}:v1`;
  const cached = await cacheGet<Record<string, unknown>>(cacheKey);
  if (cached) {
    return c.json(cached);
  }

  const [subject] = await db.select().from(subjects).where(eq(subjects.slug, slug)).limit(1);
  if (!subject) {
    return c.json({ error: "Subject not found" }, 404);
  }

  const subjectChapters = await db
    .select()
    .from(chapters)
    .where(eq(chapters.subjectId, subject.id))
    .orderBy(asc(chapters.sortOrder));

  const chapter =
    subjectChapters.find(
      (ch) =>
        ch.slug === chapterSlug || ch.slug === encodedInput || safeDecode(ch.slug) === decodedInput,
    ) ?? null;

  if (!chapter) {
    return c.json({ error: "Chapter not found" }, 404);
  }

  const chapterQuestions = await db
    .select()
    .from(questions)
    .where(eq(questions.chapterId, chapter.id))
    .orderBy(asc(questions.sortOrder));

  const payload = {
    subject,
    chapter,
    questions: chapterQuestions,
  };

  await cacheSet(cacheKey, payload, 300);
  return c.json(payload);
});
