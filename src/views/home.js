import { el } from '../lib/dom'
import { searchRoutes, getEta } from '../lib/api'
import {
  getLastCity,
  setLastCity,
  loadFavorites,
  toggleFavorite,
  toggleFavoriteBoth,
  isFavorite,
  getFavoriteStop,
  getFavoriteStops,
  setPrimaryFavoriteStop,
  toggleFavoriteStop,
  clearFavoriteStops,
  getFavoriteDirection,
  setFavoriteDirection,
  getLastQuery,
  setLastQuery,
  clearLastQuery
} from '../lib/storage'
import { pickEtaToFavoriteStop } from '../lib/format'
import { routeCard } from '../components/routeCard'
import { createKeypad } from '../components/keypad'
import { toast } from '../components/toast'

const CITIES = [
  { label: '台北', value: 'Taipei' },
  { label: '新北', value: 'NewTaipei' },
  { label: '桃園', value: 'Taoyuan' },
  { label: '台中', value: 'Taichung' },
  { label: '台南', value: 'Tainan' },
  { label: '高雄', value: 'Kaohsiung' }
]

export function renderHome(root, { city }) {
  city = city || getLastCity('Taipei')
  setLastCity(city)

  const shell = el('div', { class: 'shell' })
  const app = el('div', { class: 'app' })

  const top = el('div', { class: 'topbar' },
    el('div', { class: 'topbar-title' },
      el('div', { class: 'brand' }, 'BusStatus'),
      el('div', { class: 'brand-sub' }, '即時到站 · 乾淨清爽')
    )
  )

  const citySel = el('select', {
    class: 'city-select',
    onchange: (e) => {
      const v = e.target.value
      setLastCity(v)
      location.hash = `#/?city=${encodeURIComponent(v)}`
    }
  }, ...CITIES.map(c => el('option', { value: c.value, selected: c.value === city }, c.label)))

  const searchWrap = el('div', { class: 'search-wrap' },
    el('div', { class: 'search' },
      el('span', { class: 'search-icon', 'aria-hidden': 'true' }, '⌕'),
      el('input', {
        class: 'search-input',
        placeholder: '今天搭哪輛公車呢？',
        inputmode: 'search',
        autocomplete: 'off'
      }),
      citySel
    )
  )

  // Spotlight / ad banner (disabled by default)
  const SHOW_SPOTLIGHT = false
  const ad = SHOW_SPOTLIGHT
    ? el('div', { class: 'ad' },
        el('div', { class: 'ad-badge' }, 'SPOTLIGHT'),
        el('div', { class: 'ad-title' }, '下一班車，像你一樣準時。'),
        el('div', { class: 'ad-sub' }, '（這裡是廣告版位示意，可自行替換）')
      )
    : null

  const favStopPanel = el('div', { class: 'favstop' })

  const dirSeg = el('div', { class: 'seg', id: 'favDirSeg' },
    el('button', { class: 'seg-btn', 'data-dir': '0' }, '去程'),
    el('button', { class: 'seg-btn', 'data-dir': '1' }, '返程')
  )

  const sectionFav = el('div', { class: 'section' },
    el('div', { class: 'section-h' },
      el('div', { class: 'section-title' }, '最愛路線'),
      el('div', { class: 'section-note' },
        dirSeg,
        el('button', { class: 'mini-btn', id: 'favRefresh' }, '更新最愛')
      )
    ),
    favStopPanel,
    el('div', { class: 'list', id: 'favList' })
  )

  const sectionRes = el('div', { class: 'section' },
    el('div', { class: 'section-h' },
      el('div', { class: 'section-title' }, '搜尋結果'),
      el('div', { class: 'section-note', id: 'resMeta' }, '輸入路線號碼')
    ),
    el('div', { class: 'list', id: 'resList' })
  )

  const keypad = createKeypad({
    onInput: (s) => {
      input.value = (input.value + s).replace(/\s{2,}/g, ' ')
      input.focus()
      kickSearch()
    },
    onBackspace: () => {
      input.value = input.value.slice(0, -1)
      input.focus()
      kickSearch()
    },
    onReset: () => {
      input.value = ''
      clearLastQuery(city)
      input.focus()
      kickSearch()
    },
    onMode: (m) => {
      toast(m === 'trunk' ? '幹線模式（示意）' : '更多按鍵（示意）', 'info')
    }
  })

  app.append(top, searchWrap)
  if (ad) app.append(ad)
  app.append(sectionFav, sectionRes)
  shell.append(app, keypad)
  root.append(shell)

  // Measure keypad height and reserve space so content isn't hidden behind it.
  const syncKb = () => {
    const h = keypad.getBoundingClientRect().height || 260
    document.documentElement.style.setProperty('--kb', `${Math.ceil(h)}px`)
  }
  requestAnimationFrame(syncKb)
  window.addEventListener('resize', syncKb, { passive: true })

  const input = app.querySelector('.search-input')
  input.value = getLastQuery(city)
  const favList = app.querySelector('#favList')
  const favRefreshBtn = app.querySelector('#favRefresh')
  const favDirSeg = app.querySelector('#favDirSeg')
  const resList = app.querySelector('#resList')
  const resMeta = app.querySelector('#resMeta')

  let favStops = getFavoriteStops()
  let favStop = getFavoriteStop()
  let favDir = getFavoriteDirection(0)
  const hintCache = new Map() // key -> { at, hint }
  let favCooldownUntil = 0

  function paintDirSeg() {
    favDirSeg?.querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('seg-btn-on', Number(b.dataset.dir) === favDir)
    })
  }

  function openRoute(item) {
    const route = item?.RouteName?.Zh_tw || ''
    const c = item?.City || city
    const d = item?.Direction === 1 ? 1 : 0
    favDir = setFavoriteDirection(d)
    paintDirSeg()
    location.hash = `#/route?city=${encodeURIComponent(c)}&route=${encodeURIComponent(route)}&dir=${encodeURIComponent(String(d))}`
  }

  function openFavStopSheet() {
    const backdrop = el('div', { class: 'sheet-backdrop' })
    const sheet = el('div', { class: 'sheet' })

    const input = el('input', {
      value: '',
      placeholder: '新增站點（或從站牌頁點 ★）',
      inputmode: 'text'
    })

    const close = () => {
      backdrop.remove()
      sheet.remove()
    }

    const listHost = el('div', { class: 'chips' })

    const repaint = () => {
      favStops = getFavoriteStops()
      favStop = getFavoriteStop()

      listHost.innerHTML = ''
      if (!favStops.length) {
        listHost.append(el('div', { class: 'chip chip-empty' }, '尚未設定'))
        return
      }
      favStops.forEach((s) => {
        const on = s === favStop
        const chip = el('div', { class: `chip ${on ? 'chip-on' : ''}` },
          el('button', {
            class: 'chip-btn',
            onclick: () => {
              setPrimaryFavoriteStop(s)
              hintCache.clear()
              paintFavStopPanel()
              paintFavorites()
              repaint()
              toast(`已切換顯示：${s}`, 'info')
            }
          }, s),
          el('button', {
            class: 'chip-x',
            title: '移除',
            onclick: () => {
              toggleFavoriteStop(s)
              hintCache.clear()
              paintFavStopPanel()
              paintFavorites()
              repaint()
            }
          }, '×')
        )
        listHost.append(chip)
      })
    }

    sheet.append(
      el('h3', {}, '最愛站點（最多 5 個）'),
      el('p', {}, '首頁的最愛路線預設顯示「第一個站點」的到站時間；你可以在這裡點站名切換。'),
      listHost,
      el('div', { class: 'field' }, input),
      el('div', { class: 'sheet-actions' },
        el('button', { onclick: close }, '關閉'),
        el('button', {
          class: 'danger',
          onclick: () => {
            clearFavoriteStops()
            hintCache.clear()
            paintFavStopPanel()
            paintFavorites()
            repaint()
            toast('已清除全部最愛站點', 'info')
          }
        }, '清除全部'),
        el('button', {
          class: 'primary',
          onclick: () => {
            const name = input.value.trim()
            if (!name) return
            const before = getFavoriteStops()
            const after = toggleFavoriteStop(name)
            if (before.length === 5 && after.length === 5 && !before.includes(name)) {
              toast('最愛站點最多 5 個', 'warn')
              return
            }
            // make it primary
            setPrimaryFavoriteStop(name)
            input.value = ''
            hintCache.clear()
            paintFavStopPanel()
            paintFavorites()
            repaint()
            toast(`已加入：${name}`, 'info')
          }
        }, '新增')
      )
    )

    repaint()
    backdrop.addEventListener('click', close)
    document.body.append(backdrop, sheet)
    setTimeout(() => input.focus(), 50)
  }

  function paintFavStopPanel() {
    favStops = getFavoriteStops()
    favStop = getFavoriteStop()

    favStopPanel.innerHTML = ''
    const title = favStops.length ? `已設定 ${favStops.length} 個` : '尚未設定'
    const sub = favStops.length
      ? '首頁最愛路線預設顯示第一個站點（可點站名切換）。'
      : '在站牌頁點 ★ 收藏站點（最多 5 個）。'

    const chips = el('div', { class: 'chips' },
      ...(favStops.length
        ? favStops.map((s) =>
            el('button', {
              class: `chip-btn ${s === favStop ? 'chip-btn-on' : ''}`,
              onclick: () => {
                setPrimaryFavoriteStop(s)
                hintCache.clear()
                paintFavStopPanel()
                paintFavorites()
              }
            }, s)
          )
        : [el('div', { class: 'chip chip-empty' }, '尚未設定')])
    )

    favStopPanel.append(
      el('div', { class: 'favstop-row' },
        el('div', {},
          el('div', { class: 'favstop-title' }, `最愛站點 · ${title}`),
          el('div', { class: 'favstop-sub' }, sub),
          chips
        ),
        el('div', { class: 'favstop-actions' },
          el('button', { class: 'favstop-btn', onclick: openFavStopSheet }, '管理')
        )
      )
    )
  }

  async function updateFavHints(favs, { force = false } = {}) {
    if (!favStop) return
    if (!Array.isArray(favs) || !favs.length) return

    if (Date.now() < favCooldownUntil) return

    const baseKey = (it) => `${it?.City || city}:${it?.RouteUID || it?.RouteName?.Zh_tw}`
    const keyFor = (it) => `${baseKey(it)}:${it?.Direction === 1 ? 1 : 0}:${favStop}`

    // Group by route so we fetch ETA once per route, then compute hints per direction.
    const groups = new Map()
    for (const it of favs) {
      const k = baseKey(it)
      groups.set(k, [...(groups.get(k) || []), it])
    }

    const tasks = Array.from(groups.values()).map((items) => async () => {
      const it0 = items[0]
      const route = it0?.RouteName?.Zh_tw || ''
      if (!route) return

      // If all direction-hints cached recently, skip network.
      const allCached = items.every((it) => {
        const cached = hintCache.get(keyFor(it))
        return !force && cached && Date.now() - cached.at < 30_000
      })

      if (allCached) {
        items.forEach((it) => applyHintToCard(it, hintCache.get(keyFor(it))?.hint))
        return
      }

      try {
        const rows = await getEta({ city: it0?.City || city, route })
        for (const it of items) {
          const hint = pickEtaToFavoriteStop(rows, favStop, it?.Direction)
          if (hint) {
            hintCache.set(keyFor(it), { at: Date.now(), hint })
            applyHintToCard(it, hint)
          }
        }
      } catch (e) {
        if (Number(e?.status) === 429) {
          const ra = Number(e?.retryAfter || 12) || 12
          favCooldownUntil = Date.now() + ra * 1000
          toast(`TDX 查詢受限：${ra}s 後再試`, 'warn')
          items.forEach((it) => applyHintToCard(it, { text: `${favStop} · 受限`, tone: 'muted' }))
          return
        }
        items.forEach((it) => applyHintToCard(it, { text: `${favStop} · 失敗`, tone: 'muted' }))
      }
    })

    // concurrency=2
    const pool = 2
    let idx = 0
    const runWorker = async () => {
      while (idx < tasks.length) {
        const i = idx++
        await tasks[i]()
      }
    }

    await Promise.all(Array.from({ length: pool }, runWorker))
  }

  function applyHintToCard(item, hint) {
    const base = item?.RouteUID || `${item?.City}:${item?.RouteName?.Zh_tw}`
    const id = `${base}::${item?.Direction === 1 ? 1 : 0}`
    const node = favList.querySelector(`[data-fav-id="${CSS.escape(id)}"]`)
    if (!node) return
    const hn = node.querySelector('.route-hint')
    if (!hn) return
    hn.textContent = hint?.text || ''
    hn.className = `route-hint route-hint-${hint?.tone || 'muted'}`
  }

  let lastFavs = []
  function paintFavorites() {
    const favs = loadFavorites().filter((f) => (f?.City || '') === city)

    // Filter by the selected direction (default follows last clicked favorite)
    const filtered = favs.filter((f) => Number(f?.Direction ?? 0) === favDir)

    // Show per-direction favorites. (Schema already migrated to include Direction.)
    const sorted = filtered
      .slice()
      .sort((a, b) => {
        const an = a?.RouteName?.Zh_tw || ''
        const bn = b?.RouteName?.Zh_tw || ''
        return String(an).localeCompare(String(bn), 'zh-Hant')
      })

    lastFavs = sorted.slice(0, 16)

    favList.innerHTML = ''
    if (!sorted.length) {
      favList.append(el('div', { class: 'empty' }, `這個方向（${favDir === 1 ? '返程' : '去程'}）還沒有最愛路線。`))
      return
    }

    for (const item of lastFavs) {
      const base = item?.RouteUID || `${item?.City}:${item?.RouteName?.Zh_tw}`
      const id = `${base}::${item?.Direction === 1 ? 1 : 0}`

      const card = routeCard({
        item,
        favorite: true,
        dirTag: favDir === 1 ? '返程' : '去程',
        hint: favStop ? { text: `${favStop} · 讀取中…`, tone: 'muted' } : null,
        onToggleFav: (it) => {
          // In favorites list: toggle only this direction
          toggleFavorite(it, favDir)
          paintFavorites()
          paintResults(lastResults)
        },
        onOpen: openRoute
      })

      card.dataset.favId = id
      favList.append(card)
    }

    // Default show ETA-to-fav-stop for each favorite route (same direction only)
    updateFavHints(lastFavs)
  }

  let lastResults = []
  function paintResults(list) {
    lastResults = list || []
    resList.innerHTML = ''
    if (!input.value.trim()) {
      resMeta.textContent = '輸入路線號碼（例如：202 / 紅31）'
      resList.append(el('div', { class: 'empty' }, '試試看：按下方數字鍵盤快速輸入。'))
      return
    }

    if (!list.length) {
      resMeta.textContent = '找不到路線'
      resList.append(el('div', { class: 'empty' }, '沒有符合的路線，換個城市或縮短關鍵字。'))
      return
    }

    resMeta.textContent = `共 ${list.length} 筆`
    list.forEach((item, i) => {
      const card = routeCard({
        item,
        favorite: isFavorite(item),
        onToggleFav: (it) => {
          // From search results: toggle BOTH directions (adds two favorites)
          toggleFavoriteBoth(it)
          paintFavorites()
          paintResults(list)
        },
        onOpen: (it) => {
          // From search results we don't know direction yet; default open 去程
          location.hash = `#/route?city=${encodeURIComponent(it?.City || city)}&route=${encodeURIComponent(it?.RouteName?.Zh_tw || '')}&dir=0`
        }
      })
      card.style.animationDelay = `${Math.min(240, i * 20)}ms`
      card.classList.add('reveal')
      resList.append(card)
    })
  }

  let timer
  let cooldownUntil = 0

  async function doSearch() {
    const q = input.value.trim()
    if (!q) return paintResults([])

    // Client-side cooldown after a rate-limit hit.
    if (Date.now() < cooldownUntil) {
      resMeta.textContent = '請稍候…（避免過度查詢）'
      return
    }

    resMeta.textContent = '搜尋中…'
    resList.innerHTML = ''
    resList.append(el('div', { class: 'skeleton' }, el('div', { class: 'sk' }), el('div', { class: 'sk' }), el('div', { class: 'sk' })))

    try {
      const out = await searchRoutes({ city, q })
      paintResults(out)
    } catch (e) {
      const msg = String(e?.message || e)
      const is429 = msg.includes('429') || msg.toLowerCase().includes('rate limit')

      resMeta.textContent = is429 ? '查詢太頻繁（429）' : '搜尋失敗'
      resList.innerHTML = ''

      if (is429) {
        cooldownUntil = Date.now() + 12_000
        resList.append(el('div', { class: 'empty' }, 'TDX 目前限制查詢頻率：請等 10 秒再試，或減少連續輸入次數。'))
        toast('查詢太頻繁：已暫停 10 秒', 'warn')
      } else {
        resList.append(el('div', { class: 'empty' }, 'API 連線失敗：請確認後端已啟動與金鑰正確。'))
        toast('API 連線失敗', 'warn')
      }

      console.error(e)
    }
  }

  function kickSearch() {
    clearTimeout(timer)
    setLastQuery(city, input.value)
    // Slightly longer debounce to reduce API hits while typing.
    timer = setTimeout(doSearch, 420)
  }

  input.addEventListener('input', kickSearch)

  favRefreshBtn?.addEventListener('click', () => {
    if (!favStop) return toast('請先設定最愛站點', 'info')
    toast('更新最愛路線到站時間…', 'info')
    updateFavHints(lastFavs, { force: true })
  })

  favDirSeg?.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn')
    if (!btn) return
    favDir = setFavoriteDirection(Number(btn.dataset.dir) === 1 ? 1 : 0)
    paintDirSeg()
    paintFavorites()
  })

  paintDirSeg()
  paintFavStopPanel()
  paintFavorites()

  if (input.value.trim()) {
    // Restore previous search conditions when returning to Home.
    kickSearch()
  } else {
    paintResults([])
  }
}

