export interface ChapterExamDraft {
  answers: Record<number, string>;
  seconds: number;
  perQ: Record<number, number>;
  idempotencyKey: string;
  updatedAt: number;
}

const DRAFT_TTL_MS = 24 * 60 * 60 * 1000;

export function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `mq-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function chapterDraftKey(
  userId: string,
  subject: string,
  chapter: string,
  mode: string,
): string {
  return `meritquest:chapter-exam-draft:v1:${userId}:${subject}:${chapter}:${mode}`;
}

export function loadChapterDraft(key: string): ChapterExamDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ChapterExamDraft>;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      typeof parsed.updatedAt !== "number" ||
      Date.now() - parsed.updatedAt > DRAFT_TTL_MS ||
      typeof parsed.idempotencyKey !== "string" ||
      parsed.idempotencyKey.length < 8
    ) {
      window.localStorage.removeItem(key);
      return null;
    }
    return {
      answers: parsed.answers && typeof parsed.answers === "object" ? parsed.answers : {},
      seconds: typeof parsed.seconds === "number" && parsed.seconds >= 0 ? parsed.seconds : 0,
      perQ: parsed.perQ && typeof parsed.perQ === "object" ? parsed.perQ : {},
      idempotencyKey: parsed.idempotencyKey,
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return null;
  }
}

export function saveChapterDraft(key: string, draft: ChapterExamDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // ignore storage quota or private mode errors
  }
}

export function clearChapterDraft(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}
