import { defaults, readGear, gearKey, tees, bottoms, helmets, decks, type Gear } from './gear'
import { deckPrint, helmetIcon } from './prints'
import { Studio, type View } from './studio'
import type { World } from './world'
import type { Haptics } from './Haptics'
import './customise.css'

const el = (id: string) => document.getElementById(id)!
const options = { tee: tees, legs: bottoms, helmet: helmets, deck: decks }
const views: View[] = ['outfit', 'helmet', 'deck']
const groups = { outfit: ['tee', 'legs'], helmet: ['helmet'], deck: ['deck'] } as const

function picture(key: keyof Gear, id: string) {
  if (key === 'tee') return `<i style="background:${tees[id as Gear['tee']][1]}"></i>`
  if (key === 'legs') {
    const [label, color] = bottoms[id as Gear['legs']]
    const short = id === 'shorts' || id === 'denim'
    const shape = short ? 'M11 3H37L42 32H26L24 17L22 32H6Z' : 'M11 2H37L40 46H27L24 16L21 46H8Z'
    return `<svg viewBox="0 0 48 48"><path fill="${color}" stroke="#fff7" d="${shape}"/><path stroke="#ffffff80" d="M12 7H36M12 14l6-6m18 6-6-6M24 8v4"/></svg><span>${label}</span>`
  }
  const src = key === 'helmet' ? helmetIcon(id as Gear['helmet']) : deckPrint(id as Gear['deck'], true)
  return `<img alt="" src="${src}">`
}

export function customise(world: World, haptics: Haptics, exit: () => void) {
  const frame = el('skater-stage'),
    menu = el('customise'),
    picker = el('gear-picker')
  let saved = { ...defaults }
  try {
    saved = readGear(localStorage.getItem(gearKey))
  } catch {
    /* storage is optional */
  }
  let draft = { ...saved }
  world.rider.dress(saved)
  const studio = new Studio(world, frame)
  let view: View = 'outfit',
    full = true
  const bind = (node: HTMLElement, fn: () => void) => {
    haptics.button(node)
    node.addEventListener('click', fn)
  }
  const tabs = Array.from(menu.querySelectorAll<HTMLButtonElement>('[data-view]'))
  const controls = Object.entries(options).map(([k, catalog]) => {
    const key = k as keyof Gear
    const section = document.createElement('div')
    section.className = 'gear-group'
    section.dataset.part = key
    const title = { tee: 'T-shirt', legs: 'Bottoms', helmet: 'Helmet', deck: 'Deck' }[key]
    const label = document.createElement('h3')
    label.textContent = title
    const value = document.createElement('span')
    label.append(value)
    const row = document.createElement('div')
    row.setAttribute('role', 'group')
    row.setAttribute('aria-label', title)
    const buttons = Object.entries(catalog).map(([id, option]) => {
      const button = document.createElement('button')
      const name = typeof option === 'string' ? option : option[0]
      button.dataset.item = id
      button.title = name
      button.setAttribute('aria-label', name)
      button.innerHTML = picture(key, id)
      bind(button, () => {
        Object.assign(draft, { [key]: id })
        refresh()
      })
      row.append(button)
      return { button, id, name }
    })
    section.append(label, row)
    picker.append(section)
    return { key, section, value, buttons }
  })
  function refresh() {
    world.rider.dress(draft)
    for (const { key, section, value, buttons } of controls) {
      section.hidden = !groups[view].some((k) => k === key)
      for (const { button, id, name } of buttons) {
        const selected = draft[key] === id
        button.setAttribute('aria-pressed', String(selected))
        if (selected) value.textContent = name
      }
    }
  }
  function focus() {
    studio.focus(full ? 'outfit' : view)
    el('inspect').hidden = view === 'outfit'
    el('inspect').querySelector('span')!.textContent = full ? 'Close-up' : 'Full skater'
  }
  function select(next: View) {
    view = next
    full = view === 'outfit'
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.view === view))
    refresh()
    focus()
  }
  for (const tab of tabs) bind(tab, () => select(tab.dataset.view as View))
  function close(save = false) {
    if (save) {
      saved = { ...draft }
      try {
        localStorage.setItem(gearKey, JSON.stringify(saved))
      } catch {
        /* optional */
      }
    } else world.rider.dress(saved)
    studio.close()
    menu.hidden = true
    exit()
  }
  bind(el('save-skater'), () => close(true))
  bind(el('cancel-skater'), () => close())
  bind(el('reset-skater'), () => {
    draft = { ...defaults }
    refresh()
  })
  bind(el('inspect'), () => {
    full = !full
    focus()
  })
  const step = Math.PI / 4
  bind(el('rotate-left'), () => studio.turn(-step))
  bind(el('rotate-right'), () => studio.turn(step))
  let drag: number | undefined,
    x = 0
  frame.addEventListener('pointerdown', (e) => {
    if (drag !== undefined || e.button !== 0) return
    frame.setPointerCapture(e.pointerId)
    drag = e.pointerId
    x = e.clientX
  })
  frame.addEventListener('pointermove', (e) => {
    if (drag !== e.pointerId) return
    studio.turn(((e.clientX - x) * Math.PI * 2) / Math.min(600, frame.clientWidth), true)
    x = e.clientX
  })
  frame.addEventListener('lostpointercapture', () => {
    drag = undefined
  })
  return {
    open() {
      menu.hidden = false
      draft = { ...saved }
      studio.open()
      select('outfit')
      tabs[0].focus({ preventScroll: true })
    },
    key(e: KeyboardEvent) {
      if (e.code === 'Escape') close()
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault()
        if (!e.repeat) studio.turn(e.code === 'ArrowLeft' ? -step : step)
      }
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
        e.preventDefault()
        const i = (views.indexOf(view) + (e.code === 'ArrowUp' ? 2 : 1)) % views.length
        select(views[i])
        tabs[i].focus()
      }
    },
    draw(dt: number) {
      studio.draw(dt)
    },
  }
}
