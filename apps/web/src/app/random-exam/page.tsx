"use client";

import { BookmarkButton } from "@/components/bookmark-button";
import { apiFetch } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { type RandomPickedQuestion, useExamStore } from "@/stores/exam-store";
import { useMutation, useQueries, useQuery } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Clock, Loader2, Lock, Shuffle, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

interface SubjectRow {
  slug: string;
  name: string;
  icon: string;
  gradient: string;
  chapterCount: number;
  questionCount: number;
}

interface ChapterRow {
  id: string;
  slug: string;
  title: string;
  questionCount: number;
}

const QUESTION_PRESETS = [10, 20, 30, 50, 100];
const TIME_PRESETS = [10, 20, 30, 60];
const PENALTY_PRESETS = [
  { value: 0, label: "0 (None)" },
  { value: 0.25, label: "-0.25 (Default)" },
  { value: 0.5, label: "-0.5" },
  { value: 1, label: "-1" },
];

const DEFAULT_QUESTION_COUNT = 20;
const DEFAULT_EXAM_MINUTES = 20;
const DEFAULT_PENALTY_PER_WRONG = 0.25;

export default function RandomExamPage() {
  const { data: session, isPending } = useSession();
  const router = useRouter();

  const phase = useExamStore((s) => s.phase);
  const questions = useExamStore((s) => s.questions);
  const answers = useExamStore((s) => s.answers);
  const secondsLeft = useExamStore((s) => s.secondsLeft);
  const totalSeconds = useExamStore((s) => s.totalSeconds);
  const negativeMarkPerWrong = useExamStore((s) => s.negativeMarkPerWrong);
  const questionTimes = useExamStore((s) => s.questionTimes);
  const idempotencyKey = useExamStore((s) => s.idempotencyKey);
  const startExam = useExamStore((s) => s.startExam);
  const setAnswer = useExamStore((s) => s.setAnswer);
  const tickSecond = useExamStore((s) => s.tickSecond);
  const addQuestionTime = useExamStore((s) => s.addQuestionTime);
  const reset = useExamStore((s) => s.reset);

  const [selectedSubjects, setSelectedSubjects] = useState<Record<string, boolean>>({});
  const [selectedChapters, setSelectedChapters] = useState<Record<string, boolean>>({});
  const [countInput, setCountInput] = useState("");
  const [minutesInput, setMinutesInput] = useState("");
  const [penaltyInput, setPenaltyInput] = useState("");

  const parsedCount = Number(countInput);
  const effectiveCount =
    countInput.trim() !== "" && Number.isFinite(parsedCount) && parsedCount >= 1
      ? Math.min(500, Math.floor(parsedCount))
      : DEFAULT_QUESTION_COUNT;

  const parsedMinutes = Number(minutesInput);
  const effectiveMinutes =
    minutesInput.trim() !== "" && Number.isFinite(parsedMinutes) && parsedMinutes >= 1
      ? Math.min(300, Math.floor(parsedMinutes))
      : DEFAULT_EXAM_MINUTES;

  const parsedPenalty = Number(penaltyInput);
  const effectivePenalty =
    penaltyInput.trim() !== "" && Number.isFinite(parsedPenalty) && parsedPenalty >= 0
      ? Math.min(5, Number(parsedPenalty.toFixed(2)))
      : DEFAULT_PENALTY_PER_WRONG;

  const questionStartRef = useRef<number>(Date.now());
  const submittedRef = useRef(false);

  useEffect(() => {
    if (!isPending && !session?.user) {
      router.push("/login");
    }
  }, [isPending, session, router]);

  const { data: subjectsData, isLoading: loadingSubjects } = useQuery({
    queryKey: ["subjects"],
    queryFn: () => apiFetch<{ subjects: SubjectRow[] }>("/api/subjects"),
  });

  const subjects = subjectsData?.subjects ?? [];
  const activeSubjectSlugs = subjects.filter((s) => selectedSubjects[s.slug]).map((s) => s.slug);

  const chapterQueries = useQueries({
    queries: activeSubjectSlugs.map((slug) => ({
      queryKey: ["subject", slug],
      queryFn: () => apiFetch<{ chapters: ChapterRow[] }>(`/api/subjects/${slug}`),
    })),
  });

  const startMutation = useMutation({
    mutationFn: () => {
      const chapterIds = Object.entries(selectedChapters)
        .filter(([, on]) => on)
        .map(([id]) => id);
      return apiFetch<{ poolSize: number; questions: RandomPickedQuestion[] }>(
        "/api/exams/random",
        {
          method: "POST",
          body: JSON.stringify({
            subjectSlugs: activeSubjectSlugs,
            chapterIds,
            count: effectiveCount,
            minutes: effectiveMinutes,
          }),
        },
      );
    },
    onSuccess: (res) => {
      submittedRef.current = false;
      questionStartRef.current = Date.now();
      startExam(res.questions, effectiveMinutes, effectivePenalty);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Could not start random exam");
    },
  });

  const submitMutation = useMutation({
    mutationFn: async (durationSec: number) => {
      return apiFetch<{ attempt: { id: string } }>("/api/exams/submit", {
        method: "POST",
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
        body: JSON.stringify({
          idempotencyKey: idempotencyKey ?? undefined,
          mode: "random",
          subjectSlug: "random",
          subjectName: "Random Exam",
          chapterTitle: "Mixed Chapters",
          durationSec,
          negativeMarkPerWrong,
          answers: questions.map((q, i) => ({
            qIndex: i,
            selected: answers[i] ?? null,
            correct: q.correctOption,
            timeSec: questionTimes[i] ?? 0,
          })),
          questions: questions.map((q) => ({
            text: q.text,
            options: q.options,
            correctOption: q.correctOption,
            explanation: q.explanation,
            subjectSlug: q.subjectSlug,
            subjectName: q.subjectName,
            chapterTitle: q.chapterTitle,
          })),
        }),
      });
    },
    onSuccess: (res) => {
      reset();
      toast.success("Random exam submitted!");
      router.push(`/result/${res.attempt.id}`);
    },
    onError: (err) => {
      submittedRef.current = false;
      toast.error(err instanceof Error ? err.message : "Failed to submit exam");
    },
  });

  const handleExamSubmit = useCallback(
    (timeUsed: number) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      submitMutation.mutate(Math.max(1, timeUsed));
    },
    [submitMutation],
  );

  useEffect(() => {
    if (phase !== "exam") return;
    const t = setInterval(() => {
      const remaining = tickSecond();
      if (remaining <= 0) {
        clearInterval(t);
        handleExamSubmit(totalSeconds);
      }
    }, 1000);
    return () => clearInterval(t);
  }, [phase, tickSecond, totalSeconds, handleExamSubmit]);

  useEffect(() => {
    if (phase !== "exam" || submitMutation.isPending) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [phase, submitMutation.isPending]);

  if (isPending || loadingSubjects || !session?.user) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--brand-cyan)]" />
      </div>
    );
  }

  if (phase === "exam" && questions.length > 0) {
    const total = questions.length;
    const answeredCount = Object.keys(answers).length;
    const progress = Math.round((answeredCount / total) * 100);
    const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
    const ss = String(secondsLeft % 60).padStart(2, "0");
    const timePct = totalSeconds
      ? Math.max(0, Math.min(100, (secondsLeft / totalSeconds) * 100))
      : 0;
    const lowTime = secondsLeft <= 30;

    const handleSelectOption = (qIndex: number, optionKey: string) => {
      if (answers[qIndex] !== undefined) return;
      setAnswer(qIndex, optionKey);
      const elapsed = Math.max(1, Math.floor((Date.now() - questionStartRef.current) / 1000));
      addQuestionTime(qIndex, elapsed);
      questionStartRef.current = Date.now();
    };

    const scrollToQuestion = (index: number) => {
      document.getElementById(`random-question-${index}`)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    };

    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => {
            if (window.confirm("Exit the exam? Your progress will be lost.")) {
              reset();
            }
          }}
          className="glass inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm hover:bg-white/10 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" /> Exit Exam
        </button>

        <div className="sticky top-[4.75rem] z-30 rounded-2xl border border-[var(--border)] bg-[var(--popover)] p-4 shadow-xl sm:top-24 sm:rounded-3xl sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-xs text-muted-foreground">
                Random Exam ·{" "}
                {negativeMarkPerWrong > 0
                  ? `-${negativeMarkPerWrong} per wrong answer`
                  : "No negative marking"}
              </div>
              <h1 className="break-words text-lg font-bold sm:text-2xl">Random Exam</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="hidden sm:inline-flex items-center rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                Auto-saved
              </span>
              <div
                className={`glass inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm ${
                  lowTime ? "text-rose-300" : ""
                }`}
              >
                <Clock
                  className={`h-4 w-4 ${lowTime ? "text-rose-400" : "text-[var(--brand-cyan)]"}`}
                />{" "}
                {mm}:{ss}
              </div>
              <button
                type="button"
                disabled={submitMutation.isPending}
                onClick={() => handleExamSubmit(totalSeconds - secondsLeft)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium btn-gradient btn-gradient-hover cursor-pointer disabled:opacity-50 sm:min-h-0"
              >
                {submitMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Submit
              </button>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{total} Questions</span>
              <span>
                {answeredCount}/{total} answered · {progress}%
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${progress}%`,
                  background:
                    "linear-gradient(90deg, var(--brand-cyan), var(--brand-blue), var(--brand-purple))",
                }}
              />
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  lowTime ? "bg-rose-500" : "bg-[var(--brand-cyan)]"
                }`}
                style={{ width: `${timePct}%` }}
              />
            </div>
          </div>
          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
            {questions.map((item, i) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToQuestion(i)}
                className={`h-9 w-9 shrink-0 rounded-lg text-xs font-medium transition cursor-pointer sm:h-8 sm:w-8 ${
                  answers[i] !== undefined
                    ? "border border-[var(--brand-cyan)]/40 bg-[var(--brand-cyan)]/30 text-white"
                    : "bg-white/5 text-muted-foreground hover:bg-white/10"
                }`}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {questions.map((q, qIndex) => {
            const selectedOption = answers[qIndex];
            const isLocked = selectedOption !== undefined;
            const optionKeys = Object.keys(q.options);

            return (
              <div
                key={q.id}
                id={`random-question-${qIndex}`}
                className="glass scroll-mt-60 rounded-2xl p-4 sm:scroll-mt-72 sm:p-6"
              >
                <div className="mb-2 text-xs text-muted-foreground">
                  {q.subjectName} · {q.chapterTitle}
                </div>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  <div className="flex items-center justify-between gap-2 sm:contents">
                    <span className="inline-flex shrink-0 items-center rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold text-[var(--brand-cyan)] sm:mt-0.5">
                      Q{qIndex + 1}
                    </span>
                    <div className="flex items-center gap-2 sm:order-3">
                      {isLocked && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--brand-cyan)]/15 px-2.5 py-1 text-xs font-medium text-[var(--brand-cyan)]">
                          <Lock className="h-3 w-3" /> Locked
                        </span>
                      )}
                      <BookmarkButton
                        question={{
                          subjectSlug: q.subjectSlug,
                          subjectName: q.subjectName,
                          chapterTitle: q.chapterTitle,
                          text: q.text,
                          options: q.options,
                          correctOption: q.correctOption,
                          explanation: q.explanation,
                        }}
                      />
                    </div>
                  </div>
                  <div className="min-w-0 flex-1 break-words text-base font-medium leading-relaxed sm:order-2 sm:text-lg">
                    {q.text}
                  </div>
                </div>
                <div className="mt-5 grid gap-2.5">
                  {optionKeys.map((k) => {
                    const selected = selectedOption === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        disabled={isLocked}
                        onClick={() => handleSelectOption(qIndex, k)}
                        className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-left transition ${
                          selected
                            ? "cursor-default border-[var(--brand-cyan)] bg-white/10"
                            : isLocked
                              ? "cursor-not-allowed border-white/10 bg-white/5 opacity-50"
                              : "cursor-pointer border-white/10 bg-white/5 hover:bg-white/10"
                        }`}
                      >
                        <span
                          className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold ${
                            selected ? "btn-gradient" : "bg-white/10"
                          }`}
                        >
                          {k.toUpperCase()}
                        </span>
                        <span className="min-w-0 break-words leading-relaxed">{q.options[k]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="glass flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
          <p className="text-sm text-muted-foreground">
            {answeredCount} of {total} questions answered
          </p>
          <button
            type="button"
            disabled={submitMutation.isPending}
            onClick={() => handleExamSubmit(totalSeconds - secondsLeft)}
            className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 btn-gradient btn-gradient-hover cursor-pointer disabled:opacity-50"
          >
            {submitMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            Submit exam
          </button>
        </div>
      </div>
    );
  }

  const allSubjectsOn = subjects.length > 0 && subjects.every((s) => selectedSubjects[s.slug]);

  return (
    <div className="space-y-6">
      <div className="glass-strong rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl btn-gradient">
            <Shuffle className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">Random Exam</h1>
            <p className="text-sm text-muted-foreground">
              Build a custom mock from any subjects and chapters.
            </p>
          </div>
        </div>
      </div>

      <section className="glass rounded-2xl p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">1. Choose subjects</h2>
          <button
            type="button"
            onClick={() => {
              if (allSubjectsOn) {
                setSelectedSubjects({});
                setSelectedChapters({});
              } else {
                const next: Record<string, boolean> = {};
                for (const s of subjects) next[s.slug] = true;
                setSelectedSubjects(next);
              }
            }}
            className="min-h-11 rounded-lg px-3 py-1.5 text-xs glass hover:bg-white/10 cursor-pointer sm:min-h-0"
          >
            {allSubjectsOn ? "Clear all" : "Select all subjects"}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((s) => {
            const on = !!selectedSubjects[s.slug];
            return (
              <button
                key={s.slug}
                type="button"
                onClick={() =>
                  setSelectedSubjects((prev) => ({ ...prev, [s.slug]: !prev[s.slug] }))
                }
                className={`text-left rounded-2xl p-4 transition border cursor-pointer ${
                  on
                    ? "border-[var(--brand-cyan)] bg-white/10"
                    : "border-white/10 bg-white/5 hover:bg-white/10"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br ${s.gradient} text-xl`}
                  >
                    {s.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{s.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {s.chapterCount} chapters · {s.questionCount} Qs
                    </div>
                  </div>
                  <span
                    className={`grid h-5 w-5 place-items-center rounded-md border ${
                      on
                        ? "border-[var(--brand-cyan)] bg-[var(--brand-cyan)]/30"
                        : "border-white/20"
                    }`}
                  >
                    {on && <CheckCircle2 className="h-4 w-4 text-[var(--brand-cyan)]" />}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {activeSubjectSlugs.length > 0 && (
        <section className="glass rounded-2xl p-5">
          <h2 className="mb-3 text-lg font-semibold">
            2. Choose chapters{" "}
            <span className="text-xs text-muted-foreground">
              (leave empty for all chapters of a subject)
            </span>
          </h2>
          <div className="space-y-5">
            {activeSubjectSlugs.map((slug, idx) => {
              const subj = subjects.find((s) => s.slug === slug);
              const chList = chapterQueries[idx]?.data?.chapters ?? [];
              return (
                <div key={slug}>
                  <div className="mb-2 text-sm font-semibold">
                    {subj?.icon} {subj?.name}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {chList.map((c) => {
                      const on = !!selectedChapters[c.id];
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() =>
                            setSelectedChapters((prev) => ({ ...prev, [c.id]: !prev[c.id] }))
                          }
                          className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm transition cursor-pointer sm:min-h-0 ${
                            on
                              ? "border-[var(--brand-cyan)] bg-white/10"
                              : "border-white/10 bg-white/5 hover:bg-white/10"
                          }`}
                        >
                          <span className="min-w-0 flex-1 truncate">{c.title}</span>
                          <span className="text-[10px] text-muted-foreground">
                            {c.questionCount}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="glass rounded-2xl p-5">
          <h2 className="mb-3 text-lg font-semibold">3. Number of questions</h2>
          <div className="flex flex-wrap gap-2">
            {QUESTION_PRESETS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setCountInput(String(n))}
                className={`min-h-11 rounded-xl px-4 py-2 text-sm transition cursor-pointer sm:min-h-0 ${
                  effectiveCount === n ? "btn-gradient" : "glass hover:bg-white/10"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="mt-3">
            <label htmlFor="custom-question-count" className="text-xs text-muted-foreground">
              Custom (default: {DEFAULT_QUESTION_COUNT})
            </label>
            <input
              id="custom-question-count"
              type="number"
              min={1}
              max={500}
              placeholder={`Default: ${DEFAULT_QUESTION_COUNT}`}
              value={countInput}
              onChange={(e) => setCountInput(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-[var(--brand-cyan)]"
            />
          </div>
        </div>

        <div className="glass rounded-2xl p-5">
          <h2 className="mb-3 text-lg font-semibold">4. Exam time (minutes)</h2>
          <div className="flex flex-wrap gap-2">
            {TIME_PRESETS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setMinutesInput(String(n))}
                className={`min-h-11 rounded-xl px-4 py-2 text-sm transition cursor-pointer sm:min-h-0 ${
                  effectiveMinutes === n ? "btn-gradient" : "glass hover:bg-white/10"
                }`}
              >
                {n} min
              </button>
            ))}
          </div>
          <div className="mt-3">
            <label htmlFor="custom-exam-minutes" className="text-xs text-muted-foreground">
              Custom minutes (default: {DEFAULT_EXAM_MINUTES})
            </label>
            <input
              id="custom-exam-minutes"
              type="number"
              min={1}
              max={300}
              placeholder={`Default: ${DEFAULT_EXAM_MINUTES}`}
              value={minutesInput}
              onChange={(e) => setMinutesInput(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-[var(--brand-cyan)]"
            />
          </div>
        </div>

        <div className="glass rounded-2xl p-5">
          <h2 className="mb-3 text-lg font-semibold">5. Wrong answer deduction</h2>
          <div className="flex flex-wrap gap-2">
            {PENALTY_PRESETS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setPenaltyInput(String(p.value))}
                className={`min-h-11 rounded-xl px-3.5 py-2 text-sm transition cursor-pointer sm:min-h-0 ${
                  effectivePenalty === p.value ? "btn-gradient" : "glass hover:bg-white/10"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="mt-3">
            <label htmlFor="custom-wrong-penalty" className="text-xs text-muted-foreground">
              Custom marks deducted (default: {DEFAULT_PENALTY_PER_WRONG})
            </label>
            <input
              id="custom-wrong-penalty"
              type="number"
              min={0}
              max={5}
              step="0.05"
              placeholder={`Default: ${DEFAULT_PENALTY_PER_WRONG}`}
              value={penaltyInput}
              onChange={(e) => setPenaltyInput(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-[var(--brand-cyan)]"
            />
          </div>
        </div>
      </section>

      <div className="glass rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-muted-foreground">
          <Sparkles className="mr-1 inline h-4 w-4 text-[var(--brand-cyan)]" />
          Selected subjects:{" "}
          <span className="font-semibold text-foreground">{activeSubjectSlugs.length}</span> ·{" "}
          <span className="font-semibold text-foreground">{effectiveCount}</span> Qs ·{" "}
          <span className="font-semibold text-foreground">{effectiveMinutes}</span> min ·{" "}
          <span className="font-semibold text-foreground">
            {effectivePenalty > 0 ? `-${effectivePenalty} / wrong` : "No negative marking"}
          </span>
        </div>
        <button
          type="button"
          disabled={activeSubjectSlugs.length === 0 || startMutation.isPending}
          onClick={() => startMutation.mutate()}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 btn-gradient btn-gradient-hover disabled:opacity-50 cursor-pointer sm:w-auto"
        >
          {startMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Shuffle className="h-4 w-4" />
          )}
          Start Random Exam
        </button>
      </div>
    </div>
  );
}
