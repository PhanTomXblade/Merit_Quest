export interface DbTutorQuestionContext {
  text: string;
  options: Record<string, string>;
  correct: string;
  selected?: string;
  explanation?: string;
  subjectName?: string;
  chapterTitle?: string;
}

import { index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";

export const aiTutorSessions = pgTable(
  "ai_tutor_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    questionContextJson: jsonb("question_context_json").$type<DbTutorQuestionContext | null>(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    userUpdatedIdx: index("ai_tutor_sessions_user_updated_idx").on(table.userId, table.updatedAt),
  }),
);

export const aiTutorMessages = pgTable(
  "ai_tutor_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => aiTutorSessions.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    content: text("content").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    sessionCreatedIdx: index("ai_tutor_messages_session_created_idx").on(
      table.sessionId,
      table.createdAt,
    ),
  }),
);

export const contactMessages = pgTable("contact_messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
