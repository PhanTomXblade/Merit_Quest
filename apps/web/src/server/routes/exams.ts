import {
  and,
  chapters,
  db,
  desc,
  eq,
  examAttempts,
  inArray,
  questions,
  subjects,
  wrongQuestions,
} from "@meritquest/db";
import {
  calculateExamScore,
  questionIdentityKey,
  randomExamRequestSchema,
  submitExamSchema,
} from "@meritquest/shared";
import { Hono } from "hono";
import { getSessionUser } from "../auth";
import { cacheDel } from "../redis";

export const examsRoute = new Hono();

function shuffleArray<T>(items: T[]): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

examsRoute.post("/random", async (c) => {
  const user = await getSessionUser(c.req.raw.headers);
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const body = await c.req.json().catch(() => null);
  const parsed = randomExamRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, 400);
  }

  const { subjectSlugs, chapterIds, count } = parsed.data;
  const selectedSubjects = await db
    .select()
    .from(subjects)
    .where(inArray(subjects.slug, subjectSlugs));

  if (selectedSubjects.length === 0) {
    return c.json({ error: "No matching subjects found" }, 404);
  }

  const subjectMap = new Map(selectedSubjects.map((s) => [s.id, s]));
  const subjectIds = selectedSubjects.map((s) => s.id);

  const allChapters = await db
    .select()
    .from(chapters)
    .where(inArray(chapters.subjectId, subjectIds));
  const chapterMap = new Map(allChapters.map((ch) => [ch.id, ch]));

  const whereClause =
    chapterIds.length > 0
      ? and(inArray(questions.subjectId, subjectIds), inArray(questions.chapterId, chapterIds))
      : inArray(questions.subjectId, subjectIds);

  const pool = await db.select().from(questions).where(whereClause);
  if (pool.length === 0) {
    return c.json({ error: "No questions available for your selection" }, 404);
  }

  const picked = shuffleArray(pool)
    .slice(0, Math.min(count, pool.length))
    .map((q) => {
      const subj = subjectMap.get(q.subjectId);
      const ch = chapterMap.get(q.chapterId);
      return {
        id: q.id,
        text: q.text,
        options: q.options,
        correctOption: q.correctOption,
        explanation: q.explanation,
        subjectSlug: subj?.slug ?? "random",
        subjectName: subj?.name ?? "Subject",
        chapterTitle: ch?.title ?? "Chapter",
      };
    });

  return c.json({
    poolSize: pool.length,
    questions: picked,
  });
});

examsRoute.post("/submit", async (c) => {
  const user = await getSessionUser(c.req.raw.headers);
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const body = await c.req.json().catch(() => null);
  const parsed = submitExamSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid submission" }, 400);
  }

  const data = parsed.data;
  const answerMap: Record<number, string | null> = {};
  for (const a of data.answers) {
    answerMap[a.qIndex] = a.selected;
  }

  const summary = calculateExamScore(
    data.questions.map((q) => ({ correctOption: q.correctOption })),
    answerMap,
    data.negativeMarkPerWrong,
  );

  const [attempt] = await db
    .insert(examAttempts)
    .values({
      userId: user.id,
      mode: data.mode,
      subjectSlug: data.subjectSlug,
      subjectName: data.subjectName,
      chapterTitle: data.chapterTitle,
      totalQuestions: summary.total,
      correctCount: summary.correct,
      wrongCount: summary.wrong,
      unansweredCount: summary.unanswered,
      negativeMark: summary.negativeMark,
      finalScore: summary.finalScore,
      scorePercent: summary.scorePercent,
      durationSec: data.durationSec,
      answersJson: data.answers,
      questionsSnapshotJson: data.questions,
    })
    .returning();

  for (let i = 0; i < data.questions.length; i++) {
    const q = data.questions[i];
    const selected = answerMap[i];
    if (selected && selected !== q.correctOption) {
      const sSlug = q.subjectSlug ?? data.subjectSlug;
      const sName = q.subjectName ?? data.subjectName;
      const cTitle = q.chapterTitle ?? data.chapterTitle;
      const key = questionIdentityKey(sSlug, cTitle, q.text);

      await db
        .insert(wrongQuestions)
        .values({
          userId: user.id,
          questionKey: key,
          subjectSlug: sSlug,
          subjectName: sName,
          chapterTitle: cTitle,
          text: q.text,
          options: q.options,
          correctOption: q.correctOption,
          selectedOption: selected,
          explanation: q.explanation ?? null,
        })
        .onConflictDoNothing();
    }
  }

  await cacheDel("leaderboard:v1");
  return c.json({ attempt }, 201);
});

examsRoute.get("/results", async (c) => {
  const user = await getSessionUser(c.req.raw.headers);
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const attempts = await db
    .select()
    .from(examAttempts)
    .where(eq(examAttempts.userId, user.id))
    .orderBy(desc(examAttempts.createdAt))
    .limit(50);

  return c.json({ results: attempts });
});

examsRoute.get("/results/latest", async (c) => {
  const user = await getSessionUser(c.req.raw.headers);
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const [latest] = await db
    .select()
    .from(examAttempts)
    .where(eq(examAttempts.userId, user.id))
    .orderBy(desc(examAttempts.createdAt))
    .limit(1);

  if (!latest) return c.json({ error: "No results found" }, 404);
  return c.json({ result: latest });
});

examsRoute.get("/results/:id", async (c) => {
  const user = await getSessionUser(c.req.raw.headers);
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const id = c.req.param("id");
  const [attempt] = await db
    .select()
    .from(examAttempts)
    .where(and(eq(examAttempts.id, id), eq(examAttempts.userId, user.id)))
    .limit(1);

  if (!attempt) return c.json({ error: "Result not found" }, 404);
  return c.json({ result: attempt });
});
