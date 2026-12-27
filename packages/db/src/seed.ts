import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { eq } from "drizzle-orm";
import {
  account,
  chapters,
  client,
  db,
  examAttempts,
  questions,
  studyChapters,
  studySets,
  studyTopics,
  subjects,
  user,
} from "./index";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });
dotenv.config();
const DATA_DIR = path.resolve(__dirname, "../data");

interface RawQuestion {
  text?: string;
  options?: Record<string, string>;
  correct?: string;
  explanation?: string;
}

interface RawChapter {
  title?: string;
  description?: string;
  questions?: unknown;
}

interface StudyTopicRaw {
  TopicName?: string;
  Explanation?: string;
}

interface StudyEntryRaw {
  Title?: string;
  Chapter?: string;
  Topic?: StudyTopicRaw[];
}

function readJson<T>(filename: string): T {
  const fullPath = path.join(DATA_DIR, filename);
  const content = fs.readFileSync(fullPath, "utf8");
  return JSON.parse(content) as T;
}

function normalizeQuestions(raw: unknown): Array<{
  text: string;
  options: Record<string, string>;
  correct: string;
  explanation?: string;
}> {
  const out: Array<{
    text: string;
    options: Record<string, string>;
    correct: string;
    explanation?: string;
  }> = [];

  const walk = (item: unknown) => {
    if (Array.isArray(item)) {
      for (const child of item) walk(child);
      return;
    }
    if (item && typeof item === "object") {
      const q = item as RawQuestion;
      if (q.text && q.options && typeof q.options === "object" && q.correct) {
        out.push({
          text: q.text,
          options: q.options,
          correct: q.correct,
          explanation: q.explanation,
        });
      }
    }
  };

  walk(raw);
  return out;
}

function slugifyChapter(title: string): string {
  return encodeURIComponent(title.trim().toLowerCase().replace(/\s+/g, "-").slice(0, 80));
}

const SUBJECT_DEFS = [
  {
    slug: "physics",
    name: "Physics",
    nameBn: "পদার্থবিজ্ঞান",
    icon: "⚛️",
    gradient: "from-blue-500 to-cyan-400",
    file: "Physics.json",
  },
  {
    slug: "chemistry",
    name: "Chemistry",
    nameBn: "রসায়ন",
    icon: "🧪",
    gradient: "from-emerald-500 to-teal-400",
    file: "Chemistry.json",
  },
  {
    slug: "math",
    name: "Math",
    nameBn: "গণিত",
    icon: "📐",
    gradient: "from-purple-500 to-pink-400",
    file: "maths.json",
  },
  {
    slug: "medical",
    name: "Medical Questions",
    nameBn: "মেডিকেল প্রশ্নব্যাংক",
    icon: "🩺",
    gradient: "from-rose-500 to-orange-400",
    file: "Medical Questions.json",
  },
  {
    slug: "dhaka-university",
    name: "Dhaka University",
    nameBn: "ঢাকা বিশ্ববিদ্যালয়",
    icon: "🎓",
    gradient: "from-indigo-500 to-violet-400",
    file: "Dhaka University.json",
  },
  {
    slug: "rajshahi-university",
    name: "Rajshahi University",
    nameBn: "রাজশাহী বিশ্ববিদ্যালয়",
    icon: "🎓",
    gradient: "from-green-500 to-emerald-400",
    file: "RajshahiUniversity.json",
  },
] as const;

const STUDY_SET_DEFS = [
  {
    slug: "biology-1st",
    icon: "🧬",
    gradient: "from-green-500 to-lime-400",
    file: "biology_1st.json",
  },
  {
    slug: "biology-2nd",
    icon: "🧬",
    gradient: "from-emerald-500 to-teal-400",
    file: "biology.json",
  },
  {
    slug: "physics-1st",
    icon: "🪐",
    gradient: "from-blue-500 to-cyan-400",
    file: "physics_1st.json",
  },
  {
    slug: "physics-2nd",
    icon: "🪐",
    gradient: "from-indigo-500 to-blue-400",
    file: "physics_2nd.json",
  },
  {
    slug: "chemistry-1st",
    icon: "⚗️",
    gradient: "from-yellow-500 to-orange-400",
    file: "chemistry_1st.json",
  },
  {
    slug: "chemistry-2nd",
    icon: "⚗️",
    gradient: "from-yellow-600 to-orange-500",
    file: "chemistry_2nd.json",
  },
  {
    slug: "math-1st",
    icon: "🔢",
    gradient: "from-purple-500 to-pink-400",
    file: "math_1st.json",
  },
  {
    slug: "math-2nd",
    icon: "🔢",
    gradient: "from-violet-500 to-purple-400",
    file: "math_2nd.json",
  },
] as const;

