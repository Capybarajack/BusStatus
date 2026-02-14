import { el } from '../lib/dom'

let host
let t

export function toast(message, tone = 'info') {
  if (!host) {
    host = el('div', { class: 'toast-host', 'aria-live': 'polite' })
    document.body.append(host)
  }
  host.innerHTML = ''

  const node = el('div', { class: `toast toast-${tone}` }, message)
  host.append(node)
  node.animate(
    [
      { transform: 'translateY(10px)', opacity: 0 },
      { transform: 'translateY(0px)', opacity: 1 }
    ],
    { duration: 180, easing: 'cubic-bezier(.2,.9,.2,1)' }
  )

  clearTimeout(t)
  t = setTimeout(() => {
    node.animate(
      [
        { transform: 'translateY(0px)', opacity: 1 },
        { transform: 'translateY(10px)', opacity: 0 }
      ],
      { duration: 180, easing: 'cubic-bezier(.2,.9,.2,1)' }
    ).finished.then(() => {
      if (host) host.innerHTML = ''
    })
  }, 1800)
}
