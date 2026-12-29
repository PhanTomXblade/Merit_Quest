import type { ChatMessage } from "@meritquest/shared";
import Groq from "groq-sdk";
import { logger } from "./logger";

const DEFAULT_GROQ_MODELS = [
  "openai/gpt-oss-120b",
  "qwen/qwen3.8-27b",
  "openai/gpt-oss-20b",
] as const;

const SYSTEM_INSTRUCTION =
  "You are MeritQuest AI Tutor. Explain admission topics simply in Bangla or English. Keep answers short, exam-focused, and easy to learn. No greetings or filler. Don't repeat the question. Use bullet points when useful. Answer in the user's language. Expand only if the user asks for details.";

const GREETING_RE =
  /^(hi|hello|hey|salam|assalam|হাই|হ্যালো|হ্যালু|কেমন আছো|কেমন আছেন|thanks?|thank you|ok|okay)\b/i;

function classify(text: string): { maxTokens: number } {
  const t = text.trim();
  if (t.length < 20 && GREETING_RE.test(t)) return { maxTokens: 80 };
  if (/detail|explain in detail|বিস্তারিত|details?|elaborate|long/i.test(t)) {
    return { maxTokens: 2000 };
  }
  if (/practice|mcq.*(make|create|generate|বানা)/i.test(t)) {
    return { maxTokens: 1500 };
  }
  if (/বাংলা|bangla|bengali/i.test(t) || /[\u0980-\u09FF]/.test(t)) {
    return { maxTokens: 1800 };
  }
  if (t.length < 60) return { maxTokens: 1000 };
  return { maxTokens: 1500 };
}

function trimHistory(messages: ChatMessage[]): ChatMessage[] {
  const nonSystem = messages.filter((m) => m.role !== "system");
  if (nonSystem.length === 0) return [];
  const tail = nonSystem.slice(-3);
  return tail.map((m) => ({
    ...m,
    content: m.content.length > 1500 ? m.content.slice(-1500) : m.content,
  }));
}

function getGroqApiKeys(): string[] {
  const keys = new Set<string>();

  const primaryKeys = process.env.GROQ_API_KEY?.split(",") ?? [];
  for (const rawKey of primaryKeys) {
    const trimmedKey = rawKey.trim();
    if (trimmedKey) {
      keys.add(trimmedKey);
    }
  }

  const numberedEntries = Object.entries(process.env)
    .map(([name, value]) => {
      const match = /^GROQ_API_KEY_(\d+)$/.exec(name);
      return match && value ? { index: Number(match[1]), value: value.trim() } : null;
    })
    .filter((entry): entry is { index: number; value: string } => Boolean(entry?.value))
    .sort((a, b) => a.index - b.index);

  for (const entry of numberedEntries) {
    keys.add(entry.value);
  }

  const csvKeys = process.env.GROQ_API_KEYS?.split(",") ?? [];
  for (const rawKey of csvKeys) {
    const trimmedKey = rawKey.trim();
    if (trimmedKey) {
      keys.add(trimmedKey);
    }
  }

  return Array.from(keys);
}

function getGroqModels(): string[] {
  const models = new Set<string>();
  const configured = process.env.GROQ_MODEL?.split(",") ?? [];
  for (const rawModel of configured) {
    const trimmed = rawModel.trim();
    if (trimmed) {
      models.add(trimmed);
    }
  }
  for (const fallback of DEFAULT_GROQ_MODELS) {
    models.add(fallback);
  }
  return Array.from(models);
}

function isModelNotFoundError(err: unknown): boolean {
  if (typeof err === "object" && err !== null) {
    const status = (err as { status?: unknown }).status;
    const code = (err as { code?: unknown }).code;
    if (status === 404 || code === "model_not_found") return true;
  }
  return err instanceof Error && err.message.includes("model_not_found");
}

