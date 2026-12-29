"use client";

import { AnimatedCounter } from "@/components/features/landing/animated-counter";
import { apiFetch } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Play } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

interface SubjectDetailResponse {
  subject: {
    slug: string;
    name: string;
    nameBn: string;
    icon: string;
    gradient: string;
  };
  chapters: Array<{
    id: string;
    slug: string;
    title: string;
    description: string | null;
    questionCount: number;
  }>;
}

export default function SubjectDetailPage() {
  const params = useParams<{ subject: string }>();
  const subjectSlug = params.subject;

  const { data, isLoading, isError } = useQuery({
    queryKey: ["subject", subjectSlug],
    queryFn: () => apiFetch<SubjectDetailResponse>(`/api/subjects/${subjectSlug}`),
  });

  if (isLoading) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--brand-cyan)]" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="glass rounded-2xl p-8 text-center">
        <p className="text-muted-foreground">Subject not found.</p>
        <Link href="/subjects" className="mt-3 inline-block text-sm text-[var(--brand-cyan)]">
          ← Back to subjects
        </Link>
      </div>
    );
  }

  const { subject, chapters } = data;

  return (
    <div className="space-y-6">
      <Link
        href="/subjects"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> All subjects
      </Link>

      <div className="glass-strong rounded-3xl p-5 sm:p-8">
        <div className="flex items-center gap-4">
          <div
            className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${subject.gradient} text-3xl sm:h-16 sm:w-16 sm:text-4xl`}
          >
            {subject.icon}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm text-muted-foreground">{subject.nameBn}</div>
            <h1 className="break-words text-2xl font-bold sm:text-3xl">{subject.name}</h1>
            <p className="text-sm text-muted-foreground">
              <AnimatedCounter target={chapters.length} duration={0.9} startOnView /> chapters
              available
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {chapters.map((c, i) => (
          <Link
            key={c.id}
            href={`/exam/${subject.slug}/${c.slug}`}
            className="glass-glow glass-glow-hover group rounded-2xl p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-xs text-muted-foreground">Chapter {i + 1}</div>
                <h3 className="font-display text-lg font-semibold leading-snug">{c.title}</h3>
                {c.description && (
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{c.description}</p>
                )}
                <div className="mt-3 text-xs text-muted-foreground">
                  <AnimatedCounter target={c.questionCount} duration={1.1} startOnView /> questions
                </div>
              </div>
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl btn-gradient transition group-hover:scale-110">
                <Play className="h-4 w-4" />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
