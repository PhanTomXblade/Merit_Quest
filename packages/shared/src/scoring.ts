export const NEGATIVE_MARK_PENALTY = 0.25;

export interface ScorableQuestion {
  correctOption: string;
}

export interface ExamScoreSummary {
  total: number;
  correct: number;
  wrong: number;
  unanswered: number;
  negativeMark: number;
  finalScore: number;
  scorePercent: number;
}

export function calculateExamScore(
  questions: ScorableQuestion[],
  answers: Record<number, string | null | undefined>,
  penaltyPerWrong = NEGATIVE_MARK_PENALTY,
): ExamScoreSummary {
  const total = questions.length;
  let correct = 0;
  let wrong = 0;
  let unanswered = 0;

  for (let i = 0; i < total; i++) {
    const selected = answers[i];
    if (!selected) {
      unanswered += 1;
    } else if (selected === questions[i].correctOption) {
      correct += 1;
    } else {
      wrong += 1;
    }
  }

  const effectivePenalty = Math.max(0, penaltyPerWrong);
  const negativeMark = Number((wrong * effectivePenalty).toFixed(2));
  const finalScore = Number(Math.max(0, correct - negativeMark).toFixed(2));
  const scorePercent = total > 0 ? Math.round((finalScore / total) * 100) : 0;

  return {
    total,
    correct,
    wrong,
    unanswered,
    negativeMark,
    finalScore,
    scorePercent,
  };
}

export function slugifyChapter(title: string): string {
  return encodeURIComponent(title.trim().toLowerCase().replace(/\s+/g, "-").slice(0, 80));
}

export function questionIdentityKey(
  subjectSlug: string,
  chapterTitle: string,
  text: string,
): string {
  return `${subjectSlug}::${chapterTitle}::${text}`;
}
