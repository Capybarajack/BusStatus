const TOKEN_ENDPOINT = 'https://tdx.transportdata.tw/auth/realms/TDXConnect/protocol/openid-connect/token'
const API_BASE = 'https://tdx.transportdata.tw/api/basic'

let cached = {
  token: null,
  expiresAtMs: 0
}

function requiredEnv(name) {
  const v = process.env[name]
  if (!v) throw new Error(`Missing env var: ${name}`)
  return v
}

async function fetchAccessToken() {
  const clientId = requiredEnv('TDX_CLIENT_ID')
  const clientSecret = requiredEnv('TDX_CLIENT_SECRET')

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret
  })

  const res = await fetch(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      // gzip is universally supported; br may not be decoded in all node envs.
      'accept-encoding': 'gzip'
    },
    body,
    signal: AbortSignal.timeout(25_000)
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`TDX token error: ${res.status} ${res.statusText} ${text}`)
  }

  const j = await res.json()
  const expiresIn = Number(j.expires_in || 86400)
  const refreshEarlySec = 300

  cached.token = j.access_token
  cached.expiresAtMs = Date.now() + Math.max(0, (expiresIn - refreshEarlySec)) * 1000

  return cached.token
}

export async function getAccessToken() {
  if (cached.token && cached.expiresAtMs > Date.now()) return cached.token
  return fetchAccessToken()
}

export async function tdxGet(apiPath, query = {}) {
  const token = await getAccessToken()

  const url = new URL(API_BASE + apiPath)
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === '') continue
    url.searchParams.set(k, String(v))
  }

  const res = await fetch(url, {
    headers: {
      authorization: `Bearer ${token}`,
      'accept-encoding': 'gzip'
    },
    signal: AbortSignal.timeout(25_000)
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    const retryAfter = res.headers.get('retry-after')

    // Preserve HTTP code so the frontend can react (esp. 429).
    const e = new Error(`TDX API error: ${res.status} ${res.statusText} ${text}`)
    e.status = res.status
    if (retryAfter) e.retryAfter = retryAfter
    throw e
  }

  return res.json()
}
