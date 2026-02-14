import { el } from '../lib/dom'
import { getEta } from '../lib/api'
import { etaBadge, stopStatusLabel, fmtClock } from '../lib/format'
import { getFavoriteStops, toggleFavoriteStop } from '../lib/storage'
import { toast } from '../components/toast'

export function renderRoute(root, { city, route, dir: initialDir }) {
  const shell = el('div', { class: 'shell shell-route' })
  const app = el('div', { class: 'app' })

  const back = el('button', {
    class: 'icon-btn',
    onclick: () => history.length ? history.back() : (location.hash = `#/?city=${encodeURIComponent(city)}`)
  }, '←')

  const title = el('div', { class: 'routeTitle' },
    el('div', { class: 'routeTitle-no' }, route || '—'),
    el('div', { class: 'routeTitle-sub' }, city)
  )

  const info = el('button', { class: 'icon-btn', onclick: () => toast('資訊面板（可擴充）', 'info') }, 'i')

  const header = el('div', { class: 'routeHeader' }, back, title, info)

  let dir = initialDir === '1' ? 1 : 0

  const tabs = el('div', { class: 'tabs' },
    el('button', { class: `tab ${dir === 0 ? 'tab-on' : ''}`, 'data-dir': '0' }, '去程'),
    el('button', { class: `tab ${dir === 1 ? 'tab-on' : ''}`, 'data-dir': '1' }, '返程')
  )

  const list = el('div', { class: 'stopList' })

  const footer = el('div', { class: 'routeFooter' },
    el('div', { class: 'updated', id: 'updated' }, '—'),
    el('button', { class: 'refresh', id: 'refresh' }, '更新')
  )

  app.append(header, tabs, list, footer)
  shell.append(app)
  root.append(shell)

  let lastData = []
  let favStops = getFavoriteStops()

  const canon = (s) =>
    String(s || '')
      .replace(/[\s　]/g, '')
      .replace(/[（(].*?[）)]/g, '')
      .replace(/站$/g, '')
      .trim()

  function setDir(next) {
    dir = next
    tabs.querySelectorAll('.tab').forEach((b) => b.classList.toggle('tab-on', Number(b.dataset.dir) === dir))
    paint()
  }

  tabs.addEventListener('click', (e) => {
    const btn = e.target.closest('.tab')
    if (!btn) return
    setDir(Number(btn.dataset.dir))
  })

  function paint() {
    list.innerHTML = ''

    const rows = (Array.isArray(lastData) ? lastData : []).filter((x) => Number(x?.Direction) === dir)
    const sorted = rows.slice().sort((a, b) => Number(a?.StopSequence || 0) - Number(b?.StopSequence || 0))

    if (!sorted.length) {
      list.append(el('div', { class: 'empty' }, '沒有資料，可能是此路線/城市不支援或目前無回傳。'))
      return
    }

    const favSet = new Set((favStops || []).map(canon))

    sorted.forEach((r, i) => {
      const stopName = r?.StopName?.Zh_tw || '—'
      const status = stopStatusLabel(r?.StopStatus)
      const b = status ? { text: status, tone: 'muted' } : etaBadge(r?.EstimateTime)

      const badge = el('div', { class: `eta eta-${b.tone}` }, b.text)

      const isFav = favSet.has(canon(stopName))

      const pinBtn = el('button', {
        class: `favSetBtn ${isFav ? 'favSetBtn-on' : ''}`,
        title: isFav ? '取消最愛站點' : '加入最愛站點（最多3個）',
        onclick: (e) => {
          e.stopPropagation()
          if (!stopName || stopName === '—') return

          const before = getFavoriteStops()
          const after = toggleFavoriteStop(stopName)
          favStops = after

          if (before.length === 3 && after.length === 3 && !before.includes(stopName)) {
            toast('最愛站點最多 3 個', 'warn')
          } else {
            toast(isFav ? '已移除最愛站點' : `已加入：${stopName}`, 'info')
          }

          paint()
        }
      }, '★')

      const row = el(
        'div',
        {
          class: `stopRow reveal ${isFav ? 'stopRow-fav' : ''}`
        },
        el('div', { class: 'stopLeft' }, badge),
        el('div', { class: 'stopMid' },
          el('div', { class: 'stopTop' },
            el('div', { class: 'stopName' }, stopName),
            pinBtn
          ),
          el(
            'div',
            { class: 'stopMeta' },
            r?.PlateNumb
              ? `車牌 ${r.PlateNumb}`
              : r?.UpdateTime
                ? `更新 ${String(r.UpdateTime).slice(11, 16)}`
                : ''
          )
        ),
        el('div', { class: 'stopLine', 'aria-hidden': 'true' },
          el('div', { class: 'dot' }),
          i === sorted.length - 1 ? el('div', { class: 'tail tail-end' }) : el('div', { class: 'tail' })
        )
      )

      row.style.animationDelay = `${Math.min(260, i * 18)}ms`
      list.append(row)
    })
  }

  const updated = footer.querySelector('#updated')
  const refreshBtn = footer.querySelector('#refresh')

  let cooldownUntil = 0
  let cooldownTimer

  function setCooldown(seconds) {
    const s = Math.max(3, Math.min(60, Number(seconds) || 12))
    cooldownUntil = Date.now() + s * 1000

    clearInterval(cooldownTimer)
    cooldownTimer = setInterval(() => {
      const left = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000))
      if (left <= 0) {
        clearInterval(cooldownTimer)
        updated.textContent = `可更新 · ${fmtClock()}`
        refreshBtn.disabled = false
        refreshBtn.textContent = '更新'
      } else {
        updated.textContent = `查詢受限（${left}s） · ${fmtClock()}`
        refreshBtn.disabled = true
        refreshBtn.textContent = '稍候'
      }
    }, 300)
  }

  async function refresh() {
    if (Date.now() < cooldownUntil) return

    refreshBtn.disabled = true
    refreshBtn.textContent = '更新中…'
    try {
      lastData = await getEta({ city, route })
      updated.textContent = `4 秒前更新 · ${fmtClock()}`
      paint()
    } catch (e) {
      const is429 = Number(e?.status) === 429
      if (is429) {
        const ra = e?.retryAfter || 12
        toast('TDX 查詢太頻繁：稍後自動恢復', 'warn')
        setCooldown(ra)
        // Keep the previous list on screen; just show the cooldown.
        return
      }

      toast('讀取失敗：請確認後端/金鑰', 'warn')
      list.innerHTML = ''
      list.append(el('div', { class: 'empty' }, 'API 連線失敗。'))
      console.error(e)
    } finally {
      if (Date.now() >= cooldownUntil) {
        refreshBtn.disabled = false
        refreshBtn.textContent = '更新'
      }
    }
  }

  refreshBtn.addEventListener('click', refresh)

  // Manual refresh only (no auto calls)
  updated.textContent = `按「更新」取得到站資訊 · ${fmtClock()}`
  list.append(el('div', { class: 'empty' }, '按下方「更新」才會向 TDX 查詢（省額度模式）。'))
}
