export interface DbExamAnswerItem {
  qIndex: number;
  selected: string | null;
  correct: string;
  timeSec?: number;
}

export interface DbExamQuestionSnapshot {
  text: string;
  options: Record<string, string>;
  correctOption: string;
  explanation?: string | null;
  subjectSlug?: string;
  subjectName?: string;
  chapterTitle?: string;
}

import {
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

export const examAttempts = pgTable(
  "exam_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    idempotencyKey: text("idempotency_key"),
    mode: text("mode").notNull().default("chapter"),
    subjectSlug: text("subject_slug").notNull(),
    subjectName: text("subject_name").notNull(),
    chapterTitle: text("chapter_title").notNull(),
    totalQuestions: integer("total_questions").notNull(),
    correctCount: integer("correct_count").notNull(),
    wrongCount: integer("wrong_count").notNull(),
    unansweredCount: integer("unanswered_count").notNull(),
    negativeMark: doublePrecision("negative_mark").notNull(),
    finalScore: doublePrecision("final_score").notNull(),
    scorePercent: integer("score_percent").notNull(),
    durationSec: integer("duration_sec").notNull(),
    answersJson: jsonb("answers_json").$type<DbExamAnswerItem[]>().notNull(),
    questionsSnapshotJson: jsonb("questions_snapshot_json")
      .$type<DbExamQuestionSnapshot[]>()
      .notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    userCreatedIdx: index("exam_attempts_user_created_idx").on(table.userId, table.createdAt),
    userScoreIdx: index("exam_attempts_user_score_idx").on(table.userId, table.scorePercent),
    userIdempotencyIdx: uniqueIndex("exam_attempts_user_idempotency_idx").on(
      table.userId,
      table.idempotencyKey,
    ),
  }),
);

export const wrongQuestions = pgTable(
  "wrong_questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    questionKey: text("question_key").notNull(),
    subjectSlug: text("subject_slug").notNull(),
    subjectName: text("subject_name").notNull(),
    chapterTitle: text("chapter_title").notNull(),
    text: text("text").notNull(),
    options: jsonb("options").$type<Record<string, string>>().notNull(),
    correctOption: text("correct_option").notNull(),
    selectedOption: text("selected_option"),
    explanation: text("explanation"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    userQuestionIdx: uniqueIndex("wrong_questions_user_key_idx").on(
      table.userId,
      table.questionKey,
    ),
    userCreatedIdx: index("wrong_questions_user_created_idx").on(table.userId, table.createdAt),
  }),
);

export const bookmarks = pgTable(
  "bookmarks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    questionKey: text("question_key").notNull(),
    subjectSlug: text("subject_slug").notNull(),
    subjectName: text("subject_name").notNull(),
    chapterTitle: text("chapter_title").notNull(),
    text: text("text").notNull(),
    options: jsonb("options").$type<Record<string, string>>().notNull(),
    correctOption: text("correct_option").notNull(),
    explanation: text("explanation"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    userBookmarkIdx: uniqueIndex("bookmarks_user_key_idx").on(table.userId, table.questionKey),
    userCreatedIdx: index("bookmarks_user_created_idx").on(table.userId, table.createdAt),
  }),
);
