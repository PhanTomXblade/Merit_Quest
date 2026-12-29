"use client";

import { BookmarkButton } from "@/components/bookmark-button";
import { CircularScore } from "@/components/circular-score";
import { InlineTutorPanel } from "@/components/inline-tutor-panel";
import { apiFetch } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
  MinusCircle,
  RotateCw,
  Trophy,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

interface AttemptDetail {
  id: string;
  mode: string;
  subjectSlug: string;
  subjectName: string;
  chapterTitle: string;
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  negativeMark: number;
  finalScore: number;
  scorePercent: number;
  durationSec: number;
  answersJson: Array<{
    qIndex: number;
    selected: string | null;
    correct: string;
    timeSec?: number;
  }>;
  questionsSnapshotJson: Array<{
    text: string;
    options: Record<string, string>;
    correctOption: string;
    explanation?: string | null;
    subjectSlug?: string;
    subjectName?: string;
    chapterTitle?: string;
  }>;
}

export default function ResultDetailPage() {
  const params = useParams<{ id: string }>();

  const { data, isLoading, isError } = useQuery({
    queryKey: ["result", params.id],
    queryFn: () => apiFetch<{ result: AttemptDetail }>(`/api/exams/results/${params.id}`),
  });

  if (isLoading) {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--brand-cyan)]" />
      </div>
    );
  }

  if (isError || !data?.result) {
    return (
      <div className="glass rounded-2xl p-8 text-center">
        <p className="text-muted-foreground">Exam result not found.</p>
        <Link href="/dashboard" className="mt-3 inline-block text-sm text-[var(--brand-cyan)]">
          ← Back to dashboard
        </Link>
      </div>
    );
  }

  const r = data.result;
  const mm = String(Math.floor(r.durationSec / 60)).padStart(2, "0");
  const ss = String(r.durationSec % 60).padStart(2, "0");
  const grade =
    r.scorePercent >= 80
      ? "Excellent"
      : r.scorePercent >= 60
        ? "Good"
        : r.scorePercent >= 40
          ? "Keep going"
          : "Needs practice";

  return (
    <div className="space-y-8">
      <div className="glass-strong rounded-3xl p-5 text-center sm:p-8">
        <Trophy className="mx-auto h-10 w-10 text-[var(--brand-cyan)] glow-pulse" />
        <p className="mt-2 text-sm text-muted-foreground">
          {r.subjectName} · {r.chapterTitle}
        </p>

        <CircularScore score={r.scorePercent} />

        <p className="mt-2 text-lg font-medium">{grade}</p>

        <div className="mx-auto mt-6 grid max-w-3xl grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
          <Stat
            label="Total Questions"
            value={r.totalQuestions}
            icon={<HelpCircle className="h-4 w-4 text-[var(--brand-cyan)]" />}
          />
          <Stat
            label="Correct Answers"
            value={r.correctCount}
            icon={<CheckCircle2 className="h-4 w-4 text-emerald-400" />}
          />
          <Stat
            label="Wrong Answers"
            value={r.wrongCount}
            icon={<XCircle className="h-4 w-4 text-rose-400" />}
          />
          <Stat
            label="Unanswered"
            value={r.unansweredCount}
            icon={<MinusCircle className="h-4 w-4 text-amber-400" />}
          />
          <Stat
            label="Negative Mark"
            value={`-${r.negativeMark.toFixed(2)}`}
            icon={<XCircle className="h-4 w-4 text-rose-400" />}
          />
          <Stat
            label="Final Score"
            value={`${r.finalScore.toFixed(2)} / ${r.totalQuestions}`}
            icon={<Trophy className="h-4 w-4 text-[var(--brand-cyan)]" />}
          />
          <Stat
            label="Time Taken"
            value={`${mm}:${ss}`}
            icon={<Clock className="h-4 w-4 text-[var(--brand-cyan)]" />}
          />
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {r.mode === "random" ? (
            <Link
              href="/random-exam"
              className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 btn-gradient btn-gradient-hover"
            >
              <RotateCw className="h-4 w-4" /> New Random Exam
            </Link>
          ) : (
            <Link
              href={`/subjects/${r.subjectSlug}`}
              className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 btn-gradient btn-gradient-hover"
            >
              <RotateCw className="h-4 w-4" /> Practice Subject
            </Link>
          )}
          <Link
            href="/dashboard"
            className="glass inline-flex items-center gap-2 rounded-xl px-5 py-2.5"
          >
            Dashboard
          </Link>
          <Link
            href="/leaderboard"
            className="glass inline-flex items-center gap-2 rounded-xl px-5 py-2.5"
          >
            Leaderboard
          </Link>
        </div>
      </div>

      <div>
        <h2 className="mb-4 text-2xl font-bold">Review your answers</h2>
        <div className="space-y-4">
          {r.questionsSnapshotJson.map((q, i) => {
            const ans = r.answersJson[i];
            const sel = ans?.selected ?? null;
            const timeSec = ans?.timeSec ?? 0;
            const tmm = String(Math.floor(timeSec / 60)).padStart(2, "0");
            const tss = String(timeSec % 60).padStart(2, "0");
            const isCorrect = sel === q.correctOption;
            const qSubjectSlug = q.subjectSlug ?? r.subjectSlug;
            const qSubjectName = q.subjectName ?? r.subjectName;
            const qChapterTitle = q.chapterTitle ?? r.chapterTitle;

            return (
              <div key={`${q.text.slice(0, 24)}-${i}`} className="glass rounded-2xl p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  <div className="flex items-center justify-between gap-2 sm:contents">
                    <span
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold sm:mt-0.5 sm:h-6 sm:w-6 ${
                        isCorrect
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-rose-500/20 text-rose-300"
                      }`}
                    >
                      {i + 1}
                    </span>
                    <div className="flex items-center gap-2 sm:order-3">
                      <span
                        className="glass inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs text-muted-foreground"
                        title="Time spent on this question"
                      >
                        <Clock className="h-3 w-3 text-[var(--brand-cyan)]" /> {tmm}:{tss}
                      </span>
                      <BookmarkButton
                        question={{
                          subjectSlug: qSubjectSlug,
                          subjectName: qSubjectName,
                          chapterTitle: qChapterTitle,
                          text: q.text,
                          options: q.options,
                          correctOption: q.correctOption,
                          explanation: q.explanation,
                        }}
                      />
                    </div>
                  </div>
                  <div className="min-w-0 flex-1 sm:order-2">
                    <div className="min-w-0 break-words font-medium leading-relaxed">{q.text}</div>

                    <div className="mt-3 grid gap-1.5">
                      {Object.entries(q.options).map(([k, v]) => {
                        const isAnswer = k === q.correctOption;
                        const isSelected = k === sel;
                        let cls = "border-white/10 bg-white/5";
                        if (isAnswer) cls = "border-emerald-500/50 bg-emerald-500/10";
                        else if (isSelected) cls = "border-rose-500/50 bg-rose-500/10";

                        return (
                          <div
                            key={k}
                            className={`flex items-start gap-3 rounded-lg border px-3 py-2 text-sm ${cls}`}
                          >
                            <span className="shrink-0 font-semibold uppercase">{k}.</span>
                            <span className="min-w-0 flex-1 break-words">{v}</span>
                            {isAnswer && (
                              <span className="shrink-0 text-xs text-emerald-300">Correct</span>
                            )}
                            {isSelected && !isAnswer && (
                              <span className="shrink-0 text-xs text-rose-300">Your answer</span>
                            )}
                          </div>
                        );
                      })}
                      {!sel && (
                        <div className="text-xs text-muted-foreground">
                          You did not answer this question.
                        </div>
                      )}
                    </div>

                    {q.explanation && (
                      <div className="mt-3 break-words rounded-xl border border-[var(--brand-cyan)]/30 bg-[var(--brand-cyan)]/10 p-3 text-sm leading-relaxed">
                        <span className="font-semibold text-[var(--brand-cyan)]">
                          Explanation:{" "}
                        </span>
                        {q.explanation}
                      </div>
                    )}

                    <div className="mt-3">
                      <InlineTutorPanel
                        question={q}
                        subjectName={qSubjectName}
                        chapterTitle={qChapterTitle}
                        selected={sel}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
}) {
  return (
    <div className="glass rounded-xl p-3">
      <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        {icon}
        {label}
      </div>
      <div className="mt-1 text-lg font-bold sm:text-xl">{value}</div>
    </div>
  );
}
