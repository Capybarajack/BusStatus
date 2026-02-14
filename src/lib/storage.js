const KEY = {
  fav: 'busstatus:favorites:v1',
  lastCity: 'busstatus:lastCity:v1',
  // v1 single stop (legacy)
  favStop: 'busstatus:favStop:v1',
  // v2 up to 5 stops (new)
  favStops: 'busstatus:favStops:v2',
  favDir: 'busstatus:favDir:v1',
  lastQueryByCity: 'busstatus:lastQueryByCity:v1'
}

function baseId(routeItem) {
  return routeItem?.RouteUID || `${routeItem?.City}:${routeItem?.RouteName?.Zh_tw}`
}

function favKey(routeItem, direction) {
  const d = direction === 0 || direction === 1 ? String(direction) : '0'
  return `${baseId(routeItem)}::${d}`
}

function normalizeFavEntry(routeItem, direction) {
  return {
    ...routeItem,
    Direction: direction === 0 || direction === 1 ? Number(direction) : 0
  }
}

export function loadFavorites() {
  try {
    const raw = localStorage.getItem(KEY.fav)
    const arr = JSON.parse(raw || '[]')
    const list = Array.isArray(arr) ? arr : []

    // Migrate old schema (no Direction) -> two entries (0 and 1)
    let changed = false
    const out = []
    for (const it of list) {
      if (it && (it.Direction === 0 || it.Direction === 1)) {
        out.push(it)
        continue
      }
      if (it) {
        changed = true
        out.push(normalizeFavEntry(it, 0), normalizeFavEntry(it, 1))
      }
    }

    if (changed) saveFavorites(dedupeFavorites(out))
    return dedupeFavorites(changed ? out : list)
  } catch {
    return []
  }
}

export function saveFavorites(list) {
  localStorage.setItem(KEY.fav, JSON.stringify(list))
}

function dedupeFavorites(list) {
  const seen = new Set()
  const out = []
  for (const it of Array.isArray(list) ? list : []) {
    const key = favKey(it, it?.Direction)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(it)
  }
  return out
}

export function toggleFavorite(routeItem, direction = 0) {
  const favs = loadFavorites()
  const key = favKey(routeItem, direction)
  const idx = favs.findIndex((x) => favKey(x, x?.Direction) === key)
  if (idx >= 0) {
    favs.splice(idx, 1)
  } else {
    favs.unshift(normalizeFavEntry(routeItem, direction))
  }
  const out = dedupeFavorites(favs)
  saveFavorites(out)
  return out
}

export function toggleFavoriteBoth(routeItem) {
  const favs = loadFavorites()
  const k0 = favKey(routeItem, 0)
  const k1 = favKey(routeItem, 1)
  const has0 = favs.some((x) => favKey(x, x?.Direction) === k0)
  const has1 = favs.some((x) => favKey(x, x?.Direction) === k1)

  let next = favs
  if (has0 || has1) {
    next = favs.filter((x) => {
      const k = favKey(x, x?.Direction)
      return k !== k0 && k !== k1
    })
  } else {
    next = [normalizeFavEntry(routeItem, 0), normalizeFavEntry(routeItem, 1), ...favs]
  }

  const out = dedupeFavorites(next)
  saveFavorites(out)
  return out
}

export function isFavorite(routeItem, direction = null) {
  const favs = loadFavorites()
  if (direction === 0 || direction === 1) {
    const key = favKey(routeItem, direction)
    return favs.some((x) => favKey(x, x?.Direction) === key)
  }
  // any direction
  const bid = baseId(routeItem)
  return favs.some((x) => baseId(x) === bid)
}

export function getLastCity(defaultCity = 'Taipei') {
  return localStorage.getItem(KEY.lastCity) || defaultCity
}

export function setLastCity(city) {
  localStorage.setItem(KEY.lastCity, city)
}

function uniqStops(list) {
  const seen = new Set()
  const out = []
  for (const s of Array.isArray(list) ? list : []) {
    const v = String(s || '').trim()
    if (!v) continue
    const k = v
    if (seen.has(k)) continue
    seen.add(k)
    out.push(v)
  }
  return out
}

export function getFavoriteStops() {
  // migrate legacy single-stop -> v2 list
  const legacy = (localStorage.getItem(KEY.favStop) || '').trim()

  try {
    const raw = localStorage.getItem(KEY.favStops)
    const arr = JSON.parse(raw || '[]')
    const list = uniqStops(arr)

    if (!list.length && legacy) {
      const next = [legacy]
      localStorage.setItem(KEY.favStops, JSON.stringify(next))
      return next
    }

    return list.slice(0, 5)
  } catch {
    if (legacy) return [legacy]
    return []
  }
}

export function setFavoriteStops(list) {
  const out = uniqStops(list).slice(0, 5)
  localStorage.setItem(KEY.favStops, JSON.stringify(out))
  return out
}

export function setPrimaryFavoriteStop(name) {
  const v = String(name || '').trim()
  if (!v) return ''
  const list = getFavoriteStops().filter((x) => x !== v)
  const out = [v, ...list].slice(0, 5)
  setFavoriteStops(out)
  return out[0] || ''
}

export function toggleFavoriteStop(name) {
  const v = String(name || '').trim()
  if (!v) return getFavoriteStops()

  const list = getFavoriteStops()
  const idx = list.findIndex((x) => x === v)

  if (idx >= 0) {
    list.splice(idx, 1)
    return setFavoriteStops(list)
  }

  if (list.length >= 5) {
    // keep unchanged
    return list
  }

  // Add as primary (most recent)
  const out = [v, ...list].slice(0, 5)
  return setFavoriteStops(out)
}

export function clearFavoriteStops() {
  localStorage.removeItem(KEY.favStops)
  localStorage.removeItem(KEY.favStop)
}

// Backward compatible names used by current UI
export function getFavoriteStop() {
  return getFavoriteStops()[0] || ''
}

export function setFavoriteStop(name) {
  return setPrimaryFavoriteStop(name)
}

export function clearFavoriteStop() {
  clearFavoriteStops()
}

export function getFavoriteDirection(defaultDir = 0) {
  const v = localStorage.getItem(KEY.favDir)
  return v === '1' ? 1 : 0
}

export function setFavoriteDirection(dir) {
  const d = dir === 1 ? '1' : '0'
  localStorage.setItem(KEY.favDir, d)
  return Number(d)
}

export function getLastQuery(city) {
  try {
    const raw = localStorage.getItem(KEY.lastQueryByCity)
    const obj = JSON.parse(raw || '{}')
    return String(obj?.[city] || '')
  } catch {
    return ''
  }
}

export function setLastQuery(city, q) {
  try {
    const raw = localStorage.getItem(KEY.lastQueryByCity)
    const obj = JSON.parse(raw || '{}')
    obj[city] = String(q || '').slice(0, 32)
    localStorage.setItem(KEY.lastQueryByCity, JSON.stringify(obj))
  } catch {
    // ignore
  }
}

export function clearLastQuery(city) {
  try {
    const raw = localStorage.getItem(KEY.lastQueryByCity)
    const obj = JSON.parse(raw || '{}')
    delete obj[city]
    localStorage.setItem(KEY.lastQueryByCity, JSON.stringify(obj))
  } catch {
    // ignore
  }
}
