import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const subjects = pgTable("subjects", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  nameBn: text("name_bn").notNull(),
  icon: text("icon").notNull(),
  gradient: text("gradient").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const chapters = pgTable(
  "chapters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    subjectSlugIdx: uniqueIndex("chapters_subject_slug_idx").on(table.subjectId, table.slug),
    subjectSortIdx: index("chapters_subject_sort_idx").on(table.subjectId, table.sortOrder),
  }),
);

export const questions = pgTable(
  "questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    chapterId: uuid("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    options: jsonb("options").$type<Record<string, string>>().notNull(),
    correctOption: text("correct_option").notNull(),
    explanation: text("explanation"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    chapterSortIdx: index("questions_chapter_sort_idx").on(table.chapterId, table.sortOrder),
    subjectChapterIdx: index("questions_subject_chapter_idx").on(table.subjectId, table.chapterId),
  }),
);

export const studySets = pgTable("study_sets", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  icon: text("icon").notNull(),
  gradient: text("gradient").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const studyChapters = pgTable(
  "study_chapters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studySetId: uuid("study_set_id")
      .notNull()
      .references(() => studySets.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => ({
    studySetSortIdx: index("study_chapters_set_sort_idx").on(table.studySetId, table.sortOrder),
  }),
);

export const studyTopics = pgTable(
  "study_topics",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studyChapterId: uuid("study_chapter_id")
      .notNull()
      .references(() => studyChapters.id, { onDelete: "cascade" }),
    topicName: text("topic_name").notNull(),
    explanation: text("explanation"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => ({
    studyChapterSortIdx: index("study_topics_chapter_sort_idx").on(
      table.studyChapterId,
      table.sortOrder,
    ),
  }),
);
