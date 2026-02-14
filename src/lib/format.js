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

export function fmtClock(ts = Date.now()) {
  const d = new Date(ts)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}
