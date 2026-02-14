async function jget(url) {
  const res = await fetch(url)
  const ct = res.headers.get('content-type') || ''

  const parseBody = async () => {
    if (ct.includes('application/json')) return res.json().catch(() => null)
    const t = await res.text().catch(() => '')
    return t || null
  }

  if (!res.ok) {
    const body = await parseBody()
    const msg = typeof body === 'string' ? body : (body?.error || body?.message || '')
    const e = new Error(msg || `HTTP ${res.status}`)
    e.status = res.status
    e.retryAfter = res.headers.get('retry-after') || body?.retryAfter || null
    e.body = body
    throw e
  }

  return parseBody()
}

export async function searchRoutes({ city, q }) {
  return jget(`/api/routes?city=${encodeURIComponent(city)}&q=${encodeURIComponent(q)}`)
}

export async function getEta({ city, route }) {
  return jget(`/api/eta?city=${encodeURIComponent(city)}&route=${encodeURIComponent(route)}`)
}

export async function getRealtime({ city, route }) {
  return jget(`/api/realtime?city=${encodeURIComponent(city)}&route=${encodeURIComponent(route)}`)
}
