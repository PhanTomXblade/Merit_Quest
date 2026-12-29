"use client";

import { BookmarkButton } from "@/components/bookmark-button";
import { apiFetch } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import {
  chapterDraftKey,
  clearChapterDraft,
  createIdempotencyKey,
  loadChapterDraft,
  saveChapterDraft,
} from "@/lib/exam-draft";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Clock, Loader2, Lock } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

interface ChapterExamData {
  subject: { slug: string; name: string };
  chapter: { id: string; slug: string; title: string };
  questions: Array<{
    id: string;
    text: string;
    options: Record<string, string>;
    correctOption: string;
    explanation: string | null;
  }>;
}

export default function ChapterExamPage() {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-[40vh] place-items-center">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--brand-cyan)]" />
        </div>
      }
    >
      <ChapterExamInner />
    </Suspense>
  );
}

function ChapterExamInner() {
  const params = useParams<{ subject: string; chapter: string }>();
  const searchParams = useSearchParams();
  const rawMode = searchParams.get("mode");
  const examMode = rawMode === "live_daily" || rawMode === "live_weekly" ? rawMode : "chapter";
  const router = useRouter();
  const { data: session, isPending } = useSession();

  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [seconds, setSeconds] = useState(0);
  const [perQ, setPerQ] = useState<Record<number, number>>({});
  const lastAnswerSecRef = useRef(0);
  const idempotencyKeyRef = useRef<string>(createIdempotencyKey());
  const draftRestoredRef = useRef(false);
  const draftKey = session?.user
    ? chapterDraftKey(session.user.id, params.subject, params.chapter, examMode)
    : null;

  useEffect(() => {
    if (!isPending && !session?.user) {
      router.push("/login");
    }
  }, [isPending, session, router]);

  const { data, isLoading } = useQuery({
    queryKey: ["chapter-exam", params.subject, params.chapter],
    queryFn: () =>
      apiFetch<ChapterExamData>(`/api/subjects/${params.subject}/chapters/${params.chapter}`),
    enabled: !!session?.user,
  });

  useEffect(() => {
    if (!draftKey || !data || draftRestoredRef.current) return;
    draftRestoredRef.current = true;
    const saved = loadChapterDraft(draftKey);
    if (!saved) return;

    setAnswers(saved.answers);
    setSeconds(saved.seconds);
    setPerQ(saved.perQ);
    lastAnswerSecRef.current = saved.seconds;
    idempotencyKeyRef.current = saved.idempotencyKey;
    if (Object.keys(saved.answers).length > 0 || saved.seconds > 0) {
      toast.info("Restored your saved exam progress.");
    }
  }, [draftKey, data]);

  useEffect(() => {
    if (!data) return;
    const t = setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(t);
  }, [data]);

  useEffect(() => {
    if (!draftKey || !data || !draftRestoredRef.current) return;
    saveChapterDraft(draftKey, {
      answers,
      seconds,
      perQ,
      idempotencyKey: idempotencyKeyRef.current,
      updatedAt: Date.now(),
    });
  }, [draftKey, data, answers, perQ, seconds]);

  useEffect(() => {
    if (!draftKey || !data) return;
    const persistDraft = () => {
      if (!draftRestoredRef.current) return;
      saveChapterDraft(draftKey, {
        answers,
        seconds,
        perQ,
        idempotencyKey: idempotencyKeyRef.current,
        updatedAt: Date.now(),
      });
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        persistDraft();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [draftKey, data, answers, perQ, seconds]);

  const handleSelectOption = (qIndex: number, optionKey: string) => {
    if (answers[qIndex] !== undefined) return;
    setAnswers((prev) => (prev[qIndex] !== undefined ? prev : { ...prev, [qIndex]: optionKey }));
    const delta = Math.max(1, seconds - lastAnswerSecRef.current);
    setPerQ((prev) => (prev[qIndex] !== undefined ? prev : { ...prev, [qIndex]: delta }));
    lastAnswerSecRef.current = seconds;
  };

  const scrollToQuestion = (index: number) => {
    document.getElementById(`question-${index}`)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!data) throw new Error("No exam data");
      return apiFetch<{ attempt: { id: string } }>("/api/exams/submit", {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKeyRef.current },
        body: JSON.stringify({
          idempotencyKey: idempotencyKeyRef.current,
          mode: examMode,
          subjectSlug: data.subject.slug,
          subjectName: data.subject.name,
          chapterTitle: data.chapter.title,
          durationSec: seconds,
          answers: data.questions.map((q, i) => ({
            qIndex: i,
            selected: answers[i] ?? null,
            correct: q.correctOption,
            timeSec: perQ[i] ?? 0,
          })),
          questions: data.questions.map((q) => ({
            text: q.text,
            options: q.options,
            correctOption: q.correctOption,
            explanation: q.explanation,
          })),
        }),
      });
    },
    onSuccess: (res) => {
      if (draftKey) {
        clearChapterDraft(draftKey);
      }
      toast.success("Exam submitted!");
      router.push(`/result/${res.attempt.id}`);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Failed to submit exam");
    },
  });

  useEffect(() => {
    if (Object.keys(answers).length === 0 || submitMutation.isPending) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (draftKey && draftRestoredRef.current) {
        saveChapterDraft(draftKey, {
          answers,
          seconds,
          perQ,
          idempotencyKey: idempotencyKeyRef.current,
          updatedAt: Date.now(),
        });
      }
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [answers, perQ, seconds, draftKey, submitMutation.isPending]);

  if (isPending || isLoading || !session?.user) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--brand-cyan)]" />
      </div>
    );
  }

  if (!data || data.questions.length === 0) {
    return (
      <div className="glass rounded-2xl p-8 text-center">
        <p className="text-muted-foreground">No questions found for this chapter.</p>
        <Link
          href={`/subjects/${params.subject}`}
          className="mt-3 inline-block text-sm text-[var(--brand-cyan)]"
        >
          ← Back to chapters
        </Link>
      </div>
    );
  }

  const { subject, chapter, questions } = data;
  const total = questions.length;
  const answeredCount = Object.keys(answers).length;
  const progress = Math.round((answeredCount / total) * 100);
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <div className="space-y-5">
      <Link
        href={`/subjects/${subject.slug}`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to chapters
      </Link>

      <div className="sticky top-[4.75rem] z-30 rounded-2xl border border-[var(--border)] bg-[var(--popover)] p-4 shadow-xl sm:top-24 sm:rounded-3xl sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>{subject.name}</span>
              {examMode !== "chapter" && (
                <span className="rounded-full bg-[var(--brand-cyan)]/20 px-2.5 py-0.5 text-[11px] font-medium text-[var(--brand-cyan)]">
                  {examMode === "live_daily" ? "Daily Challenge" : "Weekly Mega Exam"}
                </span>
              )}
            </div>
            <h1 className="break-words text-lg font-bold sm:text-2xl">{chapter.title}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden sm:inline-flex items-center rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
              Auto-saved
            </span>
            <div className="glass inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm">
              <Clock className="h-4 w-4 text-[var(--brand-cyan)]" /> {mm}:{ss}
            </div>
            <button
              type="button"
              disabled={submitMutation.isPending}
              onClick={() => submitMutation.mutate()}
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
        <div className="mt-4">
          <div className="mb-1 flex justify-between text-xs text-muted-foreground">
            <span>{total} Questions</span>
            <span>
              {answeredCount}/{total} answered · {progress}%
            </span>
          </div>
          <div className="shimmer-bar shimmer-bar-after h-2.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${progress}%`,
                background:
                  "linear-gradient(90deg, var(--brand-cyan), var(--brand-blue), var(--brand-purple))",
                boxShadow: "0 0 18px oklch(0.65 0.22 280 / 60%)",
              }}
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
              id={`question-${qIndex}`}
              className="glass scroll-mt-56 rounded-2xl p-4 sm:scroll-mt-64 sm:p-6"
            >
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
                        subjectSlug: subject.slug,
                        subjectName: subject.name,
                        chapterTitle: chapter.title,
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
          onClick={() => submitMutation.mutate()}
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
