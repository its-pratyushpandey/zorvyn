const { parseBool, parsePositiveInt } = require('../utils/parse');

const DEFAULT_TTL_MS = 15_000;
const DEFAULT_MAX_ENTRIES = 200;

const CACHE_ENABLED =
  process.env.NODE_ENV !== 'test' &&
  parseBool(process.env.ENABLE_INSIGHTS_CACHE, true);

const CACHE_TTL_MS = parsePositiveInt(process.env.INSIGHTS_CACHE_TTL_MS, DEFAULT_TTL_MS);
const CACHE_MAX_ENTRIES = parsePositiveInt(process.env.INSIGHTS_CACHE_MAX_ENTRIES, DEFAULT_MAX_ENTRIES);

const cacheStore = new Map();
const inflightStore = new Map();

const stableSerialize = (value) => {
  if (value === null || value === undefined) return 'null';

  if (value instanceof Date) {
    return JSON.stringify(value.toISOString());
  }

  if (Array.isArray(value)) {
    return `[${value.map((item) => stableSerialize(item)).join(',')}]`;
  }

  if (typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stableSerialize(value[key])}`).join(',')}}`;
  }

  return JSON.stringify(value);
};

const buildInsightsCacheKey = (scope, payload = {}) => {
  return `${scope}:${stableSerialize(payload)}`;
};

const getFromInsightsCache = (key) => {
  if (!CACHE_ENABLED) return null;

  const entry = cacheStore.get(key);
  if (!entry) return null;

  if (entry.expiresAt <= Date.now()) {
    cacheStore.delete(key);
    return null;
  }

  return entry.value;
};

const pruneExpiredEntries = () => {
  const now = Date.now();
  for (const [entryKey, entry] of cacheStore.entries()) {
    if (entry.expiresAt <= now) {
      cacheStore.delete(entryKey);
    }
  }
};

const setInInsightsCache = (key, value) => {
  if (!CACHE_ENABLED) return value;

  pruneExpiredEntries();

  while (cacheStore.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = cacheStore.keys().next().value;
    if (!oldestKey) break;
    cacheStore.delete(oldestKey);
  }

  cacheStore.set(key, {
    value,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });

  return value;
};

const getOrSetInsightsCache = async (key, computeFn) => {
  if (!CACHE_ENABLED) {
    return computeFn();
  }

  const cached = getFromInsightsCache(key);
  if (cached !== null) {
    return cached;
  }

  const inflight = inflightStore.get(key);
  if (inflight) {
    return inflight;
  }

  const computePromise = Promise.resolve()
    .then(() => computeFn())
    .then((value) => setInInsightsCache(key, value))
    .finally(() => {
      inflightStore.delete(key);
    });

  inflightStore.set(key, computePromise);
  return computePromise;
};

const clearInsightsCache = () => {
  cacheStore.clear();
  inflightStore.clear();
};

module.exports = {
  buildInsightsCacheKey,
  getOrSetInsightsCache,
  clearInsightsCache,
};
