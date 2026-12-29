"use client";

import { apiFetch } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, BookOpen, ChevronRight, Loader2 } from "lucide-react";
import { useState } from "react";

interface StudySetSummary {
  id: string;
  slug: string;
  title: string;
  icon: string;
  gradient: string;
  chapterCount: number;
  topicCount: number;
}

interface StudySetDetail {
  set: StudySetSummary;
  chapters: Array<{
    id: string;
    title: string;
    topics: Array<{
      id: string;
      topicName: string;
      explanation: string | null;
    }>;
  }>;
}

export default function StudyNotesPage() {
  const [activeSlug, setActiveSlug] = useState<string | null>(null);
  const [openChapterIndex, setOpenChapterIndex] = useState<number | null>(null);

  const { data: setsData, isLoading: loadingSets } = useQuery({
    queryKey: ["study-sets"],
    queryFn: () => apiFetch<{ sets: StudySetSummary[] }>("/api/study"),
  });

  const { data: detailData, isLoading: loadingDetail } = useQuery({
    queryKey: ["study-set", activeSlug],
    queryFn: () => apiFetch<StudySetDetail>(`/api/study/${activeSlug}`),
    enabled: !!activeSlug,
  });

  const sets = setsData?.sets ?? [];

  if (loadingSets) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--brand-cyan)]" />
      </div>
    );
  }

  if (!activeSlug) {
    return (
      <div lang="bn" className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold">Study Notes</h1>
          <p className="mt-1 text-muted-foreground">
            Chapter-wise topics with detailed Bangla explanations.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {sets.map((s) => (
            <button
              key={s.slug}
              type="button"
              onClick={() => {
                setActiveSlug(s.slug);
                setOpenChapterIndex(null);
              }}
              className="glass-glow glass-glow-hover group flex items-center gap-3 rounded-2xl p-5 text-left cursor-pointer"
            >
              <div
                className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${s.gradient} text-2xl`}
              >
                {s.icon}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-lg font-semibold">{s.title}</h2>
                <p className="text-xs text-muted-foreground">
                  {s.chapterCount} chapters · {s.topicCount} topics
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const currentSet = detailData?.set;
  const chapters = detailData?.chapters ?? [];
  const selectedChapter = openChapterIndex !== null ? chapters[openChapterIndex] : null;

  return (
    <div lang="bn" className="space-y-8">
      <div className="flex flex-wrap gap-2">
        {sets.map((s) => {
          const active = s.slug === activeSlug;
          return (
            <button
              key={s.slug}
              type="button"
              onClick={() => {
                setActiveSlug(s.slug);
                setOpenChapterIndex(null);
              }}
              className={`min-h-10 rounded-full px-4 py-2 text-sm font-medium transition cursor-pointer sm:min-h-0 sm:py-1.5 ${
                active
                  ? `bg-gradient-to-r ${s.gradient} text-white`
                  : "glass text-muted-foreground hover:text-foreground"
              }`}
            >
              {s.title}
            </button>
          );
        })}
      </div>

      {loadingDetail || !currentSet ? (
        <div className="grid min-h-[30vh] place-items-center">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--brand-cyan)]" />
        </div>
      ) : (
        <>
          <div>
            <h1 className="text-3xl font-bold">{currentSet.title}</h1>
            <p className="mt-1 text-muted-foreground">
              Chapter-wise topics with detailed explanations.
            </p>
          </div>

          {selectedChapter ? (
            <div className="space-y-6">
              <button
                type="button"
                onClick={() => setOpenChapterIndex(null)}
                className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" /> All chapters
              </button>
              <div className="flex items-center gap-3">
                <div
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${currentSet.gradient}`}
                >
                  <BookOpen className="h-5 w-5 text-white" />
                </div>
                <h2 className="min-w-0 break-words text-xl font-bold leading-snug sm:text-2xl">
                  {selectedChapter.title}
                </h2>
              </div>
              <div className="space-y-4">
                {selectedChapter.topics.map((topic) => (
                  <div
                    key={topic.id}
                    className="glass rounded-2xl border border-border/50 p-4 sm:p-5"
                  >
                    <h3 className="break-words font-semibold text-[var(--brand-cyan)]">
                      {topic.topicName}
                    </h3>
                    {topic.explanation && (
                      <p className="mt-1.5 whitespace-pre-line break-words text-sm leading-relaxed text-muted-foreground">
                        {topic.explanation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {chapters.map((chapter, ci) => (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => setOpenChapterIndex(ci)}
                  className="glass-glow glass-glow-hover group flex items-center gap-3 rounded-2xl p-5 text-left cursor-pointer"
                >
                  <div
                    className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${currentSet.gradient}`}
                  >
                    <BookOpen className="h-5 w-5 text-white" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-lg font-semibold">{chapter.title}</h2>
                    <p className="text-xs text-muted-foreground">{chapter.topics.length} topics</p>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5" />
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
