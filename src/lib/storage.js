const KEY = {
  fav: 'busstatus:favorites:v1',
  lastCity: 'busstatus:lastCity:v1',
  favStop: 'busstatus:favStop:v1'
}

export function loadFavorites() {
  try {
    const raw = localStorage.getItem(KEY.fav)
    const arr = JSON.parse(raw || '[]')
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

export function saveFavorites(list) {
  localStorage.setItem(KEY.fav, JSON.stringify(list))
}

export function toggleFavorite(routeItem) {
  const favs = loadFavorites()
  const id = routeItem?.RouteUID || `${routeItem?.City}:${routeItem?.RouteName?.Zh_tw}`
  const idx = favs.findIndex((x) => (x?.RouteUID || `${x?.City}:${x?.RouteName?.Zh_tw}`) === id)
  if (idx >= 0) {
    favs.splice(idx, 1)
  } else {
    favs.unshift(routeItem)
  }
  saveFavorites(favs)
  return favs
}

export function isFavorite(routeItem) {
  const favs = loadFavorites()
  const id = routeItem?.RouteUID || `${routeItem?.City}:${routeItem?.RouteName?.Zh_tw}`
  return favs.some((x) => (x?.RouteUID || `${x?.City}:${x?.RouteName?.Zh_tw}`) === id)
}

export function getLastCity(defaultCity = 'Taipei') {
  return localStorage.getItem(KEY.lastCity) || defaultCity
}

export function setLastCity(city) {
  localStorage.setItem(KEY.lastCity, city)
}

export function getFavoriteStop() {
  return (localStorage.getItem(KEY.favStop) || '').trim()
}

export function setFavoriteStop(name) {
  const v = String(name || '').trim()
  if (!v) {
    localStorage.removeItem(KEY.favStop)
    return ''
  }
  localStorage.setItem(KEY.favStop, v)
  return v
}

export function clearFavoriteStop() {
  localStorage.removeItem(KEY.favStop)
}
