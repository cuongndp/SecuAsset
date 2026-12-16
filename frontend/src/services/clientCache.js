const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 phút cho dữ liệu danh mục / cấu hình (Nhóm 1)

const valueCache = new Map(); // key -> { data, expiresAt }
const inflightCache = new Map(); // key -> Promise
const invalidationSeqs = new Map(); // keyOrPrefix -> seq

let mutationSeq = 0;
let clearSeq = 0;

function cloneCachedValue(value) {
  if (Array.isArray(value)) return [...value];
  if (value && typeof value === 'object') return { ...value };
  return value;
}

function getMatchingInvalidationSeq(key) {
  let maxSeq = 0;
  for (const [prefix, seq] of invalidationSeqs.entries()) {
    if (key.startsWith(prefix) && seq > maxSeq) {
      maxSeq = seq;
    }
  }
  return maxSeq;
}

/**
 * Cache in-memory theo key kèm TTL và gộp request trùng nhau (in-flight deduplication).
 * An toàn với trường hợp logout/mutate xảy ra trong lúc request đang chạy.
 */
export async function cachedFetch(key, fetcher, { ttlMs = DEFAULT_TTL_MS, force = false } = {}) {
  if (!force) {
    const entry = valueCache.get(key);
    if (entry && entry.expiresAt > Date.now()) {
      return cloneCachedValue(entry.data);
    }
    if (inflightCache.has(key)) {
      const data = await inflightCache.get(key);
      return cloneCachedValue(data);
    }
  }

  const startClearSeq = clearSeq;
  const startInvalidationSeq = getMatchingInvalidationSeq(key);

  const promise = Promise.resolve()
    .then(fetcher)
    .then((data) => {
      const stillValid =
        clearSeq === startClearSeq &&
        getMatchingInvalidationSeq(key) === startInvalidationSeq;

      if (stillValid) {
        valueCache.set(key, {
          data,
          expiresAt: Date.now() + ttlMs,
        });
      }
      return data;
    })
    .finally(() => {
      if (inflightCache.get(key) === promise) {
        inflightCache.delete(key);
      }
    });

  inflightCache.set(key, promise);
  const result = await promise;
  return cloneCachedValue(result);
}

export function invalidateClientCache(key) {
  invalidationSeqs.set(key, ++mutationSeq);
  valueCache.delete(key);
  inflightCache.delete(key);
}

export function invalidateClientCacheByPrefix(prefix) {
  invalidationSeqs.set(prefix, ++mutationSeq);
  for (const key of valueCache.keys()) {
    if (key.startsWith(prefix)) valueCache.delete(key);
  }
  for (const key of inflightCache.keys()) {
    if (key.startsWith(prefix)) inflightCache.delete(key);
  }
}

export function clearClientCache() {
  clearSeq += 1;
  valueCache.clear();
  inflightCache.clear();
  invalidationSeqs.clear();
}
