"use client";

import { AnimatedCounter } from "@/components/features/landing/animated-counter";
import { apiFetch } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { Calendar, Flame, Loader2, RefreshCw, Zap } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

interface LiveChallenge {
  chapterSlug: string;
  chapterTitle: string;
  subjectSlug: string;
  subjectName: string;
  questionCount: number;
}

export default function LiveExamsPage() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["live-exams"],
    queryFn: () =>
      apiFetch<{ daily: LiveChallenge | null; weekly: LiveChallenge | null }>("/api/live"),
  });

  if (isLoading || !now) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--brand-cyan)]" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="glass rounded-3xl p-8 text-center space-y-4">
        <h1 className="text-2xl font-bold">Live Exams</h1>
        <p className="text-sm text-rose-300">
          Could not load today&apos;s live challenges. Please try again.
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm btn-gradient btn-gradient-hover cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" /> Retry
        </button>
      </div>
    );
  }

  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 59, 999);
  const msToMid = Math.max(0, endOfDay.getTime() - now.getTime());
  const hh = Math.floor(msToMid / 3_600_000);
  const mm = Math.floor((msToMid % 3_600_000) / 60_000);
  const ss = Math.floor((msToMid % 60_000) / 1000);

  const nextMonday = new Date(now);
  const daysUntilMonday = (8 - now.getDay()) % 7 || 7;
  nextMonday.setDate(now.getDate() + daysUntilMonday);
  nextMonday.setHours(0, 0, 0, 0);
  const msToMonday = Math.max(0, nextMonday.getTime() - now.getTime());
  const wDays = Math.floor(msToMonday / 86_400_000);
  const wHours = Math.floor((msToMonday % 86_400_000) / 3_600_000);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Live Exams</h1>
        <p className="mt-1 text-muted-foreground">
          Fresh challenges every day and every week. Take them to climb the leaderboard.
        </p>
      </div>

      {!data?.daily && !data?.weekly ? (
        <div className="glass rounded-2xl p-8 text-center text-muted-foreground">
          No live challenges available right now. Check back soon or{" "}
          <Link href="/subjects" className="text-[var(--brand-cyan)] hover:underline">
            browse subjects
          </Link>
          .
        </div>
      ) : (
        <>
          {data?.daily && (
            <LiveCard
              tag="Daily Challenge"
              icon={<Flame className="h-6 w-6 text-white" />}
              gradient="from-rose-500 to-orange-500"
              subject={data.daily.subjectName}
              title={data.daily.chapterTitle}
              count={data.daily.questionCount}
              timer={`Ends in ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`}
              href={`/exam/${data.daily.subjectSlug}/${data.daily.chapterSlug}?mode=live_daily`}
            />
          )}

          {data?.weekly && (
            <LiveCard
              tag="Weekly Mega Exam"
              icon={<Zap className="h-6 w-6 text-white" />}
              gradient="from-indigo-500 to-purple-600"
              subject={data.weekly.subjectName}
              title={data.weekly.chapterTitle}
              count={data.weekly.questionCount}
              timer={`Resets in ${wDays}d ${wHours}h`}
              href={`/exam/${data.weekly.subjectSlug}/${data.weekly.chapterSlug}?mode=live_weekly`}
            />
          )}
        </>
      )}

      <div className="glass rounded-2xl p-6">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Calendar className="h-4 w-4" /> Schedule
        </div>
        <ul className="mt-3 space-y-2 text-sm">
          <li>· Daily Challenge — new chapter every 24 hours</li>
          <li>· Weekly Mega Exam — rotates every Monday</li>
          <li>
            · Subject Spotlight — pick any subject anytime from{" "}
            <Link href="/subjects" className="text-[var(--brand-cyan)] hover:underline">
              All Subjects
            </Link>
          </li>
        </ul>
      </div>
    </div>
  );
}

function LiveCard({
  tag,
  icon,
  gradient,
  subject,
  title,
  count,
  timer,
  href,
}: {
  tag: string;
  icon: React.ReactNode;
  gradient: string;
  subject: string;
  title: string;
  count: number;
  timer: string;
  href: string;
}) {
  return (
    <div className="glass-strong rounded-3xl p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <div
            className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${gradient}`}
          >
            {icon}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs uppercase tracking-wider text-[var(--brand-cyan)]">{tag}</div>
            <div className="text-xs text-muted-foreground">{subject}</div>
            <h2 className="break-words text-xl font-bold sm:text-2xl">{title}</h2>
            <p className="text-sm text-muted-foreground">
              <AnimatedCounter target={count} duration={0.9} /> questions · {timer}
            </p>
          </div>
        </div>
        <Link
          href={href}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 btn-gradient btn-gradient-hover sm:w-auto"
        >
          Start now
        </Link>
      </div>
    </div>
  );
}