function prepareTutorRequest(messages: ChatMessage[]) {
  const trimmed = trimHistory(messages);
  const lastUser = [...trimmed].reverse().find((m) => m.role === "user");
  const { maxTokens } = classify(lastUser?.content ?? "");
  const chatMessages = [
    { role: "system" as const, content: SYSTEM_INSTRUCTION },
    ...trimmed.map((m) => ({
      role: m.role,
      content: m.content,
    })),
  ];
  return { chatMessages, maxTokens };
}

export async function generateTutorReply(
  messages: ChatMessage[],
  signal?: AbortSignal,
): Promise<string> {
  const apiKeys = getGroqApiKeys();
  if (apiKeys.length === 0) {
    throw new Error("GROQ_API_KEY is not configured");
  }

  const models = getGroqModels();
  const { chatMessages, maxTokens } = prepareTutorRequest(messages);

  let lastError: unknown;

  for (const model of models) {
    for (let i = 0; i < apiKeys.length; i++) {
      if (signal?.aborted) {
        throw new Error("Request aborted");
      }
      try {
        const groq = new Groq({ apiKey: apiKeys[i], timeout: 15_000, maxRetries: 0 });
        const completion = await groq.chat.completions.create(
          {
            model,
            temperature: 0.3,
            max_tokens: maxTokens,
            messages: chatMessages,
          },
          { signal },
        );

        const reply = completion.choices[0]?.message?.content?.trim() ?? "";
        if (!reply) {
          throw new Error("Empty response from Groq");
        }
        return reply;
      } catch (err) {
        if (signal?.aborted) throw err;
        lastError = err;
        const modelMissing = isModelNotFoundError(err);
        logger.warn(
          { model, keyIndex: i + 1, totalKeys: apiKeys.length, err },
          modelMissing
            ? "Groq model not found, falling back to next model"
            : i + 1 < apiKeys.length
              ? "Groq API key failed, falling back to next key"
              : "Final Groq API key failed for model",
        );
        if (modelMissing) {
          break;
        }
      }
    }
  }

  throw lastError ?? new Error("All Groq API keys and models failed");
}

export async function streamTutorReply(
  messages: ChatMessage[],
  signal?: AbortSignal,
): Promise<AsyncIterable<string>> {
  const apiKeys = getGroqApiKeys();
  if (apiKeys.length === 0) {
    throw new Error("GROQ_API_KEY is not configured");
  }

  const models = getGroqModels();
  const { chatMessages, maxTokens } = prepareTutorRequest(messages);

  let lastError: unknown;

  for (const model of models) {
    for (let i = 0; i < apiKeys.length; i++) {
      if (signal?.aborted) {
        throw new Error("Request aborted");
      }
      try {
        const groq = new Groq({ apiKey: apiKeys[i], timeout: 15_000, maxRetries: 0 });
        const stream = await groq.chat.completions.create(
          {
            model,
            temperature: 0.3,
            max_tokens: maxTokens,
            messages: chatMessages,
            stream: true,
          },
          { signal },
        );

        const iterator = stream[Symbol.asyncIterator]();
        let firstDelta = "";
        while (true) {
          const step = await iterator.next();
          if (step.done) break;
          const delta = step.value.choices[0]?.delta?.content ?? "";
          if (delta) {
            firstDelta = delta;
            break;
          }
        }

        if (!firstDelta) {
          throw new Error("Empty stream from Groq");
        }

        return (async function* () {
          yield firstDelta;
          while (true) {
            const step = await iterator.next();
            if (step.done) break;
            const delta = step.value.choices[0]?.delta?.content ?? "";
            if (delta) {
              yield delta;
            }
          }
        })();
      } catch (err) {
        if (signal?.aborted) throw err;
        lastError = err;
        const modelMissing = isModelNotFoundError(err);
        logger.warn(
          { model, keyIndex: i + 1, totalKeys: apiKeys.length, err },
          modelMissing
            ? "Groq model not found, falling back to next model"
            : i + 1 < apiKeys.length
              ? "Groq API key failed, falling back to next key"
              : "Final Groq API key failed for model",
        );
        if (modelMissing) {
          break;
        }
      }
    }
  }

  throw lastError ?? new Error("All Groq API keys and models failed");
}
