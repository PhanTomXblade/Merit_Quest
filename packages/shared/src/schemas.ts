import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  rememberMe: z.boolean().optional().default(true),
});

export const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
});

export const updateProfileSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(80),
});

export const randomExamRequestSchema = z.object({
  subjectSlugs: z.array(z.string().min(1)).min(1, "Select at least one subject"),
  chapterIds: z.array(z.string().uuid()).optional().default([]),
  count: z.number().int().min(1).max(500),
  minutes: z.number().int().min(1).max(300),
});

export const examQuestionSnapshotSchema = z.object({
  text: z.string().min(1),
  options: z.record(z.string()),
  correctOption: z.string().min(1),
  explanation: z.string().optional().nullable(),
  subjectSlug: z.string().optional(),
  subjectName: z.string().optional(),
  chapterTitle: z.string().optional(),
});

export const examAnswerItemSchema = z.object({
  qIndex: z.number().int().min(0),
  selected: z.string().nullable(),
  correct: z.string().min(1),
  timeSec: z.number().int().min(0).optional().default(0),
});

export const submitExamSchema = z.object({
  idempotencyKey: z.string().min(8).max(128).optional(),
  mode: z.enum(["chapter", "random", "live_daily", "live_weekly"]).default("chapter"),
  subjectSlug: z.string().min(1),
  subjectName: z.string().min(1),
  chapterTitle: z.string().min(1),
  durationSec: z.number().int().min(0),
  negativeMarkPerWrong: z.number().min(0).max(5).optional().default(0.25),
  answers: z.array(examAnswerItemSchema),
  questions: z.array(examQuestionSnapshotSchema).min(1),
});

export const toggleBookmarkSchema = z.object({
  subjectSlug: z.string().min(1),
  subjectName: z.string().min(1),
  chapterTitle: z.string().min(1),
  text: z.string().min(1),
  options: z.record(z.string()),
  correctOption: z.string().min(1),
  explanation: z.string().optional().nullable(),
});

export const chatMessageSchema = z.object({
  role: z.enum(["system", "user", "assistant"]),
  content: z.string().min(1).max(8000),
});

export const aiTutorChatSchema = z.object({
  sessionId: z.string().uuid().optional(),
  messages: z.array(chatMessageSchema).min(1).max(50),
  questionContext: z
    .object({
      text: z.string(),
      options: z.record(z.string()),
      correct: z.string(),
      selected: z.string().optional(),
      explanation: z.string().optional(),
      subjectName: z.string().optional(),
      chapterTitle: z.string().optional(),
    })
    .optional(),
});

export const contactMessageSchema = z.object({
  name: z.string().min(2, "Name is required").max(100),
  email: z.string().email("Valid email is required"),
  subject: z.string().min(2, "Subject is required").max(150),
  message: z.string().min(10, "Message must be at least 10 characters").max(3000),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type RandomExamRequest = z.infer<typeof randomExamRequestSchema>;
export type ExamQuestionSnapshot = z.infer<typeof examQuestionSnapshotSchema>;
export type ExamAnswerItem = z.infer<typeof examAnswerItemSchema>;
export type SubmitExamInput = z.infer<typeof submitExamSchema>;
export type ToggleBookmarkInput = z.infer<typeof toggleBookmarkSchema>;
export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type AiTutorChatInput = z.infer<typeof aiTutorChatSchema>;
export type ContactMessageInput = z.infer<typeof contactMessageSchema>;
