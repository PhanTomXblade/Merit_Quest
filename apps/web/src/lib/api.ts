export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit & { timeoutMs?: number },
): Promise<T> {
  const { timeoutMs = 15_000, signal: externalSignal, ...fetchInit } = init ?? {};
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  try {
    const res = await fetch(path, {
      ...fetchInit,
      signal: controller.signal,
      headers: {
        ...(fetchInit.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
        ...(fetchInit.headers ?? {}),
      },
      credentials: "include",
    });

    const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
    if (!res.ok) {
      throw new ApiError(data.error ?? `Request failed (${res.status})`, res.status);
    }
    return data;
  } catch (err) {
    if (timedOut && err instanceof Error && err.name === "AbortError") {
      throw new ApiError("Request timed out. Please try again.", 408);
    }
    throw err;
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}

export interface StreamAiTutorOptions {
  sessionId?: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  questionContext?: Record<string, unknown>;
  signal?: AbortSignal;
  timeoutMs?: number;
  onDelta: (delta: string) => void;
}

export async function streamAiTutor(
  opts: StreamAiTutorOptions,
): Promise<{ reply: string; sessionId?: string }> {
  const timeoutMs = opts.timeoutMs ?? 20_000;
  const controller = new AbortController();
  let timedOut = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const resetTimer = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
  };

  const onExternalAbort = () => controller.abort();
  if (opts.signal) {
    if (opts.signal.aborted) {
      controller.abort();
    } else {
      opts.signal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  resetTimer();

  try {
    const res = await fetch("/api/ai-tutor/chat/stream", {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        sessionId: opts.sessionId,
        messages: opts.messages,
        questionContext: opts.questionContext,
      }),
    });

    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      throw new ApiError(data.error ?? `Request failed (${res.status})`, res.status);
    }

    if (!res.body) {
      throw new ApiError("Streaming response body is unavailable.", 502);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let reply = "";
    let sessionId: string | undefined = opts.sessionId;

    while (true) {
      resetTimer();
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split("\n\n");
      buffer = events.pop() ?? "";

      for (const evt of events) {
        const lines = evt.split("\n");
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload) continue;

          const parsed = JSON.parse(payload) as {
            delta?: string;
            done?: boolean;
            sessionId?: string;
            error?: string;
          };

          if (parsed.error) {
            throw new ApiError(parsed.error, 503);
          }
          if (parsed.delta) {
            reply += parsed.delta;
            opts.onDelta(parsed.delta);
          }
          if (parsed.done && parsed.sessionId) {
            sessionId = parsed.sessionId;
          }
        }
      }
    }

    return { reply, sessionId };
  } catch (err) {
    if (timedOut && err instanceof Error && err.name === "AbortError") {
      throw new ApiError("AI Tutor request timed out. Please try again.", 408);
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
    opts.signal?.removeEventListener("abort", onExternalAbort);
  }
}
