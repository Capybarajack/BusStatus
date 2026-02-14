import express from 'express'
import { tdxGet } from './tdx.js'
import { createCache } from './cache.js'

export const apiRouter = express.Router()

// Cache results to reduce TDX rate-limit hits.
// - routes search: 60s
// - eta: 8s
// - realtime: 8s
const cache = createCache({ max: 300, defaultTtlMs: 30_000 })

apiRouter.get('/health', (_req, res) => {
  res.json({ ok: true })
})

// City names are in English in TDX paths (e.g., Taipei, NewTaipei)
function safeCity(city) {
  return String(city || 'Taipei').replace(/[^A-Za-z]/g, '') || 'Taipei'
}

function normalizeQ(q) {
  return String(q || '').trim().slice(0, 32)
}

apiRouter.get('/routes', async (req, res) => {
  try {
    const city = safeCity(req.query.city)
    const q = normalizeQ(req.query.q)
    if (!q) return res.json([])

    // Basic server-side throttling (protect TDX + your key).
    // If a client hammers, force a short cooldown.
    const now = Date.now()
    const ip = req.ip || 'unknown'
    apiRouter._lastHit = apiRouter._lastHit || new Map()
    const last = apiRouter._lastHit.get(ip) || 0
    apiRouter._lastHit.set(ip, now)
    if (now - last < 650) {
      return res.status(429).json({ error: 'RATE_LIMIT_LOCAL', message: 'Too many searches. Slow down a bit.' })
    }

    const cacheKey = `routes:${city}:${q}`

    const out = await cache.wrap(
      cacheKey,
      async () => {
        // Try server-side filter first.
        const filterContains = `contains(RouteName/Zh_tw,'${q.replace(/'/g, "''")}')`

        let data
        try {
          data = await tdxGet(`/v2/Bus/Route/City/${encodeURIComponent(city)}`, {
            $top: 60,
            $format: 'JSON',
            $filter: filterContains
          })

          // If filter is unsupported, TDX may return error object; ensure array.
          if (!Array.isArray(data)) throw new Error('Filter not supported')
        } catch {
          // Fallback: fetch a larger page and filter on the server.
          const raw = await tdxGet(`/v2/Bus/Route/City/${encodeURIComponent(city)}`, {
            $top: 200,
            $format: 'JSON'
          })

          const qq = q.toLowerCase()
          data = (Array.isArray(raw) ? raw : []).filter((r) => {
            const name = r?.RouteName?.Zh_tw || ''
            return String(name).toLowerCase().includes(qq)
          })
          data = data.slice(0, 80)
        }

        return (Array.isArray(data) ? data : []).map((r) => ({
          RouteUID: r.RouteUID,
          RouteID: r.RouteID,
          RouteName: r.RouteName,
          DepartureStopNameZh: r.DepartureStopNameZh,
          DestinationStopNameZh: r.DestinationStopNameZh,
          City: city
        }))
      },
      60_000
    )

    res.json(out)
  } catch (err) {
    const status = err?.status === 429 ? 429 : 500
    res.status(status).json({
      error: String(err?.message || err),
      status,
      retryAfter: err?.retryAfter || null
    })
  }
})

apiRouter.get('/eta', async (req, res) => {
  try {
    const city = safeCity(req.query.city)
    const route = normalizeQ(req.query.route)
    if (!route) return res.status(400).json({ error: 'Missing route' })

    const cacheKey = `eta:${city}:${route}`
    const coolKey = `cool:${cacheKey}`

    const cool = cache.get(coolKey)
    if (cool) {
      res.setHeader('retry-after', String(cool.retryAfterSec || 12))
      return res.status(429).json({ error: 'TDX_RATE_LIMIT', status: 429, retryAfter: String(cool.retryAfterSec || 12) })
    }

    const data = await cache.wrap(
      cacheKey,
      async () => {
        try {
          return await tdxGet(
            `/v2/Bus/EstimatedTimeOfArrival/City/${encodeURIComponent(city)}/${encodeURIComponent(route)}`,
            {
              $format: 'JSON'
            }
          )
        } catch (e) {
          if (e?.status === 429) {
            const ra = Number(e?.retryAfter || 12) || 12
            cache.set(coolKey, { retryAfterSec: ra }, ra * 1000)
          }
          throw e
        }
      },
      8_000
    )

    res.json(data)
  } catch (err) {
    const status = err?.status === 429 ? 429 : 500
    if (status === 429 && err?.retryAfter) res.setHeader('retry-after', String(err.retryAfter))
    res.status(status).json({
      error: String(err?.message || err),
      status,
      retryAfter: err?.retryAfter || null
    })
  }
})

apiRouter.get('/realtime', async (req, res) => {
  try {
    const city = safeCity(req.query.city)
    const route = normalizeQ(req.query.route)
    if (!route) return res.status(400).json({ error: 'Missing route' })

    const cacheKey = `rt:${city}:${route}`
    const coolKey = `cool:${cacheKey}`

    const cool = cache.get(coolKey)
    if (cool) {
      res.setHeader('retry-after', String(cool.retryAfterSec || 12))
      return res.status(429).json({ error: 'TDX_RATE_LIMIT', status: 429, retryAfter: String(cool.retryAfterSec || 12) })
    }

    const data = await cache.wrap(
      cacheKey,
      async () => {
        try {
          const [a1, a2] = await Promise.all([
            tdxGet(
              `/v2/Bus/RealTimeByFrequency/City/${encodeURIComponent(city)}/${encodeURIComponent(route)}`,
              { $format: 'JSON' }
            ).catch(() => []),
            tdxGet(
              `/v2/Bus/RealTimeNearStop/City/${encodeURIComponent(city)}/${encodeURIComponent(route)}`,
              { $format: 'JSON' }
            ).catch(() => [])
          ])
          return { a1, a2 }
        } catch (e) {
          if (e?.status === 429) {
            const ra = Number(e?.retryAfter || 12) || 12
            cache.set(coolKey, { retryAfterSec: ra }, ra * 1000)
          }
          throw e
        }
      },
      8_000
    )

    res.json(data)
  } catch (err) {
    const status = err?.status === 429 ? 429 : 500
    if (status === 429 && err?.retryAfter) res.setHeader('retry-after', String(err.retryAfter))
    res.status(status).json({
      error: String(err?.message || err),
      status,
      retryAfter: err?.retryAfter || null
    })
  }
})
