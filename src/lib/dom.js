export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') node.className = v
    else if (k === 'style' && v && typeof v === 'object') Object.assign(node.style, v)
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v)
    else if (v === false || v === null || v === undefined) continue
    else node.setAttribute(k, String(v))
  }

  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue
    node.append(c.nodeType ? c : document.createTextNode(String(c)))
  }
  return node
}

export function mount(parent, ...children) {
  for (const c of children.flat()) parent.append(c)
  return parent
}

export function qs(sel, root = document) {
  return root.querySelector(sel)
}

export function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n))
}
