// Counts failed attempts per key within a time window. Kept in memory, so limits reset on restart.
export function createAttemptLimiter({ limit, windowMs }) {
  const attempts = new Map();

  function current(key) {
    const entry = attempts.get(key);
    if (entry && Date.now() - entry.start > windowMs) {
      attempts.delete(key);
      return null;
    }
    return entry || null;
  }

  return {
    isBlocked(key) {
      const entry = current(key);
      return Boolean(entry) && entry.count >= limit;
    },
    recordFailure(key) {
      const entry = current(key);
      if (entry) entry.count += 1;
      else attempts.set(key, { count: 1, start: Date.now() });
    },
    reset(key) {
      attempts.delete(key);
    }
  };
}
