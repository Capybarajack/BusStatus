async function jget(url) {
  const res = await fetch(url)
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(text || `HTTP ${res.status}`)
  }
  return res.json()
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
