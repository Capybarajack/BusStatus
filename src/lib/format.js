export function routeAccent(routeNameZh) {
  const s = String(routeNameZh || '')
  if (s.startsWith('紅')) return 'accent-red'
  if (s.startsWith('藍')) return 'accent-blue'
  if (s.startsWith('綠')) return 'accent-green'
  if (s.startsWith('棕')) return 'accent-brown'
  if (s.startsWith('橘')) return 'accent-orange'
  if (/^\d/.test(s)) return 'accent-indigo'
  return 'accent-ink'
}

export function etaBadge(eta) {
  // eta: seconds or null
  if (eta === null || eta === undefined) return { text: '—', tone: 'muted' }
  const m = Math.max(0, Math.round(Number(eta) / 60))
  if (!Number.isFinite(m)) return { text: '—', tone: 'muted' }
  if (m <= 0) return { text: '進站', tone: 'hot' }
  return { text: `${m} 分`, tone: m <= 3 ? 'hot' : m <= 8 ? 'warm' : 'cool' }
}

export function stopStatusLabel(code) {
  const n = Number(code)
  if (n === 1) return '未發'
  if (n === 2) return '不停'
  if (n === 3) return '末班過'
  if (n === 4) return '停駛'
  return null
}

function normStopName(s) {
  return String(s || '')
    .replace(/[\s　]/g, '')
    .replace(/[（(].*?[）)]/g, '')
    .replace(/站$/g, '')
    .trim()
}

export function pickEtaToFavoriteStop(etaRows, favoriteStopName, direction = null) {
  const fav = normStopName(favoriteStopName)
  if (!fav) return null

  const allRows = Array.isArray(etaRows) ? etaRows : []
  const rows = direction === 0 || direction === 1
    ? allRows.filter((r) => Number(r?.Direction) === Number(direction))
    : allRows

  let matches = rows.filter((r) => normStopName(r?.StopName?.Zh_tw) === fav)
  if (!matches.length) {
    matches = rows.filter((r) => {
      const n = normStopName(r?.StopName?.Zh_tw)
      return n && (n.includes(fav) || fav.includes(n))
    })
  }
  if (!matches.length) return { text: `${favoriteStopName} · 無此站`, tone: 'muted' }

  // Prefer normal rows with EstimateTime.
  const normal = matches
    .filter((r) => Number(r?.StopStatus) === 0 && r?.EstimateTime !== null && r?.EstimateTime !== undefined)
    .map((r) => ({
      dir: Number(r?.Direction ?? 0),
      sec: Number(r?.EstimateTime)
    }))
    .filter((x) => Number.isFinite(x.sec))

  if (normal.length) {
    normal.sort((a, b) => a.sec - b.sec)
    const best = normal[0]
    const m = Math.max(0, Math.round(best.sec / 60))
    const dirLabel = direction === 0 || direction === 1
      ? (Number(direction) === 1 ? '返' : '去')
      : (best.dir === 1 ? '返' : '去')
    const mm = m <= 0 ? '進站' : `${m} 分`
    const tone = m <= 3 ? 'hot' : m <= 8 ? 'warm' : 'cool'
    return { text: `${favoriteStopName} · ${dirLabel} ${mm}`, tone }
  }

  // Otherwise show a status label if any.
  const st = stopStatusLabel(matches[0]?.StopStatus)
  return { text: `${favoriteStopName} · ${st || '—'}`, tone: 'muted' }
}

export function fmtClock(ts = Date.now()) {
  const d = new Date(ts)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}
