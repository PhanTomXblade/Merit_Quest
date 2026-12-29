"use client";

import { apiFetch } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, CheckCircle2, Eye, GraduationCap, Loader2, Trash2, XCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface BookmarkItem {
  id: string;
  subjectName: string;
  chapterTitle: string;
  text: string;
  options: Record<string, string>;
  correctOption: string;
  explanation: string | null;
}

export default function BookmarksPage() {
  const { data: session, isPending } = useSession();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [practice, setPractice] = useState(false);

  useEffect(() => {
    if (!isPending && !session?.user) router.push("/login");
  }, [isPending, session, router]);

  const { data, isLoading } = useQuery({
    queryKey: ["bookmarks"],
    queryFn: () => apiFetch<{ items: BookmarkItem[] }>("/api/bookmarks"),
    enabled: !!session?.user,
  });

  const removeOne = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/bookmarks/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["bookmarks"] });
      toast.success("Bookmark removed");
    },
  });

  const clearAll = useMutation({
    mutationFn: () => apiFetch("/api/bookmarks", { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["bookmarks"] });
      toast.success("Cleared all bookmarks");
    },
  });

  if (isPending || isLoading || !session?.user) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--brand-cyan)]" />
      </div>
    );
  }

  const bookmarks = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="glass-strong rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-400 text-2xl">
              🔖
            </div>
            <div>
              <h1 className="text-2xl font-bold sm:text-3xl">Bookmarked Questions</h1>
              <p className="text-sm text-muted-foreground">
                {bookmarks.length} saved question{bookmarks.length === 1 ? "" : "s"}.
              </p>
            </div>
          </div>
          {bookmarks.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPractice((p) => !p)}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm btn-gradient btn-gradient-hover cursor-pointer sm:min-h-0"
              >
                {practice ? <Eye className="h-4 w-4" /> : <GraduationCap className="h-4 w-4" />}
                {practice ? "Show answers" : "Practice Bookmarked"}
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

      {bookmarks.length === 0 ? (
        <div className="glass rounded-2xl p-10 text-center text-muted-foreground">
          <Bookmark className="mx-auto mb-3 h-8 w-8 text-[var(--brand-cyan)]" />
          No bookmarks yet. Tap the bookmark icon beside any question to save it here.
          <div className="mt-4">
            <Link href="/subjects" className="text-[var(--brand-cyan)] hover:underline">
              Browse subjects →
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {bookmarks.map((q) => (
            <BookmarkCard
              key={`${q.id}-${practice}`}
              q={q}
              practice={practice}
              onRemove={() => removeOne.mutate(q.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function BookmarkCard({
  q,
  practice,
  onRemove,
}: {
  q: BookmarkItem;
  practice: boolean;
  onRemove: () => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);

  return (
    <div className="glass rounded-2xl p-5">
      <div className="mb-2 text-xs text-muted-foreground">
        {q.subjectName} · {q.chapterTitle}
      </div>
      <div className="break-words font-medium leading-relaxed">{q.text}</div>

      <div className="mt-3 grid gap-1.5">
        {Object.entries(q.options).map(([k, v]) => {
          const isAnswer = k === q.correctOption;
          const isPicked = picked === k;
          let cls = "border-white/10 bg-white/5";

          if (practice) {
            if (picked) {
              if (isAnswer) cls = "border-emerald-500/50 bg-emerald-500/10";
              else if (isPicked) cls = "border-rose-500/50 bg-rose-500/10";
            } else {
              cls = "border-white/10 bg-white/5 hover:bg-white/10";
            }
          } else if (isAnswer) {
            cls = "border-emerald-500/50 bg-emerald-500/10";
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
              {!practice && isAnswer && <span className="text-xs text-emerald-300">Correct</span>}
              {practice && picked && isAnswer && (
                <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              )}
              {practice && isPicked && !isAnswer && <XCircle className="h-4 w-4 text-rose-300" />}
            </div>
          );
        })}
      </div>

      {q.explanation && (!practice || picked) && (
        <div className="mt-3 break-words rounded-xl border border-[var(--brand-cyan)]/30 bg-[var(--brand-cyan)]/10 p-3 text-sm leading-relaxed">
          <span className="font-semibold text-[var(--brand-cyan)]">Explanation: </span>
          {q.explanation}
        </div>
      )}

      <div className="mt-4">
        <button
          type="button"
          onClick={onRemove}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-muted-foreground hover:bg-white/10 hover:text-foreground cursor-pointer sm:min-h-0"
        >
          <Trash2 className="h-4 w-4" /> Remove Bookmark
        </button>
      </div>
    </div>
  );
}
