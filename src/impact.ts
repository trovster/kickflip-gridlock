import bangArt from './bang.svg?inline'
import crashArt from './crash.svg?inline'
import { smooth, type Run } from './run'

export function impactBursts(layer: HTMLElement) {
  const bang = new Image(),
    crash = new Image()
  bang.src = bangArt
  crash.src = crashArt
  bang.alt = 'Bang!'
  crash.alt = 'Crash!'
  layer.append(bang, crash)

  // The collision and the first road contact are separate beats. Use the fall
  // clock for both so the artwork also plays backwards during a rewind.
  function draw(r: Run, reduce: boolean) {
    const landing = r.fallTime >= r.groundImpact
    const age = landing ? r.fallTime - r.groundImpact : r.fallTime
    const length = landing ? 0.76 : r.groundImpact
    const beforeImpact = r.mode === 'rewind' && !r.fallTime
    layer.hidden = reduce || beforeImpact || age >= length || (!landing && r.cause === 'balance')
    if (layer.hidden) return
    bang.hidden = landing
    crash.hidden = !landing
    const side = landing ? r.fallSide : -r.fallSide
    const pop = smooth(age / 0.085)
    const settle = smooth((age - 0.085) / 0.11)
    const fade = smooth((age - length + 0.13) / 0.13)
    const scale = 0.32 + 0.8 * pop - 0.12 * settle - 0.18 * fade
    layer.style.setProperty('--side', String(side))
    layer.style.opacity = String(1 - fade)
    layer.style.transform = `translate(-50%, ${-43 - (15 * age) / length}%) rotate(${side * (13 - pop * 6)}deg) scale(${scale})`
  }
  function still(heading: HTMLElement) {
    const sticker = new Image()
    sticker.src = crashArt
    sticker.alt = 'Crash!'
    heading.replaceChildren(sticker)
  }
  return { draw, still }
}