async function seedSubjects() {
  let totalQuestions = 0;

  for (let sIdx = 0; sIdx < SUBJECT_DEFS.length; sIdx++) {
    const def = SUBJECT_DEFS[sIdx];
    const existing = await db.select().from(subjects).where(eq(subjects.slug, def.slug)).limit(1);

    let subjectId: string;
    if (existing.length > 0) {
      subjectId = existing[0].id;
    } else {
      const [inserted] = await db
        .insert(subjects)
        .values({
          slug: def.slug,
          name: def.name,
          nameBn: def.nameBn,
          icon: def.icon,
          gradient: def.gradient,
          sortOrder: sIdx,
        })
        .returning({ id: subjects.id });
      subjectId = inserted.id;
    }

    const existingChapters = await db
      .select({ id: chapters.id })
      .from(chapters)
      .where(eq(chapters.subjectId, subjectId))
      .limit(1);

    if (existingChapters.length > 0) {
      continue;
    }

    const rawChapters = readJson<RawChapter[]>(def.file);
    for (let cIdx = 0; cIdx < rawChapters.length; cIdx++) {
      const rawChapter = rawChapters[cIdx];
      const title = rawChapter.title?.trim() || `Chapter ${cIdx + 1}`;
      const slug = slugifyChapter(title);
      const parsedQuestions = normalizeQuestions(rawChapter.questions ?? []);

      const [insertedChapter] = await db
        .insert(chapters)
        .values({
          subjectId,
          slug,
          title,
          description: rawChapter.description ?? null,
          sortOrder: cIdx,
        })
        .onConflictDoNothing()
        .returning({ id: chapters.id });

      if (!insertedChapter || parsedQuestions.length === 0) continue;

      const batchSize = 200;
      for (let i = 0; i < parsedQuestions.length; i += batchSize) {
        const slice = parsedQuestions.slice(i, i + batchSize);
        await db.insert(questions).values(
          slice.map((q, qIdx) => ({
            chapterId: insertedChapter.id,
            subjectId,
            text: q.text,
            options: q.options,
            correctOption: q.correct,
            explanation: q.explanation ?? null,
            sortOrder: i + qIdx,
          })),
        );
      }

      totalQuestions += parsedQuestions.length;
    }
  }

  console.log(`Seeded subjects/chapters (${totalQuestions} new questions).`);
}

async function seedStudySets() {
  let totalTopics = 0;

  for (let idx = 0; idx < STUDY_SET_DEFS.length; idx++) {
    const def = STUDY_SET_DEFS[idx];
    const existing = await db.select().from(studySets).where(eq(studySets.slug, def.slug)).limit(1);
    if (existing.length > 0) continue;

    const entries = readJson<StudyEntryRaw[]>(def.file);
    const title =
      entries.find((e) => typeof e?.Title === "string" && e.Title.trim())?.Title?.trim() ??
      def.slug;

    const [insertedSet] = await db
      .insert(studySets)
      .values({
        slug: def.slug,
        title,
        icon: def.icon,
        gradient: def.gradient,
        sortOrder: idx,
      })
      .returning({ id: studySets.id });

    const rawChapters = entries.filter(
      (e) => typeof e?.Chapter === "string" && Array.isArray(e?.Topic),
    );

    for (let cIdx = 0; cIdx < rawChapters.length; cIdx++) {
      const ch = rawChapters[cIdx];
      const [insertedChapter] = await db
        .insert(studyChapters)
        .values({
          studySetId: insertedSet.id,
          title: ch.Chapter?.trim() ?? `Chapter ${cIdx + 1}`,
          sortOrder: cIdx,
        })
        .returning({ id: studyChapters.id });

      const topics = (ch.Topic ?? []).filter((t) => t.TopicName?.trim());
      if (topics.length > 0) {
        await db.insert(studyTopics).values(
          topics.map((t, tIdx) => ({
            studyChapterId: insertedChapter.id,
            topicName: t.TopicName?.trim() ?? "Topic",
            explanation: t.Explanation ?? null,
            sortOrder: tIdx,
          })),
        );
        totalTopics += topics.length;
      }
    }
  }

  console.log(`Seeded study sets (${totalTopics} new topics).`);
}

async function seedDemoUser() {
  const demoEmail = "demo@meritquest.dev";
  const existingUsers = await db.select().from(user).where(eq(user.email, demoEmail)).limit(1);

  let demoUserId = existingUsers[0]?.id;
  if (!demoUserId) {
    demoUserId = crypto.randomUUID();
    const passwordHash = await bcrypt.hash("MeritQuest123!", 10);

    await db.insert(user).values({
      id: demoUserId,
      name: "Demo Scholar",
      email: demoEmail,
      emailVerified: true,
    });

    await db.insert(account).values({
      id: crypto.randomUUID(),
      accountId: demoUserId,
      providerId: "credential",
      userId: demoUserId,
      password: passwordHash,
    });

    await db.insert(examAttempts).values([
      {
        userId: demoUserId,
        mode: "chapter",
        subjectSlug: "physics",
        subjectName: "Physics",
        chapterTitle: "ভেক্টর",
        totalQuestions: 10,
        correctCount: 8,
        wrongCount: 2,
        unansweredCount: 0,
        negativeMark: 0.5,
        finalScore: 7.5,
        scorePercent: 75,
        durationSec: 215,
        answersJson: [],
        questionsSnapshotJson: [],
      },
      {
        userId: demoUserId,
        mode: "chapter",
        subjectSlug: "chemistry",
        subjectName: "Chemistry",
        chapterTitle: "গুণগত রসায়ন",
        totalQuestions: 10,
        correctCount: 9,
        wrongCount: 1,
        unansweredCount: 0,
        negativeMark: 0.25,
        finalScore: 8.75,
        scorePercent: 88,
        durationSec: 190,
        answersJson: [],
        questionsSnapshotJson: [],
      },
    ]);
  }

  console.log("Seeded demo user (demo@meritquest.dev / MeritQuest123!).");
}

async function main() {
  console.log("Seeding MeritQuest database...");
  await seedSubjects();
  await seedStudySets();
  await seedDemoUser();
  console.log("Seeding finished.");
  await client.end();
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
