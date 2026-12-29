import '@fontsource/anton/latin-400.css'
import '@fontsource/barlow-condensed/latin-700.css'
import './style.css'
import { courses, courseById, bestKey, type Course } from './courses'
import {
  course,
  selectCourse,
  ramp,
  Run,
  extraSpeed,
  fallDuration,
  rewindDuration,
  finish,
  junctions,
  moves,
  tips,
  truck,
  balanceLimit,
} from './run'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { World } from './world'
import { Haptics } from './Haptics'
import { Sound } from './sound'
import { customise } from './customise'
import { impactBursts } from './impact'

if ((navigator as Navigator & { standalone?: boolean }).standalone) {
  const root = document.documentElement
  root.classList.add('standalone')
  const fit = () => {
    const short = Math.min(screen.width, screen.height),
      long = Math.max(screen.width, screen.height),
      w = root.clientWidth
    root.style.setProperty('--app-h', w === short ? `${long}px` : w === long ? `${short}px` : '100%')
  }
  new ResizeObserver(fit).observe(root)
  addEventListener('load', fit)
  fit()
}
const el = (id: string) => document.getElementById(id)!
const canvas = el('world') as HTMLCanvasElement
const params = new URLSearchParams(location.search)
let choice = params.get('course')
try {
  choice ??= localStorage.getItem('kickflip-gridlock-course')
} catch {
  /* optional */
}
selectCourse(courseById(choice))
const app = el('app'),
  r = new Run(),
  sound = new Sound()
const held = new Set<string>()
const presses = new Map<number, string>()
const thumbs = Array.from(document.querySelectorAll<HTMLElement>('[data-input]'))
const haptics = new Haptics(...thumbs)
let touch = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).get('touch') === '1'
function useTouch() {
  touch = true
  app.classList.add('has-touch')
}
if (touch) useTouch()
addEventListener('touchstart', useTouch, { once: true, passive: true })
for (const event of ['gesturestart', 'gesturechange', 'contextmenu'])
  addEventListener(event, (e) => e.preventDefault(), { passive: false })

const [skater] = await Promise.all([
  new GLTFLoader().loadAsync('./assets/skater.glb'),
  document.fonts.load('400 90px Anton'),
  document.fonts.load('700 60px "Barlow Condensed"'),
])
const comicKey = 'kickflip-gridlock-comic'
let savedComic = false
try {
  savedComic = localStorage.getItem(comicKey) === 'on'
} catch {
  /* Storage is optional. */
}
const world = new World(canvas, skater.scene, savedComic)
const impact = impactBursts(el('impact'))
function comicState() {
  el('comic').setAttribute('aria-pressed', String(world.comic))
  app.classList.toggle('comic', world.comic)
}
comicState()
const editor = customise(world, haptics, () => {
  editing = false
  show()
  el('edit-skater').focus({ preventScroll: true })
})
let help = false,
  editing = false,
  choosing = false,
  best = 0,
  countdown = 0,
  goTime = 0,
  panelTime = 0
try {
  sound.enabled = localStorage.getItem('kickflip-gridlock-audio') !== 'off'
} catch {
  /* storage is optional */
}
r.sound = (name) => {
  sound.play(name)
  if (touch) haptics.play(name === 'bail' ? [220, 60, 90] : name === 'land' ? [42] : [19])
}

