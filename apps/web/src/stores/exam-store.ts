import { createIdempotencyKey } from "@/lib/exam-draft";
import type { ExamQuestionSnapshot } from "@meritquest/shared";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type RandomExamPhase = "setup" | "exam" | "result";

export interface RandomPickedQuestion extends ExamQuestionSnapshot {
  id: string;
  subjectName: string;
  subjectSlug: string;
  chapterTitle: string;
}

interface ExamStoreState {
  phase: RandomExamPhase;
  questions: RandomPickedQuestion[];
  answers: Record<number, string>;
  current: number;
  secondsLeft: number;
  totalSeconds: number;
  negativeMarkPerWrong: number;
  questionTimes: Record<number, number>;
  lastAttemptId: string | null;
  idempotencyKey: string | null;
  startedAt: number | null;
  startExam: (
    questions: RandomPickedQuestion[],
    minutes: number,
    negativeMarkPerWrong?: number,
  ) => void;
  setAnswer: (index: number, option: string) => void;
  setCurrent: (index: number) => void;
  tickSecond: () => number;
  addQuestionTime: (index: number, seconds: number) => void;
  finishExam: (attemptId: string | null) => void;
  reset: () => void;
}

export const useExamStore = create<ExamStoreState>()(
  persist(
    (set, get) => ({
      phase: "setup",
      questions: [],
      answers: {},
      current: 0,
      secondsLeft: 0,
      totalSeconds: 0,
      negativeMarkPerWrong: 0.25,
      questionTimes: {},
      lastAttemptId: null,
      idempotencyKey: null,
      startedAt: null,
      startExam: (questions, minutes, negativeMarkPerWrong = 0.25) =>
        set({
          phase: "exam",
          questions,
          answers: {},
          current: 0,
          secondsLeft: minutes * 60,
          totalSeconds: minutes * 60,
          negativeMarkPerWrong,
          questionTimes: {},
          lastAttemptId: null,
          idempotencyKey: createIdempotencyKey(),
          startedAt: Date.now(),
        }),
      setAnswer: (index, option) =>
        set((state) => {
          if (state.answers[index] !== undefined) return state;
          return { answers: { ...state.answers, [index]: option } };
        }),
      setCurrent: (index) => set({ current: index }),
      tickSecond: () => {
        const next = Math.max(0, get().secondsLeft - 1);
        set({ secondsLeft: next });
        return next;
      },
      addQuestionTime: (index, seconds) =>
        set((state) => ({
          questionTimes: {
            ...state.questionTimes,
            [index]: (state.questionTimes[index] ?? 0) + seconds,
          },
        })),
      finishExam: (attemptId) => set({ phase: "result", lastAttemptId: attemptId }),
      reset: () =>
        set({
          phase: "setup",
          questions: [],
          answers: {},
          current: 0,
          secondsLeft: 0,
          totalSeconds: 0,
          negativeMarkPerWrong: 0.25,
          questionTimes: {},
          lastAttemptId: null,
          idempotencyKey: null,
          startedAt: null,
        }),
    }),
    {
      name: "meritquest:random-exam-draft:v1",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        phase: s.phase,
        questions: s.questions,
        answers: s.answers,
        current: s.current,
        secondsLeft: s.secondsLeft,
        totalSeconds: s.totalSeconds,
        negativeMarkPerWrong: s.negativeMarkPerWrong,
        questionTimes: s.questionTimes,
        idempotencyKey: s.idempotencyKey,
        startedAt: s.startedAt,
      }),
    },
  ),
);
