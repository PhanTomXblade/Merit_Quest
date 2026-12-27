import { Hono } from "hono";
import { auth } from "./auth";
import { logger } from "./logger";
import { aiTutorRoute } from "./routes/ai-tutor";
import { contactRoute } from "./routes/contact";
import { examsRoute } from "./routes/exams";
import { leaderboardRoute } from "./routes/leaderboard";
import { liveRoute } from "./routes/live";
import { practiceRoute } from "./routes/practice";
import { profileRoute } from "./routes/profile";
import { studyRoute } from "./routes/study";
import { subjectsRoute } from "./routes/subjects";

export const app = new Hono().basePath("/api");

app.use("*", async (c, next) => {
  const start = Date.now();
  await next();
  const ms = Date.now() - start;
  logger.info({ method: c.req.method, path: c.req.path, status: c.res.status, ms }, "API request");
});

app.onError((err, c) => {
  logger.error({ err, path: c.req.path }, "Unhandled API error");
  return c.json({ error: "Internal server error" }, 500);
});

app.get("/health", (c) => c.json({ ok: true, service: "meritquest-api" }));

app.on(["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"], "/auth/*", (c) => {
  return auth.handler(c.req.raw);
});

app.route("/subjects", subjectsRoute);
app.route("/study", studyRoute);
app.route("/exams", examsRoute);
app.route("/live", liveRoute);
app.route("/leaderboard", leaderboardRoute);
app.route("/ai-tutor", aiTutorRoute);
app.route("/profile", profileRoute);
app.route("/contact", contactRoute);
app.route("/", practiceRoute);
