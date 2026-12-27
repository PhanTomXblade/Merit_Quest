import type { ExamQuestionSnapshot } from "@meritquest/shared";
import { create } from "zustand";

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

export const useExamStore = create<ExamStoreState>((set, get) => ({
  phase: "setup",
  questions: [],
  answers: {},
  current: 0,
  secondsLeft: 0,
  totalSeconds: 0,
  negativeMarkPerWrong: 0.25,
  questionTimes: {},
  lastAttemptId: null,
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
    }),
}));
