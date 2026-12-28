import { coastingSpeed, type Cue, type Run } from './run'

// Filtered wheel noise, deck impacts, air rush and a two-tone truck horn.
export class Sound {
  enabled = true
  context?: AudioContext
  noise?: AudioBuffer
  rolling?: GainNode
  filter?: BiquadFilterNode

  unlock() {
    if (!this.enabled || !window.AudioContext) return
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume()
      return
    }
    const ctx = (this.context = new AudioContext())
    const buf = (this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate))
    const samples = buf.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    const wheel = ctx.createBufferSource()
    wheel.buffer = buf
    wheel.loop = true
    this.rolling = ctx.createGain()
    this.rolling.gain.value = 0
    this.filter = ctx.createBiquadFilter()
    this.filter.type = 'lowpass'
    wheel.connect(this.filter).connect(this.rolling).connect(ctx.destination)
    wheel.start()
  }
  update(r: Run) {
    if (!this.context || !this.rolling || !this.filter) return
    const t = this.context.currentTime
    const slide = r.fallTime - r.groundImpact
    if (this.enabled && r.falling && !document.hidden && slide >= 0) {
      const grit = 0.13 + 0.036 * Math.cos(23 * slide)
      this.rolling.gain.setTargetAtTime(grit * Math.exp(-slide * 3.7), t, 0.018)
      this.filter.frequency.setTargetAtTime(590 + 1060 * Math.exp(-slide * 4), t, 0.025)
      return
    }
    const volume =
      this.enabled && r.mode === 'ride'
        ? r.dropping
          ? 0.091 * (r.speed / coastingSpeed)
          : r.inAir
            ? 0.023
            : 0.091 + 0.023 * Math.abs(r.vx / 7) + 0.008 * Math.sin(5 * r.s)
        : 0
    this.rolling.gain.setTargetAtTime(volume, t, 0.04)
    this.filter.frequency.setTargetAtTime((r.slow ? 14 : 38) * r.speed, t, 0.05)
  }
  play(cue: Cue) {
    const ctx = this.context
    if (!ctx || !this.enabled) return
    const horn = cue === 'horn',
      thud = cue === 'bail',
      air = cue === 'flip'
    const duration = horn ? 0.53 : thud ? 0.39 : air ? 0.28 : 0.12
    for (const f of horn ? [153, 196] : [0, thud ? 96 : air ? 0 : 194]) {
      const t = ctx.currentTime,
        vol = ctx.createGain()
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = horn ? 697 : air ? 1780 : thud ? 392 : 2450
      vol.gain.setValueAtTime(0.001, t)
      vol.gain.exponentialRampToValueAtTime(horn ? 0.072 : air ? 0.084 : thud ? 0.37 : 0.166, t + (air ? 0.08 : 0.006))
      vol.gain.exponentialRampToValueAtTime(0.001, t + duration)
      filter.connect(vol).connect(ctx.destination)
      const node = f ? ctx.createOscillator() : ctx.createBufferSource()
      if ('frequency' in node) {
        node.type = horn ? 'sawtooth' : 'triangle'
        node.frequency.setValueAtTime(f, t)
        if (!horn) node.frequency.exponentialRampToValueAtTime(f * 0.35, t + duration)
      } else node.buffer = this.noise!
      node.connect(filter)
      node.start(t)
      node.stop(t + duration)
    }
  }
}
