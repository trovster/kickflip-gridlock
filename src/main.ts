import '@fontsource/anton/latin-400.css'
import '@fontsource/barlow-condensed/latin-700.css'
import './style.css'
import { Run, extraSpeed, fallDuration, finish, junctions, moves, smooth, tips, truck } from './run'
import { World } from './world'
import { Haptics } from './Haptics'
import { Sound } from './sound'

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

await Promise.all([document.fonts.load('400 90px Anton'), document.fonts.load('700 60px "Barlow Condensed"')])
const world = new World(canvas)
let help = false,
  best = 0,
  intro = 0,
  panelTime = 0
try {
  best = Number(localStorage.getItem('kickflip-gridlock-best')) || 0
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
function jump() {
  if (r.inAir) r.trick(steer())
  else r.jump()
}
function show() {
  release()
  const { mode } = r
  const overlay = help || (mode !== 'ride' && mode !== 'title' && !r.falling)
  app.dataset.mode = help ? 'help' : r.falling ? 'fall' : mode
  el('hud').hidden = mode !== 'ride'
  el('home').hidden = help || mode !== 'title'
  el('panel').hidden = !overlay
  el('pause').hidden = mode !== 'ride'
  el('expand').hidden = !document.fullscreenEnabled
  if (overlay) {
    const paused = mode === 'paused',
      lost = mode === 'crash',
      won = mode === 'finish'
    el('heading').textContent = help ? 'How to play' : paused ? 'Paused' : lost ? 'Wipeout!' : 'Hill cleared!'
    el('reason').textContent = help
      ? ''
      : lost
        ? tips[r.cause]
        : won
          ? r.crashes
            ? 'You made it to the bay.'
            : 'Clean run to the bay!'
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
  intro = r.mode === 'title' && !world.reduce.matches ? 0.76 : 0
  r.reset(retry)
  show()
}
function pause() {
  if (r.mode !== 'ride') return
  r.mode = 'paused'
  show()
}
function primary() {
  if (help) help = false
  else if (r.mode === 'paused') {
    sound.unlock()
    r.mode = 'ride'
  } else {
    start(r.mode === 'crash')
    return
  }
  show()
}
function home() {
  help = false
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
control('help', () => {
  help = true
  show()
})
control('pause', pause)
control('primary', primary)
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
    if (input === 'jump') jump()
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
  if (
    (k === 'Enter' || k === 'Space') &&
    document.activeElement instanceof HTMLButtonElement &&
    document.activeElement.matches(':focus-visible')
  )
    return
  if (!mapping[k] && !['Space', 'KeyX', 'KeyP', 'Escape', 'Enter', 'KeyR'].includes(k)) return
  e.preventDefault()
  if (e.repeat) return
  if (r.mode === 'ride') {
    if (mapping[k]) held.add(mapping[k])
    if (k === 'Space') jump()
    if (k === 'KeyX') r.trick(steer())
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
for (const s of junctions) {
  const marker = document.createElement('b')
  marker.style.left = (s / finish) * 100 + '%'
  el('route').append(marker)
}
const route = el('route').querySelector('i')!,
  speedBar = document.querySelector<HTMLElement>('.speed i')!
function cue() {
  if (r.slow) return moves[r.move] + '  ×' + r.combo + '  ·  Slow-mo'
  if (r.s > truck - 53 && r.s < truck + 2)
    return r.s < truck - 25 ? 'Semi ahead  ·  Stay central' : touch ? 'Hold duck!' : 'Hold ↓ to duck!'
  if (r.inAir && r.duration - r.air >= 0.4) {
    const spin = r.spinDirection ? '360° spin' : 'Steer to spin'
    return spin + (touch ? '  ·  Tap Trick' : '  ·  X to flip')
  }
  if (r.timer > 0) return r.notice
  if (r.s > 126 && r.s < 186 && !r.inAir) return r.onRamp ? 'Get ready to flip!' : 'Line up with the ramp'
  if (r.s < 24) return touch ? 'Hold ◀ or ▶ to steer' : '←   →   Steer around traffic'
  if (r.s > finish - 54) return 'Finish  ·  ' + Math.ceil(finish - r.s) + ' m'
  const direction = r.crossingSteer
  if (direction === undefined) return ''
  if (direction === 0) return steer() ? 'Release to coast' : 'Hold your line'
  return direction > 0 ? 'Aim for yellow  →' : '←  Aim for yellow'
}
function updateHUD() {
  el('speed').textContent = String(Math.round(r.speed * 3.6))
  el('points').textContent = r.score.toLocaleString('en-GB')
  speedBar.style.transform = 'scaleX(' + r.speed / (18 + extraSpeed) + ')'
  route.style.transform = 'scaleX(' + r.s / finish + ')'
  const label = r.inAir ? 'Trick' : 'Jump'
  if (el('jump').firstChild!.textContent !== label) el('jump').firstChild!.textContent = label
  const message = cue()
  if (el('cue').textContent !== message) el('cue').textContent = message
  app.dataset.slow = String(r.slow)
}
let last = performance.now()
function frame(now: number) {
  let dt = Math.min(0.1, (now - last) / 1000)
  last = now
  const playing = r.mode === 'ride'
  if (playing) {
    intro = Math.max(0, intro - dt)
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
          localStorage.setItem('kickflip-gridlock-best', String(best))
        } catch {
          /* optional */
        }
      }
      show()
    } else updateHUD()
    sound.update(r)
  } else if (r.falling) {
    const before = r.fallTime
    r.step(dt, 0, false)
    if (before < r.groundImpact && r.fallTime >= r.groundImpact) sound.play('land')
    sound.update(r)
    if (!r.falling) show()
  }
  world.draw(r, now / 1000, smooth(intro / 0.76))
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
