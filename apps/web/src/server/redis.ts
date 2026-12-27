import { Redis as UpstashRedis } from "@upstash/redis";
import IORedis from "ioredis";
import { logger } from "./logger";

interface CacheEntry {
  value: string;
  expiresAt: number | null;
}

const memoryStore = new Map<string, CacheEntry>();

let ioRedisClient: IORedis | null = null;
let upstashClient: UpstashRedis | null = null;
let ioRedisDisabled = false;

function getUpstash(): UpstashRedis | null {
  if (upstashClient) return upstashClient;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    upstashClient = new UpstashRedis({ url, token });
    return upstashClient;
  }
  return null;
}

function getIORedis(): IORedis | null {
  if (ioRedisDisabled) return null;
  if (ioRedisClient) return ioRedisClient;
  const url = process.env.REDIS_URL;
  if (!url) return null;

  const client = new IORedis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    retryStrategy: () => null,
  });

  client.on("error", (err) => {
    logger.warn({ err: err.message }, "Redis unavailable, falling back to in-memory cache");
    ioRedisDisabled = true;
  });

  ioRedisClient = client;
  return ioRedisClient;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  try {
    const upstash = getUpstash();
    if (upstash) {
      const val = await upstash.get<T>(key);
      return val ?? null;
    }

    const io = getIORedis();
    if (io) {
      if (io.status === "wait") await io.connect();
      const raw = await io.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    }
  } catch {
    // fallback to memory store
  }

  const entry = memoryStore.get(key);
  if (!entry) return null;
  if (entry.expiresAt && entry.expiresAt < Date.now()) {
    memoryStore.delete(key);
    return null;
  }
  return JSON.parse(entry.value) as T;
}

export async function cacheSet(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  const serialized = JSON.stringify(value);
  try {
    const upstash = getUpstash();
    if (upstash) {
      await upstash.set(key, value, { ex: ttlSeconds });
      return;
    }

    const io = getIORedis();
    if (io) {
      if (io.status === "wait") await io.connect();
      await io.set(key, serialized, "EX", ttlSeconds);
      return;
    }
  } catch {
    // fallback to memory store
  }

  memoryStore.set(key, {
    value: serialized,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

export async function cacheDel(key: string): Promise<void> {
  try {
    const upstash = getUpstash();
    if (upstash) {
      await upstash.del(key);
    }
    const io = getIORedis();
    if (io) {
      if (io.status === "wait") await io.connect();
      await io.del(key);
    }
  } catch {
    // ignore
  }
  memoryStore.delete(key);
}

export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<{ allowed: boolean; remaining: number }> {
  const fullKey = `rl:${key}`;
  try {
    const upstash = getUpstash();
    if (upstash) {
      const count = await upstash.incr(fullKey);
      if (count === 1) await upstash.expire(fullKey, windowSeconds);
      return { allowed: count <= limit, remaining: Math.max(0, limit - count) };
    }

    const io = getIORedis();
    if (io) {
      if (io.status === "wait") await io.connect();
      const count = await io.incr(fullKey);
      if (count === 1) await io.expire(fullKey, windowSeconds);
      return { allowed: count <= limit, remaining: Math.max(0, limit - count) };
    }
  } catch {
    // fallback to memory store
  }

  const now = Date.now();
  const existing = memoryStore.get(fullKey);
  if (!existing || (existing.expiresAt && existing.expiresAt < now)) {
    memoryStore.set(fullKey, {
      value: "1",
      expiresAt: now + windowSeconds * 1000,
    });
    return { allowed: true, remaining: limit - 1 };
  }

  const next = Number(existing.value) + 1;
  memoryStore.set(fullKey, {
    value: String(next),
    expiresAt: existing.expiresAt,
  });
  return { allowed: next <= limit, remaining: Math.max(0, limit - next) };
}
