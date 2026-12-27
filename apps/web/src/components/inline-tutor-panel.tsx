"use client";

import { MarkdownMath } from "@/components/markdown-math";
import { apiFetch } from "@/lib/api";
import { buildTutorPrompt } from "@meritquest/shared";
import { Bot, Loader2, Send, Sparkles, User, Wand2 } from "lucide-react";
import { type FormEvent, useState } from "react";

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
}

const QUICK_ACTIONS = [
  { label: "Shortcut trick", prompt: "Give me a shortcut/trick to solve this." },
  { label: "Make it easy", prompt: "Explain this in the simplest possible way." },
  { label: "Similar example", prompt: "Give me a similar example with a solution." },
  {
    label: "Practice question",
    prompt: "Create a similar practice MCQ with 4 options and the answer.",
  },
  { label: "Explain in Bangla", prompt: "বাংলায় সহজ ভাষায় ব্যাখ্যা করো।" },
];

export function InlineTutorPanel({
  question,
  subjectName,
  chapterTitle,
  selected,
}: {
  question: {
    text: string;
    options: Record<string, string>;
    correctOption: string;
    explanation?: string | null;
  };
  subjectName: string;
  chapterTitle: string;
  selected?: string | null;
}) {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);

  async function ask(userText: string, seedWithContext = false) {
    if (loading) return;
    setError(null);

    let outgoing: ChatMsg[];
    if (seedWithContext || messages.length === 0) {
      const ctxPrompt = buildTutorPrompt({
        text: question.text,
        options: question.options,
        correct: question.correctOption,
        selected: selected ?? undefined,
        explanation: question.explanation ?? undefined,
        subjectName,
        chapterTitle,
      });
      const combined = userText.trim()
        ? `${ctxPrompt}\n\nStudent's request: ${userText.trim()}`
        : ctxPrompt;
      outgoing = [{ role: "user", content: combined }];
    } else {
      outgoing = [...messages, { role: "user", content: userText.trim() }];
    }

    setMessages(outgoing);
    setLoading(true);
    try {
      const res = await apiFetch<{ reply: string; sessionId?: string }>("/api/ai-tutor/chat", {
        method: "POST",
        body: JSON.stringify({
          sessionId,
          messages: outgoing,
          questionContext: {
            text: question.text,
            options: question.options,
            correct: question.correctOption,
            selected: selected ?? undefined,
            explanation: question.explanation ?? undefined,
            subjectName,
            chapterTitle,
          },
        }),
      });
      if (res.sessionId) setSessionId(res.sessionId);
      setMessages([...outgoing, { role: "assistant", content: res.reply }]);
    } catch (err) {
      setMessages(messages);
      setError(
        err instanceof Error
          ? err.message
          : "AI Tutor is temporarily unavailable. Please try again later.",
      );
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    setInput("");
    void ask(trimmed, messages.length === 0);
  }

  if (messages.length === 0 && !loading) {
    return (
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => void ask("", true)}
          className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium btn-gradient btn-gradient-hover cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" /> Ask AI Tutor
        </button>
        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            {error}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-2xl border border-purple-500/30 bg-purple-500/5 p-3 sm:p-4">
      <div className="space-y-3">
        {messages.map((m, idx) => {
          const msgKey = `${m.role}-${idx}-${m.content.slice(0, 16)}`;
          return m.role === "user" ? (
            <div key={msgKey} className="flex items-start justify-end gap-2">
              <div className="max-w-[85%] whitespace-pre-wrap rounded-xl btn-gradient px-3 py-2 text-sm">
                {m.content}
              </div>
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/5">
                <User className="h-3.5 w-3.5" />
              </span>
            </div>
          ) : (
            <div key={msgKey} className="flex items-start gap-2">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg btn-gradient">
                <Bot className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 max-w-[90%] rounded-xl border border-purple-500/30 bg-purple-500/10 px-3 py-2 text-sm leading-relaxed">
                <MarkdownMath content={m.content} />
              </div>
            </div>
          );
        })}
        {loading && (
          <div className="flex items-start gap-2">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg btn-gradient">
              <Bot className="h-3.5 w-3.5" />
            </span>
            <div className="glass inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking…
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {QUICK_ACTIONS.map((a) => (
          <button
            key={a.label}
            type="button"
            disabled={loading}
            onClick={() => void ask(a.prompt)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground disabled:opacity-50 cursor-pointer"
          >
            <Wand2 className="h-3 w-3" />
            {a.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex items-end gap-2">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSubmit(e as unknown as FormEvent);
            }
          }}
          rows={1}
          placeholder="Ask a follow-up… (e.g. explain in Bangla)"
          disabled={loading}
          className="min-h-[40px] max-h-32 flex-1 resize-none rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none transition-colors focus:border-white/20 focus:bg-white/10 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={loading || input.trim().length === 0}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-medium btn-gradient btn-gradient-hover disabled:opacity-50 cursor-pointer"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}
