/** Fixed-window limiter held in memory, which is enough for a single container. */
export function createRateLimiter(limit: number, windowMs: number) {
  let windowStart = 0
  const hits = new Map<string, number>()
  return (key: string, now = Date.now()) => {
    if (now - windowStart >= windowMs) {
      windowStart = now
      hits.clear()
    }
    const count = (hits.get(key) ?? 0) + 1
    hits.set(key, count)
    return count <= limit
  }
}
