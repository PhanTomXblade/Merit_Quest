"use client";

import { AnimatedCounter } from "@/components/features/landing/animated-counter";
import { apiFetch } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { BookOpen, Clock, Loader2, Target, Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

interface AttemptRow {
  id: string;
  subjectName: string;
  chapterTitle: string;
  scorePercent: number;
  correctCount: number;
  totalQuestions: number;
  createdAt: string;
}

interface SubjectRow {
  slug: string;
  name: string;
  icon: string;
  gradient: string;
  chapterCount: number;
}

export default function DashboardPage() {
  const { data: session, isPending } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!isPending && !session?.user) {
      router.push("/login");
    }
  }, [isPending, session, router]);

  const { data: resultsData } = useQuery({
    queryKey: ["my-results"],
    queryFn: () => apiFetch<{ results: AttemptRow[] }>("/api/exams/results"),
    enabled: !!session?.user,
  });

  const { data: subjectsData } = useQuery({
    queryKey: ["subjects"],
    queryFn: () => apiFetch<{ subjects: SubjectRow[] }>("/api/subjects"),
  });

  if (isPending || !session?.user) {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--brand-cyan)]" />
      </div>
    );
  }

  const user = session.user;
  const results = resultsData?.results ?? [];
  const totalExams = results.length;
  const avgScore = totalExams
    ? Math.round(results.reduce((a, r) => a + r.scorePercent, 0) / totalExams)
    : 0;
  const totalCorrect = results.reduce((a, r) => a + r.correctCount, 0);
  const totalQuestions = results.reduce((a, r) => a + r.totalQuestions, 0);
  const subjects = subjectsData?.subjects ?? [];

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm text-muted-foreground">Welcome back,</p>
        <h1 className="break-words text-2xl font-bold sm:text-3xl">{user.name} 👋</h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={BookOpen}
          label="Exams taken"
          value={totalExams}
          tone="from-sky-400 to-blue-600"
        />
        <StatCard
          icon={Target}
          label="Average score"
          value={`${avgScore}%`}
          tone="from-violet-400 to-fuchsia-600"
          progress={avgScore}
        />
        <StatCard
          icon={Trophy}
          label="Correct answers"
          value={`${totalCorrect}/${totalQuestions}`}
          tone="from-emerald-400 to-teal-600"
          progress={totalQuestions ? Math.round((totalCorrect / totalQuestions) * 100) : 0}
        />
        <StatCard
          icon={Clock}
          label="Member since"
          value={user.createdAt ? format(new Date(user.createdAt), "MMM d, yyyy") : "Active"}
          tone="from-amber-400 to-orange-600"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/wrong-answers"
          className="glass-glow glass-glow-hover flex items-center gap-4 rounded-2xl p-5"
        >
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-rose-500 to-orange-400 text-2xl">
            ⚠️
          </div>
          <div>
            <h3 className="text-lg font-semibold">Wrong Answer Practice</h3>
            <p className="text-sm text-muted-foreground">Review and retry missed MCQs.</p>
          </div>
        </Link>

        <Link
          href="/bookmarks"
          className="glass-glow glass-glow-hover flex items-center gap-4 rounded-2xl p-5"
        >
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-400 text-2xl">
            🔖
          </div>
          <div>
            <h3 className="text-lg font-semibold">Bookmarked Questions</h3>
            <p className="text-sm text-muted-foreground">Saved questions for revision.</p>
          </div>
        </Link>
      </div>

      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-2xl font-bold">Jump into a subject</h2>
          <Link href="/subjects" className="text-sm text-[var(--brand-cyan)] hover:underline">
            All subjects →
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
                className={`mb-3 grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br ${s.gradient} text-2xl`}
              >
                {s.icon}
              </div>
              <h3 className="text-lg font-semibold">{s.name}</h3>
              <p className="text-sm text-muted-foreground">
                <AnimatedCounter target={s.chapterCount} duration={0.9} startOnView /> chapters
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-bold">Recent results</h2>
        {results.length === 0 ? (
          <div className="glass rounded-2xl p-8 text-center text-muted-foreground">
            No exams yet.{" "}
            <Link href="/subjects" className="text-[var(--brand-cyan)] hover:underline">
              Start your first exam →
            </Link>
          </div>
        ) : (
          <div className="glass divide-y divide-white/10 rounded-2xl">
            {results.slice(0, 6).map((r) => (
              <Link
                key={r.id}
                href={`/result/${r.id}`}
                className="flex items-center justify-between gap-3 p-4 hover:bg-white/5 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{r.chapterTitle}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {r.subjectName} · {format(new Date(r.createdAt), "MMM d, yyyy p")}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-lg font-bold gradient-text">{r.scorePercent}%</div>
                  <div className="text-xs text-muted-foreground">
                    {r.correctCount}/{r.totalQuestions}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
  progress,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
  tone: string;
  progress?: number;
}) {
  return (
    <div className="glass-glow glass-glow-hover relative overflow-hidden rounded-2xl p-5">
      <div
        className={`absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gradient-to-br ${tone} opacity-20 blur-2xl`}
      />
      <div className="relative flex items-center gap-3">
        <div
          className={`grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br ${tone} shadow-lg`}
        >
          <Icon className="h-5 w-5 text-white" />
        </div>
        <div className="min-w-0">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
          <div className="truncate text-xl font-bold">{value}</div>
        </div>
      </div>
      {typeof progress === "number" && (
        <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full rounded-full bg-gradient-to-r ${tone} transition-all duration-700`}
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
      )}
    </div>
  );
}
