import { el } from '../lib/dom'

const COLORS = [
  { label: '紅', value: '紅' },
  { label: '藍', value: '藍' },
  { label: '綠', value: '綠' },
  { label: '棕', value: '棕' },
  { label: '橘', value: '橘' }
]

const NUMS = ['1','2','3','4','5','6','7','8','9','0']

export function createKeypad({ onInput, onBackspace, onReset, onMode }) {
  const root = el('div', { class: 'keypad' })

  const row1 = el('div', { class: 'keypad-row' },
    ...COLORS.map(c => el('button', {
      class: `kp-chip kp-${c.value}`,
      onclick: () => onInput?.(c.value)
    }, c.label)),
    el('button', { class: 'kp-chip kp-more', onclick: () => onMode?.('more') }, '更多')
  )

  const row2 = el('div', { class: 'keypad-row' },
    ...NUMS.slice(0,5).map(n => el('button', { class: 'kp-key', onclick: () => onInput?.(n) }, n))
  )

  const row3 = el('div', { class: 'keypad-row' },
    ...NUMS.slice(5).map(n => el('button', { class: 'kp-key', onclick: () => onInput?.(n) }, n))
  )

  const row4 = el('div', { class: 'keypad-row' },
    el('button', { class: 'kp-fn', onclick: () => onMode?.('trunk') }, '幹線'),
    el('button', { class: 'kp-fn', onclick: () => onReset?.() }, '重設'),
    el('button', { class: 'kp-fn', onclick: () => onInput?.(' ') }, '空白'),
    el('button', { class: 'kp-fn kp-del', onclick: () => onBackspace?.() }, '⌫')
  )

  root.append(row1, row2, row3, row4)
  return root
}
