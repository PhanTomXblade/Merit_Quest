import { asc, chapters, count, db, eq, questions, subjects } from "@meritquest/db";
import { Hono } from "hono";
import { rejectIfUnverifiedUser } from "../auth";

export const liveRoute = new Hono();

liveRoute.get("/", async (c) => {
  const auth = await rejectIfUnverifiedUser(c.req.raw.headers);
  if (auth.blocked) return c.json(auth.body, auth.status);

  const allChapters = await db
    .select({
      chapterId: chapters.id,
      chapterSlug: chapters.slug,
      chapterTitle: chapters.title,
      subjectSlug: subjects.slug,
      subjectName: subjects.name,
      questionCount: count(questions.id),
    })
    .from(chapters)
    .innerJoin(subjects, eq(chapters.subjectId, subjects.id))
    .leftJoin(questions, eq(questions.chapterId, chapters.id))
    .groupBy(
      chapters.id,
      chapters.slug,
      chapters.title,
      chapters.sortOrder,
      subjects.id,
      subjects.slug,
      subjects.name,
      subjects.sortOrder,
    )
    .orderBy(asc(subjects.sortOrder), asc(chapters.sortOrder));

  const nonEmpty = allChapters.filter((ch) => Number(ch.questionCount) > 0);
  if (nonEmpty.length === 0) {
    return c.json({ daily: null, weekly: null });
  }

  const now = new Date();
  const dayKey = Math.floor(now.getTime() / (1000 * 60 * 60 * 24));
  const weekKey = Math.floor(dayKey / 7);

  const dailyIndex = dayKey % nonEmpty.length;
  let weeklyIndex = (weekKey * 13 + 1) % nonEmpty.length;
  if (nonEmpty.length > 1 && weeklyIndex === dailyIndex) {
    weeklyIndex = (weeklyIndex + 1) % nonEmpty.length;
  }

  const daily = nonEmpty[dailyIndex];
  const weekly = nonEmpty[weeklyIndex];

  return c.json({
    daily: { ...daily, questionCount: Number(daily.questionCount) },
    weekly: { ...weekly, questionCount: Number(weekly.questionCount) },
  });
});
