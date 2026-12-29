"use client";

import { AnimatedCounter } from "@/components/features/landing/animated-counter";
import { RotatingHeroHeadline } from "@/components/features/landing/rotating-hero-headline";
import { apiFetch } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowRight, BookOpen, Brain, Sparkles, Target, Trophy, Zap } from "lucide-react";
import Link from "next/link";

interface SubjectSummary {
  id: string;
  slug: string;
  name: string;
  nameBn: string;
  icon: string;
  gradient: string;
  chapterCount: number;
  questionCount: number;
}

export default function HomePage() {
  const { data: session } = useSession();
  const { data } = useQuery({
    queryKey: ["subjects"],
    queryFn: () => apiFetch<{ subjects: SubjectSummary[] }>("/api/subjects"),
  });

  const subjects = data?.subjects ?? [];
  const totalChapters = subjects.reduce((a, s) => a + s.chapterCount, 0);
  const totalQuestions = subjects.reduce((a, s) => a + s.questionCount, 0);

  return (
    <div className="space-y-20">
      <section className="relative pt-6">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="glass inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium">
            <Sparkles className="h-3.5 w-3.5 text-[var(--brand-cyan)]" />
            Trusted by future doctors, engineers &amp; scholars
          </span>

          <RotatingHeroHeadline className="mt-6" />

          <p className="mt-5 text-base text-muted-foreground sm:text-lg">
            A full-stack MCQ practice &amp; exam-preparation platform for Physics, Chemistry, Math,
            Medical and University admission — with Bangla explanations, AI Tutor, live exams, and a
            national leaderboard.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {!session?.user && (
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl px-6 py-3 btn-gradient btn-gradient-hover"
              >
                Start practicing free <ArrowRight className="h-4 w-4" />
              </Link>
            )}
            <Link
              href="/subjects"
              className="glass inline-flex items-center gap-2 rounded-xl px-6 py-3 font-medium hover:bg-white/10"
            >
              Browse subjects
            </Link>
          </div>

          <div className="mx-auto mt-10 grid max-w-2xl grid-cols-3 gap-2 sm:gap-3">
            {[
              { target: subjects.length, suffix: "", duration: 0.8, l: "Subjects" },
              { target: totalChapters, suffix: "", duration: 1.1, l: "Chapters" },
              { target: totalQuestions, suffix: "+", duration: 1.5, l: "MCQs" },
            ].map((s) => (
              <div key={s.l} className="glass rounded-2xl p-3 sm:p-4">
                <div className="text-xl font-bold gradient-text sm:text-2xl">
                  <AnimatedCounter target={s.target} suffix={s.suffix} duration={s.duration} />
                </div>
                <div className="text-xs text-muted-foreground">{s.l}</div>
              </div>
            ))}
          </div>
        </motion.div>
      </section>

      <section>
        <h2 className="mb-8 text-center text-2xl font-bold sm:text-3xl">
          Everything you need to top the merit list
        </h2>
        <div className="grid gap-5 md:grid-cols-3">
          {[
            {
              icon: BookOpen,
              t: "Chapter-wise MCQs",
              d: "Practice from a curated bank of admission-quality questions, organized chapter by chapter.",
            },
            {
              icon: Target,
              t: "Detailed explanations",
              d: "Every question comes with step-by-step Bangla explanations — learn the why, not just the answer.",
            },
            {
              icon: Brain,
              t: "Groq AI Tutor",
              d: "Ask follow-up questions in Bangla or English directly from your exam review or dedicated AI Tutor chat.",
            },
            {
              icon: Sparkles,
              t: "Study notes library",
              d: "Concise, exam-focused Bangla notes for every chapter — perfect for quick revision.",
            },
            {
              icon: Zap,
              t: "Live & daily exams",
              d: "Compete in scheduled daily and weekly challenges to keep your prep sharp.",
            },
            {
              icon: Trophy,
              t: "National leaderboard",
              d: "Track your score progression with interactive charts and climb the rank badges.",
            },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="glass-glow glass-glow-hover rounded-2xl p-6">
              <div className="grid h-10 w-10 place-items-center rounded-xl btn-gradient">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">{t}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {subjects.length > 0 && (
        <section>
          <div className="mb-6 flex items-end justify-between gap-3">
            <h2 className="text-2xl font-bold sm:text-3xl">Subjects</h2>
            <Link href="/subjects" className="text-sm text-[var(--brand-cyan)] hover:underline">
              View all →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {subjects.map((s) => (
              <Link
                key={s.slug}
                href={`/subjects/${s.slug}`}
                className="glass-glow glass-glow-hover group rounded-2xl p-6"
              >
                <div
                  className={`mb-4 grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br ${s.gradient} text-2xl`}
                >
                  {s.icon}
                </div>
                <div className="text-xs text-muted-foreground">{s.nameBn}</div>
                <h3 className="text-lg font-semibold">{s.name}</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  <AnimatedCounter target={s.chapterCount} duration={0.9} startOnView /> chapters ·{" "}
                  <AnimatedCounter target={s.questionCount} duration={1.3} startOnView /> questions
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
