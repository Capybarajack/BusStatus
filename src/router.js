import { renderHome } from './views/home'
import { renderRoute } from './views/route'

export function mountApp(root) {
  const state = { root }

  function onRouteChange() {
    const hash = location.hash || '#/'
    const [path, qs] = hash.split('?')
    const params = new URLSearchParams(qs || '')

    root.innerHTML = ''

    if (path.startsWith('#/route')) {
      renderRoute(root, {
        city: params.get('city') || 'Taipei',
        route: params.get('route') || '',
        dir: params.get('dir')
      })
      return
    }

    renderHome(root, { city: params.get('city') || 'Taipei' })
  }

  window.addEventListener('hashchange', onRouteChange)
  onRouteChange()

  return state
}