const down = (action: string) => held.has(action) || Array.from(presses.values()).includes(action)
const steer = () => Number(down('right')) - Number(down('left'))
function release() {
  held.clear()
  presses.clear()
  for (const button of thumbs) button.classList.remove('held')
}
function press(input: string) {
  if (countdown) return
  if (input === 'trick') r.trick(steer())
  if (input === 'forward' || input === 'duck') r.vertical(input === 'duck')
  if (input === 'jump') {
    if (r.inAir) r.trick(steer())
    else if (down('duck')) r.startHandstand()
    else r.jump()
  }
}
function show() {
  release()
  const { mode } = r
  const overlay = help || mode === 'paused' || mode === 'finish' || (mode === 'crash' && !r.falling)
  app.dataset.mode = editing ? 'edit' : choosing ? 'levels' : help ? 'help' : r.falling ? 'fall' : mode
  el('hud').hidden = mode !== 'ride'
  el('courses').inert = !choosing
  el('levels').setAttribute('aria-expanded', String(choosing))
  el('edit-skater').setAttribute('aria-expanded', String(editing))
  el('home').hidden = editing || choosing || help || mode !== 'title'
  el('panel').hidden = !overlay
  el('impact').hidden = true
  el('rewind').hidden = !r.canRewind
  el('pause').hidden = mode !== 'ride'
  el('expand').hidden = !document.fullscreenEnabled
  if (overlay) {
    const paused = mode === 'paused',
      lost = mode === 'crash',
      won = mode === 'finish'
    el('heading').textContent = help ? 'How to play' : paused ? 'Paused' : lost ? 'Wipeout!' : 'Hill cleared!'
    if (lost && world.comic && world.reduce.matches) impact.still(el('heading'))
    el('reason').textContent = help
      ? ''
      : lost
        ? tips[r.cause]
        : won
          ? course.city + (r.crashes ? '  ·  Finish reached' : '  ·  Clean run!')
          : ''
    el('instructions').hidden = !help
    el('stats').innerHTML = help
      ? ''
      : '<b>' +
        r.score.toLocaleString('en-GB') +
        ' pts</b>' +
        Math.floor(r.s) +
        ' m &nbsp; / &nbsp; ' +
        r.tricks +
        (r.tricks === 1 ? ' trick' : ' tricks') +
        ' &nbsp; / &nbsp; ' +
        r.crashes +
        (r.crashes === 1 ? ' bail' : ' bails') +
        (r.jumpedCars || r.closeCalls
          ? '<br>' +
            r.jumpedCars +
            (r.jumpedCars === 1 ? ' car jump' : ' car jumps') +
            ' &nbsp; / &nbsp; ' +
            r.closeCalls +
            (r.closeCalls === 1 ? ' close call' : ' close calls')
          : '') +
        (won ? '<br>Best &nbsp; ' + best.toLocaleString('en-GB') : '')
    el('primary').querySelector('span')!.textContent = help
      ? 'Got it'
      : paused
        ? 'Resume'
        : lost && r.save.s
          ? 'Retry block'
          : lost
            ? 'Try again'
            : 'Ride again'
    el('again').hidden = help || won || (lost && !r.save.s)
    el('back').hidden = help
    el('panel').querySelector('.sheet')!.scrollTop = 0
    panelTime = performance.now()
  }
  if (mode !== 'ride') {
    app.dataset.slow = 'false'
    sound.update(r)
  }
  if (mode === 'paused') haptics.stop()
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
}
function start(retry = false) {
  sound.unlock()
  countdown = goTime = 0
  r.reset(retry, !world.reduce.matches)
  show()
  updateHUD()
}
function pause() {
  // Losing focus mid-rewind should never leave the skater riding unattended.
  if (r.mode === 'rewind') r.step(rewindDuration, 0, false)
  if (r.mode !== 'ride') return
  r.mode = 'paused'
  show()
}
function primary() {
  if (help) help = false
  else if (r.mode === 'paused') {
    sound.unlock()
    r.mode = 'ride'
    updateHUD()
  } else {
    start(r.mode === 'crash')
    return
  }
  show()
}
function home() {
  choosing = help = false
  r.reset()
  r.mode = 'title'
  show()
}
function soundState() {
  el('sound').classList.toggle('active', !sound.enabled)
  el('sound').setAttribute('aria-label', sound.enabled ? 'Mute' : 'Unmute')
  el('sound').setAttribute('aria-pressed', String(sound.enabled))
}
function control(id: string, action: () => void) {
  const node = el(id)
  haptics.button(node)
  node.addEventListener('click', action)
}
control('start', () => start())
control('comic', () => {
  world.buildCourse(!world.comic)
  comicState()
  try {
    localStorage.setItem(comicKey, world.comic ? 'on' : 'off')
  } catch {
    /* Keep the selection for this session. */
  }
})
control('edit-skater', () => {
  editing = true
  show()
  editor.open()
})
control('help', () => {
  help = true
  show()
})
control('pause', pause)
control('primary', primary)
control('rewind', () => {
  if (!r.canRewind) return
  sound.unlock()
  r.rewind()
  // The timer starts ticking only when the rewind has finished and the HUD is visible.
  countdown = 3
  goTime = 0
  el('rewinding').style.setProperty('--remaining', '1')
  show()
})
control('again', () => start())
control('back', home)
control('sound', () => {
  sound.enabled = !sound.enabled
  sound.unlock()
  soundState()
  if (sound.enabled) sound.play('pop')
  try {
    localStorage.setItem('kickflip-gridlock-audio', sound.enabled ? 'on' : 'off')
  } catch {
    /* optional */
  }
})
control('expand', () => {
  void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(
    () => {},
  )
})
document.addEventListener('fullscreenchange', () => {
  const on = !!document.fullscreenElement
  el('expand').classList.toggle('active', on)
  el('expand').setAttribute('aria-label', on ? 'Exit full screen' : 'Enter full screen')
})
for (const button of thumbs) {
  const input = button.dataset.input!
  button.addEventListener('pointerdown', (e) => {
    if (r.mode !== 'ride') return
    button.setPointerCapture(e.pointerId)
    button.classList.add('held')
    presses.set(e.pointerId, input)
    press(input)
  })
  const up = (e: PointerEvent) => {
    presses.delete(e.pointerId)
    if (!down(input)) button.classList.remove('held')
  }
  button.addEventListener('pointerup', up)
  button.addEventListener('pointercancel', up)
  button.addEventListener('lostpointercapture', up)
}
const mapping: Record<string, string> = {
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyW: 'forward',
  ArrowUp: 'forward',
  KeyS: 'duck',
  ArrowDown: 'duck',
}
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  const k = e.code
  if (editing) {
    editor.key(e)
    return
  }
  if (choosing) {
    if (k === 'Escape') closeCourses()
    if (k.startsWith('Arrow')) {
      e.preventDefault()
      const i = buttons.findIndex((b) => b === document.activeElement)
      const columns = buttons.filter((button) => button.offsetTop === buttons[0].offsetTop).length
      const step = k === 'ArrowUp' || k === 'ArrowDown' ? columns : 1
      const next = (i + (k === 'ArrowLeft' || k === 'ArrowUp' ? -step : step) + buttons.length) % buttons.length
      buttons[next].focus()
    }
    return
  }
  if (
    (k === 'Enter' || k === 'Space') &&
    document.activeElement instanceof HTMLButtonElement &&
    document.activeElement.matches(':focus-visible')
  )
    return
  if (!mapping[k] && !['Space', 'KeyX', 'KeyP', 'Escape', 'Enter', 'KeyR'].includes(k)) return
  e.preventDefault()
  if (e.repeat) return
  if (r.mode === 'rewind') {
    if (k === 'Escape' || k === 'KeyP') pause()
    return
  }
  if (r.mode === 'ride') {
    if (mapping[k]) {
      held.add(mapping[k])
      press(mapping[k])
    }
    if (k === 'Space') press('jump')
    if (k === 'KeyX') press('trick')
    if (k === 'KeyP' || k === 'Escape') pause()
  } else if (r.falling && (k === 'Enter' || k === 'Space')) {
    r.fallTime = fallDuration
    show()
  } else if (k === 'Escape' || k === 'KeyP') {
    if (help || r.mode === 'paused') primary()
    else if (r.mode !== 'title') home()
  } else if (k === 'KeyR' && r.mode !== 'title') start()
  else if ((k === 'Enter' || k === 'Space') && (r.mode === 'title' || performance.now() - panelTime > 280)) primary()
})
addEventListener('keyup', (e) => held.delete(mapping[e.code]))
addEventListener('blur', () => {
  release()
  pause()
})
addEventListener('visibilitychange', () => {
  if (document.hidden) {
    release()
    pause()
    if (r.falling) sound.update(r)
  }
})
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  pause()
})
function record(c: Course) {
  try {
    return Number(localStorage.getItem(bestKey(c))) || 0
  } catch {
    return 0
  }
}
function refreshCourse() {
  best = record(course)
  el('location').textContent = course.city + ', ' + course.country
  canvas.setAttribute('aria-label', 'Skate downhill through ' + course.city)
  app.dataset.course = course.id
  el('route')
    .querySelectorAll('b')
    .forEach((marker) => marker.remove())
  for (const s of junctions) {
    const marker = document.createElement('b')
    marker.style.left = (s / finish) * 100 + '%'
    el('route').append(marker)
  }
}
function closeCourses() {
  choosing = false
  show()
  el('levels').focus({ preventScroll: true })
}
const buttons = courses.map((c, index) => {
  const button = document.createElement('button')
  button.dataset.course = c.id
  button.innerHTML =
    '<span class="num">0' +
    (index + 1) +
    '</span><span class="destination">' +
    '<strong>' +
    c.city +
    '</strong><span>' +
    c.landmark +
    '</span></span>' +
    '<span class="conditions">' +
    c.finish +
    ' m · ' +
    c.weather +
    '</span><span class="record"></span>'
  button.addEventListener('click', () => {
    if (course !== c) {
      selectCourse(c)
      world.buildCourse()
      refreshCourse()
    }
    try {
      localStorage.setItem('kickflip-gridlock-course', c.id)
      if (params.has('course')) {
        params.set('course', c.id)
        history.replaceState(null, '', '?' + params)
      }
    } catch {
      /* File URLs and private sessions may restrict storage. */
    }
    home()
  })
  el('course-list').append(button)
  return button
})
control('levels', () => {
  choosing = true
  buttons.forEach((button, i) => {
    const high = record(courses[i])
    button.setAttribute('aria-pressed', String(courses[i] === course))
    button.querySelector('.record')!.textContent = high ? 'Best ' + high.toLocaleString('en-GB') : ''
  })
  show()
  buttons[courses.indexOf(course)].focus({ preventScroll: true })
  buttons[courses.indexOf(course)].scrollIntoView({ block: 'nearest' })
})
control('close-levels', closeCourses)
refreshCourse()
const route = el('route').querySelector('i')!,
  speedBar = document.querySelector<HTMLElement>('.speed i')!
