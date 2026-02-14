// Tiny in-memory cache + in-flight de-dup for TDX calls

export function createCache({ max = 200, defaultTtlMs = 30_000 } = {}) {
  const map = new Map() // key -> { value, exp }
  const inflight = new Map() // key -> Promise

  function now() {
    return Date.now()
  }

  function get(key) {
    const it = map.get(key)
    if (!it) return null
    if (it.exp && it.exp <= now()) {
      map.delete(key)
      return null
    }
    return it.value
  }

  function set(key, value, ttlMs = defaultTtlMs) {
    if (map.size >= max) {
      // delete oldest
      const oldest = map.keys().next().value
      if (oldest !== undefined) map.delete(oldest)
    }
    map.set(key, { value, exp: now() + ttlMs })
  }

  async function wrap(key, fn, ttlMs = defaultTtlMs) {
    const cached = get(key)
    if (cached !== null) return cached

    if (inflight.has(key)) return inflight.get(key)

    const p = (async () => {
      try {
        const v = await fn()
        set(key, v, ttlMs)
        return v
      } finally {
        inflight.delete(key)
      }
    })()

    inflight.set(key, p)
    return p
  }

  return { get, set, wrap }
}
