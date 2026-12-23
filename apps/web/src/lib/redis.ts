import { Redis } from '@upstash/redis';
import type { RedisEval } from './auth/rate-limit';

export interface RedisLike extends RedisEval {
  get<T = string>(key: string): Promise<T | null>;
  set(key: string, value: string, options?: { ex?: number }): Promise<unknown>;
  del(...keys: string[]): Promise<number>;
  ttl(key: string): Promise<number>;
  exists(...keys: string[]): Promise<number>;
}

interface MemoryEntry {
  value: string;
  expiresAt: number | null;
}

function createInMemoryRedis(): RedisLike {
  const globalForRedis = globalThis as typeof globalThis & {
    __allmartMemoryRedis?: Map<string, MemoryEntry>;
  };
  if (!globalForRedis.__allmartMemoryRedis) {
    globalForRedis.__allmartMemoryRedis = new Map();
  }
  const store = globalForRedis.__allmartMemoryRedis;

  const getValidEntry = (key: string): MemoryEntry | null => {
    const entry = store.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && Date.now() > entry.expiresAt) {
      store.delete(key);
      return null;
    }
    return entry;
  };

  return {
    async get<T = string>(key: string): Promise<T | null> {
      const entry = getValidEntry(key);
      return entry ? (entry.value as unknown as T) : null;
    },
    async set(key: string, value: string, options?: { ex?: number }) {
      const expiresAt =
        options?.ex && options.ex > 0 ? Date.now() + options.ex * 1000 : null;
      store.set(key, { value: String(value), expiresAt });
      return 'OK';
    },
    async del(...keys: string[]) {
      let count = 0;
      for (const k of keys) {
        if (store.delete(k)) count += 1;
      }
      return count;
    },
    async ttl(key: string) {
      const entry = getValidEntry(key);
      if (!entry || entry.expiresAt === null) return -1;
      return Math.max(0, Math.ceil((entry.expiresAt - Date.now()) / 1000));
    },
    async exists(...keys: string[]) {
      let count = 0;
      for (const k of keys) {
        if (getValidEntry(k) !== null) count += 1;
      }
      return count;
    },
    async eval(_script: string, _numkeys: number, ...args: string[]) {
      const key = args[0] ?? '';
      const limit = Number(args[1] ?? '10');
      const ttlSeconds = Number(args[2] ?? '900');
      const entry = getValidEntry(key);
      const current = entry ? Number(entry.value) : 0;

      if (current >= limit) {
        const retry =
          entry && entry.expiresAt !== null
            ? Math.max(1, Math.ceil((entry.expiresAt - Date.now()) / 1000))
            : ttlSeconds;
        return [0, retry];
      }

      const next = current + 1;
      const expiresAt = entry
        ? entry.expiresAt
        : Date.now() + ttlSeconds * 1000;
      store.set(key, { value: String(next), expiresAt });
      return [1, 0];
    },
  };
}

let redisClient: Redis | RedisLike | null = null;

/**
 * Returns a singleton @upstash/redis REST client configured from
 * UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN (with KV_REST_API_* fallback),
 * or an in-memory fallback in non-production when Redis env vars are not set.
 */
export function getRedis(): Redis | RedisLike {
  if (redisClient !== null) {
    return redisClient;
  }

  const url = process.env['UPSTASH_REDIS_REST_URL'] ?? process.env['KV_REST_API_URL'];
  const token = process.env['UPSTASH_REDIS_REST_TOKEN'] ?? process.env['KV_REST_API_TOKEN'];

  if (!url || !token) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN must be set');
    }
    redisClient = createInMemoryRedis();
    return redisClient;
  }

  redisClient = Redis.fromEnv();
  return redisClient;
}

export async function redisDisconnect(): Promise<void> {
  redisClient = null;
}
