"use client";

import { AnimatedCounter } from "@/components/features/landing/animated-counter";
import { apiFetch } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, GraduationCap, Loader2 } from "lucide-react";
import Link from "next/link";

interface SubjectRow {
  slug: string;
  name: string;
  nameBn: string;
  icon: string;
  gradient: string;
  chapterCount: number;
  questionCount: number;
}

const QUESTION_SET_SLUGS = new Set(["medical", "dhaka-university", "rajshahi-university"]);

export default function SubjectsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["subjects"],
    queryFn: () => apiFetch<{ subjects: SubjectRow[] }>("/api/subjects"),
  });

  const allItems = data?.subjects ?? [];
  const coreSubjects = allItems.filter((s) => !QUESTION_SET_SLUGS.has(s.slug));
  const questionSets = allItems.filter((s) => QUESTION_SET_SLUGS.has(s.slug));

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl font-bold">All Subjects &amp; Question Sets</h1>
        <p className="mt-1 text-muted-foreground">
          Choose a core subject or an admission question bank to start practicing.
        </p>
      </div>

      {isLoading ? (
        <div className="grid min-h-[30vh] place-items-center">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--brand-cyan)]" />
        </div>
      ) : (
        <div className="space-y-10">
          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl btn-gradient">
                <BookOpen className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-xl font-bold">1. Subjects</h2>
                <p className="text-xs text-muted-foreground">
                  Chapter-wise MCQs for Physics, Chemistry, and Math
                </p>
              </div>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {coreSubjects.map((s) => (
                <SubjectCard key={s.slug} item={s} />
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl btn-gradient">
                <GraduationCap className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-xl font-bold">2. Question Sets</h2>
                <p className="text-xs text-muted-foreground">
                  Previous admission banks for Medical, Dhaka University, and Rajshahi University
                </p>
              </div>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {questionSets.map((s) => (
                <SubjectCard key={s.slug} item={s} />
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function SubjectCard({ item: s }: { item: SubjectRow }) {
  return (
    <Link
      href={`/subjects/${s.slug}`}
      className="glass-glow glass-glow-hover group rounded-2xl p-6"
    >
      <div
        className={`mb-4 grid h-14 w-14 place-items-center rounded-xl bg-gradient-to-br ${s.gradient} text-3xl`}
      >
        {s.icon}
      </div>
      <div className="text-xs text-muted-foreground">{s.nameBn}</div>
      <h3 className="text-xl font-semibold">{s.name}</h3>
      <div className="mt-3 flex gap-3 text-xs text-muted-foreground">
        <span>
          <AnimatedCounter target={s.chapterCount} duration={0.9} startOnView />{" "}
          {s.chapterCount === 1 ? "chapter" : "chapters"}
        </span>
        <span>·</span>
        <span>
          <AnimatedCounter target={s.questionCount} duration={1.3} startOnView /> questions
        </span>
      </div>
    </Link>
  );
}
