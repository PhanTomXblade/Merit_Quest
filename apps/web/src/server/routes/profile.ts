import { db, eq, examAttempts, user } from "@meritquest/db";
import { updateProfileSchema } from "@meritquest/shared";
import { Hono } from "hono";
import { requireVerifiedUser } from "../auth";
import { uploadAvatar } from "../storage";

export const profileRoute = new Hono();

profileRoute.get("/", async (c) => {
  const auth = await requireVerifiedUser(c.req.raw.headers);
  if (!auth.user) return c.json(auth.body, auth.status);
  const sessionUser = auth.user;

  const [dbUser] = await db.select().from(user).where(eq(user.id, sessionUser.id)).limit(1);
  const attempts = await db
    .select()
    .from(examAttempts)
    .where(eq(examAttempts.userId, sessionUser.id));

  const totalExams = attempts.length;
  const avgScore = totalExams
    ? Math.round(attempts.reduce((sum, a) => sum + a.scorePercent, 0) / totalExams)
    : 0;
  const bestScore = attempts.reduce((max, a) => Math.max(max, a.scorePercent), 0);

  return c.json({
    user: dbUser ?? sessionUser,
    stats: {
      totalExams,
      avgScore,
      bestScore,
    },
  });
});

profileRoute.patch("/", async (c) => {
  const auth = await requireVerifiedUser(c.req.raw.headers);
  if (!auth.user) return c.json(auth.body, auth.status);
  const sessionUser = auth.user;

  const body = await c.req.json().catch(() => null);
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid name" }, 400);
  }

  const [updated] = await db
    .update(user)
    .set({ name: parsed.data.name, updatedAt: new Date() })
    .where(eq(user.id, sessionUser.id))
    .returning();

  return c.json({ user: updated });
});

profileRoute.post("/avatar", async (c) => {
  const auth = await requireVerifiedUser(c.req.raw.headers);
  if (!auth.user) return c.json(auth.body, auth.status);
  const sessionUser = auth.user;

  const formData = await c.req.formData().catch(() => null);
  const file = formData?.get("file");
  if (!file || !(file instanceof File)) {
    return c.json({ error: "No image file provided" }, 400);
  }

  if (file.size > 2 * 1024 * 1024) {
    return c.json({ error: "Image must be under 2MB" }, 400);
  }

  const allowedTypes = ["image/png", "image/jpeg", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    return c.json({ error: "Only PNG, JPEG, or WEBP images are supported" }, 400);
  }

  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const buffer = Buffer.from(await file.arrayBuffer());
  const uploaded = await uploadAvatar(sessionUser.id, buffer, file.type, ext);

  const [updated] = await db
    .update(user)
    .set({ image: uploaded.url, updatedAt: new Date() })
    .where(eq(user.id, sessionUser.id))
    .returning();

  return c.json({ user: updated, provider: uploaded.provider });
});
