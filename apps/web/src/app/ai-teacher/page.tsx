"use client";

import { MarkdownMath } from "@/components/markdown-math";
import { ScrollArea } from "@/components/ui/scroll-area";
import { streamAiTutor } from "@/lib/api";
import { useTutorStore } from "@/stores/tutor-store";
import { buildTutorPrompt } from "@meritquest/shared";
import { BookOpenCheck, Bot, Brain, Loader2, Send, User, Wand2 } from "lucide-react";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const QUICK_ACTIONS = [
  { label: "Explain this question", prompt: "Explain this MCQ question step by step: " },
  { label: "Make it easy", prompt: "Explain this in the simplest possible way: " },
  { label: "Shortcut trick", prompt: "Give me a shortcut/trick to solve: " },
  { label: "Similar example", prompt: "Give me a similar example with solution for: " },
  {
    label: "Practice question",
    prompt: "Create a practice MCQ (with 4 options and answer) on: ",
  },
  { label: "Explain in Bangla", prompt: "বাংলায় সহজ ভাষায় ব্যাখ্যা করো: " },
];

const STARTERS = [
  "Explain Newton's third law with an example",
  "অম্ল-ক্ষারের পার্থক্য সহজ ভাষায় বুঝিয়ে দাও",
  "Quadratic equation solve করার shortcut trick দাও",
  "Photosynthesis-এর উপর একটা MCQ practice question বানাও",
];

export default function AiTeacherPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [contextTitle, setContextTitle] = useState<string | null>(null);
  const startedRef = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const runStream = useCallback(
    async (outgoing: Message[], activeSessionId: string | undefined, onRollback: () => void) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      let hasStreamed = false;
      try {
        const res = await streamAiTutor({
          sessionId: activeSessionId,
          messages: outgoing,
          signal: controller.signal,
          onDelta: (delta) => {
            if (!hasStreamed) {
              hasStreamed = true;
              setMessages((prev) => [...prev, { role: "assistant", content: delta }]);
            } else {
              setMessages((prev) => {
                const updated = prev.slice();
                const last = updated[updated.length - 1];
                if (last?.role === "assistant") {
                  updated[updated.length - 1] = { ...last, content: last.content + delta };
                }
                return updated;
              });
            }
          },
        });
        if (res.sessionId) setSessionId(res.sessionId);
      } catch (err) {
        if (controller.signal.aborted && err instanceof Error && err.name === "AbortError") {
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : "AI Tutor is temporarily unavailable. Please try again later.",
        );
        if (!hasStreamed) {
          onRollback();
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setLoading(false);
        setTimeout(() => inputRef.current?.focus(), 0);
      }
    },
    [],
  );

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setError(null);

    const prevMessages = messages;
    const next: Message[] = [...prevMessages, { role: "user", content: trimmed }];
    setMessages(next);
    setInput("");
    setLoading(true);

    await runStream(next, sessionId, () => {
      setMessages(prevMessages);
      setInput(trimmed);
    });
  }

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    const ctx = useTutorStore.getState().consumePendingContext();
    if (!ctx) return;

    const prompt = buildTutorPrompt(ctx);
    setContextTitle(ctx.text);
    const initialMsg: Message[] = [{ role: "user", content: prompt }];
    setMessages(initialMsg);
    setLoading(true);

    void runStream(initialMsg, undefined, () => {
      setMessages([]);
      setInput(prompt);
    });
  }, [runStream]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex items-center gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-2xl btn-gradient shadow-lg shadow-purple-500/30">
          <Brain className="h-6 w-6" />
        </span>
        <div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">
            <span className="gradient-text">AI Tutor</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Your personal admission-prep teacher · Powered by Groq · Bangla &amp; English
          </p>
        </div>
      </div>

      {contextTitle && (
        <div className="glass flex items-start gap-3 rounded-2xl border border-[var(--brand-cyan)]/30 p-4">
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[var(--brand-cyan)]/15 text-[var(--brand-cyan)]">
            <BookOpenCheck className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--brand-cyan)]">
              Explaining selected question
            </p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{contextTitle}</p>
          </div>
        </div>
      )}

      <div className="glass overflow-hidden rounded-3xl">
        <ScrollArea className="h-[55dvh] min-h-[320px] max-h-[680px]">
          <div className="space-y-4 p-4 sm:p-6">
            {messages.length === 0 && !loading && (
              <div className="flex flex-col items-center justify-center gap-6 py-10 text-center">
                <div className="grid h-16 w-16 place-items-center rounded-2xl btn-gradient shadow-xl shadow-purple-500/40">
                  <Brain className="h-8 w-8" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-semibold">
                    Hello! I&apos;m your AI Tutor 👋
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Ask me any admission question — I&apos;ll explain it clearly in Bangla or
                    English.
                  </p>
                </div>
                <div className="grid w-full max-w-2xl gap-2 sm:grid-cols-2">
                  {STARTERS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void send(s)}
                      className="glass rounded-xl px-4 py-3 text-left text-sm transition-transform hover:-translate-y-0.5 hover:bg-white/10 cursor-pointer"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => {
              const msgKey = `${m.role}-${i}`;
              return m.role === "user" ? (
                <div key={msgKey} className="flex items-start justify-end gap-3">
                  <div className="min-w-0 max-w-[88%] whitespace-pre-wrap break-words rounded-2xl rounded-tr-sm btn-gradient px-4 py-2.5 text-sm sm:max-w-[80%]">
                    {m.content}
                  </div>
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5">
                    <User className="h-4 w-4" />
                  </span>
                </div>
              ) : (
                <div key={msgKey} className="flex items-start gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl btn-gradient">
                    <Bot className="h-4 w-4" />
                  </span>
                  <div className="glass min-w-0 max-w-[90%] break-words rounded-2xl rounded-tl-sm px-4 py-2.5 text-sm leading-relaxed sm:max-w-[85%]">
                    <MarkdownMath content={m.content} />
                  </div>
                </div>
              );
            })}

            {loading && messages[messages.length - 1]?.role !== "assistant" && (
              <div className="flex items-start gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl btn-gradient">
                  <Bot className="h-4 w-4" />
                </span>
                <div className="glass rounded-2xl rounded-tl-sm px-4 py-3 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" /> Thinking…
                  </span>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        {error && (
          <div className="border-t border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        )}

        {messages.length > 0 && (
          <div className="flex flex-wrap gap-2 border-t border-white/10 px-3 py-3 sm:px-4">
            {QUICK_ACTIONS.map((a) => (
              <button
                key={a.label}
                type="button"
                disabled={loading}
                onClick={() => setInput((v) => a.prompt + v)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground disabled:opacity-50 cursor-pointer sm:min-h-0"
              >
                <Wand2 className="h-3 w-3" />
                {a.label}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="flex items-end gap-2 border-t border-white/10 p-3 sm:p-4"
        >
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(input);
              }
            }}
            rows={1}
            placeholder="Ask anything — Physics, Chemistry, Math, Bio, English… (বাংলায়ও জিজ্ঞাসা করতে পারো)"
            disabled={loading}
            className="min-h-[44px] max-h-40 flex-1 resize-none rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none transition-colors focus:border-white/20 focus:bg-white/10 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={loading || input.trim().length === 0}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium btn-gradient btn-gradient-hover disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span className="hidden sm:inline">{loading ? "Sending" : "Send"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
