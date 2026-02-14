import express from 'express'
import { tdxGet } from './tdx.js'

export const apiRouter = express.Router()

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

    const out = (Array.isArray(data) ? data : []).map((r) => ({
      RouteUID: r.RouteUID,
      RouteID: r.RouteID,
      RouteName: r.RouteName,
      DepartureStopNameZh: r.DepartureStopNameZh,
      DestinationStopNameZh: r.DestinationStopNameZh,
      City: city
    }))

    res.json(out)
  } catch (err) {
    res.status(500).json({ error: String(err?.message || err) })
  }
})

apiRouter.get('/eta', async (req, res) => {
  try {
    const city = safeCity(req.query.city)
    const route = normalizeQ(req.query.route)
    if (!route) return res.status(400).json({ error: 'Missing route' })

    const data = await tdxGet(
      `/v2/Bus/EstimatedTimeOfArrival/City/${encodeURIComponent(city)}/${encodeURIComponent(route)}`,
      {
        $format: 'JSON'
      }
    )

    res.json(data)
  } catch (err) {
    res.status(500).json({ error: String(err?.message || err) })
  }
})

apiRouter.get('/realtime', async (req, res) => {
  try {
    const city = safeCity(req.query.city)
    const route = normalizeQ(req.query.route)
    if (!route) return res.status(400).json({ error: 'Missing route' })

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

    res.json({ a1, a2 })
  } catch (err) {
    res.status(500).json({ error: String(err?.message || err) })
  }
})
