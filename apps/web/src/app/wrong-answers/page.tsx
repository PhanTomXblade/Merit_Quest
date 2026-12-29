"use client";

import { apiFetch } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Eye, GraduationCap, Loader2, Trash2, XCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface WrongItem {
  id: string;
  subjectName: string;
  chapterTitle: string;
  text: string;
  options: Record<string, string>;
  correctOption: string;
  selectedOption: string | null;
  explanation: string | null;
}

export default function WrongAnswersPage() {
  const { data: session, isPending } = useSession();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [practice, setPractice] = useState(false);

  useEffect(() => {
    if (!isPending && !session?.user) router.push("/login");
  }, [isPending, session, router]);

  const { data, isLoading } = useQuery({
    queryKey: ["wrong-answers"],
    queryFn: () => apiFetch<{ items: WrongItem[] }>("/api/wrong-answers"),
    enabled: !!session?.user,
  });

  const removeOne = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/wrong-answers/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["wrong-answers"] });
      toast.success("Removed from wrong answers");
    },
  });

  const clearAll = useMutation({
    mutationFn: () => apiFetch("/api/wrong-answers", { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["wrong-answers"] });
      toast.success("Cleared all wrong answers");
    },
  });

  if (isPending || isLoading || !session?.user) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--brand-cyan)]" />
      </div>
    );
  }

  const items = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="glass-strong rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-rose-500 to-orange-400 text-2xl">
              ⚠️
            </div>
            <div>
              <h1 className="text-2xl font-bold sm:text-3xl">Wrong Answer Practice</h1>
              <p className="text-sm text-muted-foreground">
                {items.length} question{items.length === 1 ? "" : "s"} to review.
              </p>
            </div>
          </div>
          {items.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPractice((p) => !p)}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm btn-gradient btn-gradient-hover cursor-pointer sm:min-h-0"
              >
                {practice ? <Eye className="h-4 w-4" /> : <GraduationCap className="h-4 w-4" />}
                {practice ? "Show answers" : "Practice Mode"}
              </button>
              <button
                type="button"
                onClick={() => clearAll.mutate()}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-sm text-rose-200 hover:bg-rose-500/20 cursor-pointer sm:min-h-0"
              >
                <Trash2 className="h-4 w-4" /> Clear All
              </button>
            </div>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="glass rounded-2xl p-10 text-center text-muted-foreground">
          No wrong answers recorded yet!{" "}
          <Link href="/subjects" className="text-[var(--brand-cyan)] hover:underline">
            Take an exam →
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((q) => (
            <PracticeCard
              key={`${q.id}-${practice}`}
              item={q}
              practice={practice}
              onRemove={() => removeOne.mutate(q.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function PracticeCard({
  item,
  practice,
  onRemove,
}: {
  item: WrongItem;
  practice: boolean;
  onRemove: () => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);

  return (
    <div className="glass rounded-2xl p-5">
      <div className="mb-2 text-xs text-muted-foreground">
        {item.subjectName} · {item.chapterTitle}
      </div>
      <div className="break-words font-medium leading-relaxed">{item.text}</div>

      <div className="mt-3 grid gap-1.5">
        {Object.entries(item.options).map(([k, v]) => {
          const isAnswer = k === item.correctOption;
          const isPicked = practice ? picked === k : item.selectedOption === k;
          let cls = "border-white/10 bg-white/5";

          if (practice) {
            if (picked) {
              if (isAnswer) cls = "border-emerald-500/50 bg-emerald-500/10";
              else if (isPicked) cls = "border-rose-500/50 bg-rose-500/10";
            } else {
              cls = "border-white/10 bg-white/5 hover:bg-white/10";
            }
          } else {
            if (isAnswer) cls = "border-emerald-500/50 bg-emerald-500/10";
            else if (isPicked) cls = "border-rose-500/50 bg-rose-500/10";
          }

          if (practice && !picked) {
            return (
              <button
                key={k}
                type="button"
                onClick={() => setPicked(k)}
                className={`flex items-start gap-3 rounded-lg border px-3 py-2 text-left text-sm cursor-pointer ${cls}`}
              >
                <span className="shrink-0 font-semibold uppercase">{k}.</span>
                <span className="min-w-0 flex-1 break-words">{v}</span>
              </button>
            );
          }

          return (
            <div
              key={k}
              className={`flex items-start gap-3 rounded-lg border px-3 py-2 text-sm ${cls}`}
            >
              <span className="shrink-0 font-semibold uppercase">{k}.</span>
              <span className="min-w-0 flex-1 break-words">{v}</span>
              {isAnswer && <CheckCircle2 className="h-4 w-4 text-emerald-300" />}
              {isPicked && !isAnswer && <XCircle className="h-4 w-4 text-rose-300" />}
            </div>
          );
        })}
      </div>

      {item.explanation && (!practice || picked) && (
        <div className="mt-3 break-words rounded-xl border border-[var(--brand-cyan)]/30 bg-[var(--brand-cyan)]/10 p-3 text-sm leading-relaxed">
          <span className="font-semibold text-[var(--brand-cyan)]">Explanation: </span>
          {item.explanation}
        </div>
      )}

      <div className="mt-4">
        <button
          type="button"
          onClick={onRemove}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-muted-foreground hover:bg-white/10 hover:text-foreground cursor-pointer sm:min-h-0"
        >
          <Trash2 className="h-4 w-4" /> Mark as Mastered
        </button>
      </div>
    </div>
  );
}
