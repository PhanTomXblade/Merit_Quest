import { Redis as UpstashRedis } from "@upstash/redis";
import IORedis from "ioredis";
import { logger } from "./logger";

interface CacheEntry {
  value: string;
  expiresAt: number | null;
}

const memoryStore = new Map<string, CacheEntry>();

const REDIS_COOLDOWN_MS = 30_000;
const MAX_MEMORY_ENTRIES = 1_000;

const RATE_LIMIT_LUA = `
  local current = redis.call("INCR", KEYS[1])
  if current == 1 then
    redis.call("EXPIRE", KEYS[1], ARGV[1])
  end
  return current
`;

let ioRedisClient: IORedis | null = null;
let upstashClient: UpstashRedis | null = null;
let ioRedisRetryAfter = 0;

function memorySet(key: string, value: string, expiresAt: number | null): void {
  if (!memoryStore.has(key) && memoryStore.size >= MAX_MEMORY_ENTRIES) {
    const now = Date.now();
    for (const [k, entry] of memoryStore.entries()) {
      if (entry.expiresAt && entry.expiresAt < now) {
        memoryStore.delete(k);
      }
    }
    if (memoryStore.size >= MAX_MEMORY_ENTRIES) {
      const oldestKey = memoryStore.keys().next().value;
      if (oldestKey !== undefined) {
        memoryStore.delete(oldestKey);
      }
    }
  }
  memoryStore.set(key, { value, expiresAt });
}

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
  if (Date.now() < ioRedisRetryAfter) return null;
  if (ioRedisClient && (ioRedisClient.status === "end" || ioRedisClient.status === "close")) {
    ioRedisClient = null;
  }
  if (ioRedisClient) return ioRedisClient;
  const url = process.env.REDIS_URL;
  if (!url) return null;

  const client = new IORedis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    connectTimeout: 3_000,
    commandTimeout: 3_000,
    enableOfflineQueue: false,
    retryStrategy: () => null,
  });

  client.on("error", (err) => {
    if (Date.now() >= ioRedisRetryAfter) {
      logger.warn(
        { err: err.message },
        "Redis unavailable, falling back to in-memory cache (will retry after cooldown)",
      );
    }
    ioRedisRetryAfter = Date.now() + REDIS_COOLDOWN_MS;
    client.disconnect();
    if (ioRedisClient === client) {
      ioRedisClient = null;
    }
  });

  client.on("ready", () => {
    ioRedisRetryAfter = 0;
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

  memorySet(key, serialized, Date.now() + ttlSeconds * 1000);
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
      const count = Number(await io.eval(RATE_LIMIT_LUA, 1, fullKey, String(windowSeconds)));
      return { allowed: count <= limit, remaining: Math.max(0, limit - count) };
    }
  } catch {
    // fallback to memory store
  }

  const now = Date.now();
  const existing = memoryStore.get(fullKey);
  if (!existing || (existing.expiresAt && existing.expiresAt < now)) {
    memorySet(fullKey, "1", now + windowSeconds * 1000);
    return { allowed: true, remaining: limit - 1 };
  }

  const next = Number(existing.value) + 1;
  memorySet(fullKey, String(next), existing.expiresAt);
  return { allowed: next <= limit, remaining: Math.max(0, limit - next) };
}