function cue() {
  if (countdown || goTime) return ''
  if (r.dropping) return ''
  if (r.handstand) {
    const left = Math.max(0, balanceLimit - r.balance)
    return (left <= 1 ? 'Balance!' : 'Handstand') + '  ·  ' + left.toFixed(1) + 's  ·  ' + (touch ? 'Tap Down' : 'Press ↓')
  }
  if (r.slow) return moves[r.move] + '  ×' + r.combo + '  ·  Slow-mo'
  if (r.s > truck - 53 && r.s < truck + 2)
    return r.s < truck - 25 ? 'Semi ahead  ·  Stay central' : touch ? 'Hold duck!' : 'Hold ↓ to duck!'
  if (r.onRamp || (r.big && r.duration - r.air >= 0.58))
    return touch ? '▲ Christ Air  ·  Flip → Backflip' : '↑ Christ Air  ·  ↓ Backflip'
  if (r.inAir && r.duration - r.air >= 0.4) {
    const spin = r.spinDirection ? '360° spin' : 'Steer to spin'
    return spin + (touch ? '  ·  Tap Trick' : '  ·  X to flip')
  }
  if (r.timer > 0) return r.notice
  if (r.s > ramp.lip - 60 && r.s < ramp.lip && !r.inAir) {
    if (Math.abs(r.x - ramp.x) < ramp.width * 0.38) return 'Ramp ahead  ·  Hold your line'
    return r.x > ramp.x ? '←  Aim for the ramp' : 'Aim for the ramp  →'
  }
  if (r.s < 24) return touch ? 'Hold ◀ or ▶ to steer' : '←   →   Steer around traffic'
  if (r.s > finish - 54) return 'Finish  ·  ' + Math.ceil(finish - r.s) + ' m'
  const direction = r.crossingSteer
  if (direction === undefined) return ''
  if (direction === 0) return steer() ? 'Release to coast' : 'Hold your line'
  return direction > 0 ? 'Aim for yellow  →' : '←  Aim for yellow'
}
function updateHUD() {
  const signal = el('countdown')
  const count = countdown ? String(Math.ceil(countdown)) : goTime ? 'Go!' : ''
  if (signal.textContent !== count) {
    for (const animation of signal.getAnimations()) animation.cancel()
    signal.textContent = count
    signal.classList.toggle('go', goTime > 0)
    if (count && !world.reduce.matches) signal.animate({ scale: [1.18, 1] }, { duration: 180, easing: 'ease-out' })
  }
  el('speed').textContent = String(Math.round(r.speed * 3.6))
  el('points').textContent = r.score.toLocaleString('en-GB')
  const bonus = r.bonusTime > 0 ? r.bonus : ''
  if (el('bonus').textContent !== bonus) el('bonus').textContent = bonus
  speedBar.style.transform = 'scaleX(' + r.speed / (18 + extraSpeed) + ')'
  route.style.transform = 'scaleX(' + r.s / finish + ')'
  const label = r.inAir ? 'Trick' : 'Jump'
  if (el('jump').firstChild!.textContent !== label) el('jump').firstChild!.textContent = label
  const downLabel = r.handstand ? 'Down' : r.onRamp || r.big ? 'Flip' : 'Duck'
  if (el('duck').textContent !== downLabel) el('duck').textContent = downLabel
  el('cue').classList.toggle('warning', r.handstand && r.balance >= balanceLimit - 1)
  const message = cue()
  if (el('cue').textContent !== message) el('cue').textContent = message
  app.dataset.slow = String(r.slow)
}
let last = performance.now()
function frame(now: number) {
  let dt = Math.min(0.1, (now - last) / 1000)
  last = now
  const playing = r.mode === 'ride'
  if (r.mode === 'rewind') {
    r.step(world.reduce.matches ? rewindDuration : dt, 0, false)
    if (r.mode !== 'rewind') {
      show()
      updateHUD()
    } else el('rewinding').style.setProperty('--remaining', String(1 - r.rewindProgress))
  } else if (playing) {
    // Keep the street still until Go. Held directions apply from the first live frame.
    if (countdown) {
      const wait = Math.min(dt, countdown)
      countdown -= wait
      dt -= wait
      if (countdown < 1e-9) {
        countdown = 0
        goTime = 0.6
      }
    }
    goTime = Math.max(0, goTime - dt)
    while (dt > 0) {
      const step = Math.min(1 / 120, dt)
      r.step(step, steer(), down('duck'), down('forward'))
      dt -= step
    }
    if (r.mode !== 'ride') {
      if (r.falling && world.reduce.matches) r.fallTime = fallDuration
      if (r.mode === 'finish') {
        best = Math.max(best, r.score)
        try {
          localStorage.setItem(bestKey(course), String(best))
        } catch {
          /* optional */
        }
      }
      show()
    } else updateHUD()
    if (!countdown) sound.update(r)
  } else if (r.falling) {
    const before = r.fallTime
    r.step(dt, 0, false)
    if (before < r.groundImpact && r.fallTime >= r.groundImpact) sound.play('land')
    sound.update(r)
    if (!r.falling) show()
  }
  if (editing) editor.draw(dt)
  else world.draw(r, now / 1000)
  if (world.comic && (r.falling || r.mode === 'rewind')) impact.draw(r, world.reduce.matches)
  requestAnimationFrame(frame)
}
soundState()
show()
frame(last)
el('splash').classList.add('done')
if (
  import.meta.env.PROD &&
  location.protocol !== 'file:' &&
  !document.documentElement.hasAttribute('data-portable') &&
  'serviceWorker' in navigator
)
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {})
