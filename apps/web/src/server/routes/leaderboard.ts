import { asc, db, examAttempts, sql, user } from "@meritquest/db";
import { Hono } from "hono";
import { EMAIL_NOT_VERIFIED_ERROR, getSessionUser } from "../auth";
import { cacheGet, cacheSet } from "../redis";

export const leaderboardRoute = new Hono();

interface LeaderboardRow {
  userId: string;
  name: string;
  exams: number;
  avg: number;
  best: number;
}

leaderboardRoute.get("/", async (c) => {
  const currentUser = await getSessionUser(c.req.raw.headers);
  if (currentUser && !currentUser.emailVerified) {
    return c.json(EMAIL_NOT_VERIFIED_ERROR, 403);
  }

  let rows = await cacheGet<LeaderboardRow[]>("leaderboard:v1");
  if (!rows) {
    const agg = await db
      .select({
        userId: examAttempts.userId,
        name: user.name,
        exams: sql<number>`count(${examAttempts.id})::int`,
        avg: sql<number>`round(avg(${examAttempts.scorePercent}))::int`,
        best: sql<number>`max(${examAttempts.scorePercent})::int`,
      })
      .from(examAttempts)
      .innerJoin(user, sql`${examAttempts.userId} = ${user.id}`)
      .groupBy(examAttempts.userId, user.name);

    rows = agg
      .map((r) => ({
        userId: r.userId,
        name: r.name,
        exams: Number(r.exams),
        avg: Number(r.avg),
        best: Number(r.best),
      }))
      .sort((a, b) => b.avg - a.avg || b.exams - a.exams);

    await cacheSet("leaderboard:v1", rows, 60);
  }

  let myHistory: Array<{
    id: string;
    scorePercent: number;
    subjectName: string;
    chapterTitle: string;
    createdAt: string;
  }> = [];

  if (currentUser) {
    const attempts = await db
      .select({
        id: examAttempts.id,
        scorePercent: examAttempts.scorePercent,
        subjectName: examAttempts.subjectName,
        chapterTitle: examAttempts.chapterTitle,
        createdAt: examAttempts.createdAt,
      })
      .from(examAttempts)
      .where(sql`${examAttempts.userId} = ${currentUser.id}`)
      .orderBy(asc(examAttempts.createdAt))
      .limit(30);

    myHistory = attempts.map((a) => ({
      ...a,
      createdAt: a.createdAt.toISOString(),
    }));
  }

  return c.json({
    rows,
    myUserId: currentUser?.id ?? null,
    myHistory,
  });
});
