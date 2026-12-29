"use client";

import { apiFetch } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { questionIdentityKey } from "@meritquest/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark } from "lucide-react";
import { toast } from "sonner";

interface BookmarkQuestionPayload {
  subjectSlug: string;
  subjectName: string;
  chapterTitle: string;
  text: string;
  options: Record<string, string>;
  correctOption: string;
  explanation?: string | null;
}

export function BookmarkButton({ question }: { question: BookmarkQuestionPayload }) {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const key = questionIdentityKey(question.subjectSlug, question.chapterTitle, question.text);

  const { data } = useQuery({
    queryKey: ["bookmarks"],
    queryFn: () => apiFetch<{ items: Array<{ questionKey: string }> }>("/api/bookmarks"),
    enabled: !!session?.user,
  });

  const isSaved = data?.items.some((b) => b.questionKey === key) ?? false;

  const toggle = useMutation({
    mutationFn: () =>
      apiFetch<{ bookmarked: boolean }>("/api/bookmarks/toggle", {
        method: "POST",
        body: JSON.stringify(question),
      }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["bookmarks"] });
      toast.success(res.bookmarked ? "Question bookmarked" : "Bookmark removed");
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Sign in to bookmark questions");
    },
  });

  return (
    <button
      type="button"
      onClick={() => {
        if (!session?.user) {
          toast.error("Sign in to bookmark questions");
          return;
        }
        toggle.mutate();
      }}
      disabled={toggle.isPending}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border transition cursor-pointer sm:h-9 sm:w-9 ${
        isSaved
          ? "border-[var(--brand-cyan)] bg-[var(--brand-cyan)]/20 text-[var(--brand-cyan)]"
          : "border-white/10 bg-white/5 text-muted-foreground hover:bg-white/10 hover:text-foreground"
      }`}
      aria-label={isSaved ? "Remove bookmark" : "Bookmark question"}
      title={isSaved ? "Bookmarked" : "Bookmark question"}
    >
      <Bookmark className={`h-4 w-4 ${isSaved ? "fill-current" : ""}`} />
    </button>
  );
}
