import { el } from '../lib/dom'
import { routeAccent } from '../lib/format'

export function routeCard({ item, favorite = false, hint = null, dirTag = null, onToggleFav, onOpen }) {
  const nameZh = item?.RouteName?.Zh_tw || ''
  const dep = item?.DepartureStopNameZh || ''
  const dst = item?.DestinationStopNameZh || ''
  const subtitle = dep && dst ? `${dep} - ${dst}` : (dep || dst || '—')

  const accent = routeAccent(nameZh)

  const star = el('button', {
    class: `star ${favorite ? 'star-on' : ''}`,
    title: favorite ? '移除最愛' : '加入最愛',
    onclick: (e) => {
      e.stopPropagation()
      onToggleFav?.(item)
    }
  })

  const hintNode = hint
    ? el('div', { class: `route-hint route-hint-${hint.tone || 'muted'}` }, hint.text || '')
    : null

  const card = el('div', {
    class: `route-card ${accent}`,
    role: 'button',
    tabindex: '0',
    onclick: () => onOpen?.(item)
  },
    el('div', { class: 'route-left' },
      el('div', { class: 'route-no' }, nameZh || '—'),
      el('div', { class: 'route-sub' }, subtitle),
      hintNode
    ),
    el('div', { class: 'route-right' },
      el('div', { class: 'route-tags' },
        dirTag ? el('div', { class: 'route-dir' }, dirTag) : null,
        el('div', { class: 'route-city' }, item?.City || '')
      ),
      star
    )
  )

  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') onOpen?.(item)
  })

  return card
}
