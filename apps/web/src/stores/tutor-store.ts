import type { AiTutorQuestionContext } from "@meritquest/shared";
import { create } from "zustand";

interface TutorStoreState {
  pendingContext: AiTutorQuestionContext | null;
  setPendingContext: (ctx: AiTutorQuestionContext) => void;
  consumePendingContext: () => AiTutorQuestionContext | null;
}

export const useTutorStore = create<TutorStoreState>((set, get) => ({
  pendingContext: null,
  setPendingContext: (ctx) => set({ pendingContext: ctx }),
  consumePendingContext: () => {
    const current = get().pendingContext;
    if (current) {
      set({ pendingContext: null });
    }
    return current;
  },
}));
