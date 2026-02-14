import { el } from '../lib/dom'
import { searchRoutes } from '../lib/api'
import { getLastCity, setLastCity, loadFavorites, toggleFavorite, isFavorite } from '../lib/storage'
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

  const ad = el('div', { class: 'ad' },
    el('div', { class: 'ad-badge' }, 'SPOTLIGHT'),
    el('div', { class: 'ad-title' }, '下一班車，像你一樣準時。'),
    el('div', { class: 'ad-sub' }, '（這裡是廣告版位示意，可自行替換）')
  )

  const sectionFav = el('div', { class: 'section' },
    el('div', { class: 'section-h' },
      el('div', { class: 'section-title' }, '最愛路線'),
      el('div', { class: 'section-note' }, '一鍵開啟')
    ),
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
      input.focus()
      kickSearch()
    },
    onMode: (m) => {
      toast(m === 'trunk' ? '幹線模式（示意）' : '更多按鍵（示意）', 'info')
    }
  })

  app.append(top, searchWrap, ad, sectionFav, sectionRes)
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
  const favList = app.querySelector('#favList')
  const resList = app.querySelector('#resList')
  const resMeta = app.querySelector('#resMeta')

  function openRoute(item) {
    const route = item?.RouteName?.Zh_tw || ''
    const c = item?.City || city
    location.hash = `#/route?city=${encodeURIComponent(c)}&route=${encodeURIComponent(route)}`
  }

  function paintFavorites() {
    const favs = loadFavorites().filter((f) => (f?.City || '') === city)
    favList.innerHTML = ''
    if (!favs.length) {
      favList.append(el('div', { class: 'empty' }, '還沒有最愛路線，點右側星星收藏。'))
      return
    }
    for (const item of favs.slice(0, 12)) {
      favList.append(
        routeCard({
          item,
          favorite: true,
          onToggleFav: (it) => {
            toggleFavorite(it)
            paintFavorites()
            paintResults(lastResults)
          },
          onOpen: openRoute
        })
      )
    }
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
          toggleFavorite(it)
          paintFavorites()
          paintResults(list)
        },
        onOpen: openRoute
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
    // Slightly longer debounce to reduce API hits while typing.
    timer = setTimeout(doSearch, 420)
  }

  input.addEventListener('input', kickSearch)

  paintFavorites()
  paintResults([])
}
