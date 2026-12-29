import { courses, type Course } from './courses.ts'

// Distances are metres downhill. All traffic and the rider share the same clock
// (distance along the run), including during tricks and after a checkpoint.
export let course: Course
export let junctions: number[], finish: number, truck: number
export let escapeLines: { start: number; at: number; x: number }[]
export const ramp = { start: 0, lip: 0, x: 0, width: 5.6, height: 1.95 }
export const lineRadius = 1
export const doorBonus = 250
export const carBonus = 500
export const coastingSpeed = 11
export const extraSpeed = 5
const downhillGain = 6.95
export const topSpeed = coastingSpeed + downhillGain + extraSpeed
export const fallDuration = 1.6
export const rewindDuration = 1.65
const rewindWindow = 5
const samplesPerSecond = 60
export const wheelsDown = 0.54
export const pushOff = 0.64
export const dropDuration = 0.92
export const balanceLimit = 3
const plantTime = 0.58
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t

// Integrate a rounded grade change either side of each flat crossing.
const bend = (d: number) => (d <= -3 ? 0 : d >= 3 ? d : (d + 3) ** 2 / 12)
export function road(s: number) {
  const { grades } = course
  let y = -s * grades[0]
  junctions.forEach((j, i) => {
    y += grades[i] * bend(s - j + 10) - grades[i + 1] * bend(s - j - 10)
  })
  return y + grades[junctions.length] * bend(s - finish - 8)
}
export const slope = (s: number, radius = 0.5) => Math.atan((road(s + radius) - road(s - radius)) / (2 * radius))
export const lift = (s: number) => ramp.height * clamp((s - ramp.start) / (ramp.lip - ramp.start)) ** 1.6

export type Kind = 'sedan' | 'van' | 'taxi' | 'coupe' | 'bus' | 'semi'
export interface Vehicle {
  kind: Kind
  paint: number
  lane: number
  meet: number
  rate: number
  cross?: boolean
  door?: boolean
}
export const traffic: Vehicle[] = []
function drive(meet: number, lane: number, paint: number, kind: Kind = 'sedan', rate = lane < 0 ? -0.55 : 0.43) {
  traffic.push({ meet, lane, paint, kind, rate })
}
function cross(meet: number, lane: number, rate: number, paint: number, kind: Kind = 'sedan') {
  traffic.push({ meet, lane, rate, paint, kind, cross: true })
}
export const cars = ['sedan', 'coupe', 'van', 'sedan', 'sedan', 'coupe'] as const
export function random(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
function sanFrancisco() {
  drive(35, 5, 4, 'taxi', 0.51)
  drive(57, 1.75, 3, 'van', 0.5)
  drive(9, -5, 0, 'coupe')
  drive(32, -1.95, 2)
  drive(61, -5, 5, 'van')
  cross(80, 2.7, 0.62, 1)
  cross(85, -6.1, -0.57, 4, 'taxi')
  drive(110, -1.85, 0, 'van')
  drive(132, 5, 1)
  drive(143, -5, 6, 'coupe')
  drive(161, -1.85, 4, 'taxi')
  for (let i = -1; i <= 1; i++) {
    cross(193, i * 6.8 + 1, 0.69, i + 1, i === 0 ? 'taxi' : 'sedan')
    cross(199, i * 7 - 1, -0.65, 5 - i, i === 1 ? 'van' : 'coupe')
  }
  drive(235, -5, 1)
  drive(252, 1.75, 2, 'coupe')
  drive(268, -1.85, 4, 'taxi')
  drive(287, 5, 5, 'van')
  cross(308, -3, 0.59, 3, 'van')
  cross(313, 6.4, -0.74, 0)
  drive(341, -5, 6)
  drive(362, 1.75, 4, 'taxi')
  drive(379, -1.85, 2)
  drive(395, 5, 3, 'coupe')
  cross(truck, 0.75, 0.45, 1, 'semi')
  drive(461, -5, 3, 'coupe')
  drive(478, 5, 2, 'van')
  drive(497, 1.75, 1)
  drive(514, -1.85, 5, 'van')
  cross(535, 0.55, 0.79, 4, 'taxi')
  cross(541, -4.9, -0.7, 6, 'coupe')
  drive(568, 5, 6)
  drive(583, -1.85, 1, 'coupe')
  drive(605, 1.75, 3, 'van')
  drive(614, -5, 4, 'taxi')
  // Leave enough time to move left after the taxi when holding forward.
  drive(637, -1.85, 0)
  cross(649, -0.48, 0.67, 1)
  cross(649, 5.6, 0.67, 0, 'van')
  cross(655, 2.8, -0.65, 5)
  drive(682, 5, 4, 'taxi')
  drive(699, -1.85, 1)
  drive(720, 1.75, 6, 'coupe')
  drive(737, -5, 2, 'van')
  drive(758, 5, 4, 'taxi')
}

function cityTraffic() {
  const direction = course.left ? -1 : 1
  const rand = random(course.seed)
  const laneCar = (s: number, lane: number, kind: Kind) =>
    drive(s, lane, Math.floor(rand() * 10), kind, lane * direction < 0 ? -0.55 : 0.43)
  for (let i = 0; i <= junctions.length; i++) {
    const start = junctions[i - 1] ?? 0
    const at = junctions[i] ?? finish
    // The lanes open up before each decision. Centre the board between
    // crossings, then take the marked gap, launch or duck.
    const afterRamp = course.crossings[i - 1] === 'ramp'
    const sign = afterRamp ? Math.sign(ramp.x) : (i + course.seed) % 2 ? 1 : -1
    // With no mid-air steering, the landing lane needs room at full speed.
    laneCar(start + 31, -5 * sign, 'taxi')
    const inside = i === 0 ? direction : afterRamp ? -sign : sign
    laneCar(start + 42, 1.8 * inside, i % 2 ? 'sedan' : course.id === 'london' ? 'bus' : 'van')
    if (at - start > 100) laneCar(start + 51, sign * 5, i % 3 ? 'coupe' : 'van')
    if (i === junctions.length) break
    const line = course.crossings[i]
    if (line === 'truck') {
      cross(truck, 0.75 * direction, 0.45 * direction, 1, 'semi')
    } else if (line === 'ramp') {
      for (let j = -1; j <= 1; j++) {
        cross(at - 3, j * 6.8 + 1, 0.69 * direction, j + 1, j ? 'sedan' : 'taxi')
        cross(at + 3, j * 7 - 1, -0.65 * direction, 5 - j, j === 1 ? 'van' : 'coupe')
      }
    } else {
      const side = Math.sign(line)
      cross(at - 2, line - side * 4.6, direction * 0.63, i, i % 2 ? 'taxi' : 'sedan')
      cross(at + 3, line + side * 4.95, -direction * 0.68, 8 - i, 'van')
      if (Math.abs(line) > 3) cross(at - 2, line - side * 11, direction * 0.63, 4, 'coupe')
    }
  }
}

// The renderer and the simulation share one active course. Only the home
// screen can switch it, before a run or checkpoint has been created.
export function selectCourse(next: Course) {
  course = next
  junctions = course.junctions
  finish = course.finish
  truck = junctions[course.crossings.indexOf('truck')]
  const lip = junctions[course.crossings.indexOf('ramp')] - 10
  Object.assign(ramp, { lip, x: course.rampX, start: lip - 14 })
  escapeLines = course.crossings.flatMap((line, i) => {
    if (typeof line !== 'number') return []
    const at = junctions[i]
    const lead = course.id === 'sf' ? (i < 4 ? 43 : 36) : Math.min(49, at - (junctions[i - 1] ?? 0) - 48)
    return [{ start: at - lead, at, x: line }]
  })
  traffic.length = 0
  if (course.id === 'sf') sanFrancisco()
  else cityTraffic()
  const rand = random(course.seed)
  for (const side of [-1, 1]) {
    for (let s = side === 1 ? 5 : 2; s < finish; s += 7 + Math.floor(rand() * 4)) {
      if (junctions.some((j) => Math.abs(s - j) < 15)) continue
      const kind = cars[Math.floor(rand() * cars.length)]
      // Keep doors shut along the marked kerb lane without changing the random
      // sequence for the rest of the street.
      const marked = escapeLines.some(({ start, at, x }) => s >= start && s < at && side * x > 3.5)
      traffic.push({
        kind,
        lane: side * 7.6,
        meet: s,
        rate: 0,
        paint: Math.floor(rand() * 10),
        door: kind !== 'van' && s > 20 && rand() < 0.31 && !marked,
      })
    }
  }
}
selectCourse(courses[0])

export function position(car: Vehicle, s: number) {
  const advance = (s - car.meet) * car.rate
  return car.cross ? { x: car.lane + advance, at: car.meet } : { x: car.lane, at: car.meet + advance }
}
export const doorAngle = (car: Vehicle, s: number) => (car.door ? smooth((s - car.meet + 18) / 6) * 1.42 : 0)
const doorDepth = 1.17
const doorReach = (car: Vehicle, s: number) => 1.18 + 1.45 * Math.sin(doorAngle(car, s))
export type Hit = 'car' | 'crossing' | 'door' | 'truck' | 'wheels' | 'balance'
export function collision(car: Vehicle, s: number, x: number, y: number, duck: number): Hit | undefined {
  const pos = position(car, s),
    dx = Math.abs(pos.x - x),
    dz = Math.abs(pos.at - s)
  if (car.kind === 'semi') {
    if (dz > 1.65 || dx > 10) return
    if (dx > 5.25) return 'wheels'
    if (duck < 0.66 || y > 0.05) return 'truck'
    return
  }
  if (dz < doorDepth && car.door && dx < doorReach(car, s) && y < 1.32) return 'door'
  if (car.kind === 'bus') return dx < 1.34 && dz < 4.54 && y < 4.3 ? 'car' : undefined
  const van = car.kind === 'van'
  if (y > (van ? 2.1 : car.kind === 'coupe' ? 1.25 : car.kind === 'taxi' ? 1.64 : 1.43)) return
  const length = van ? 2.67 : 2.35
  if (car.cross ? dx < length && dz < 1.14 : dx < 1.13 && dz < length) return car.cross ? 'crossing' : 'car'
}
export type Mode = 'title' | 'ride' | 'paused' | 'crash' | 'rewind' | 'finish'
export type Cue = 'pop' | 'flip' | 'land' | 'bail' | 'clear' | 'win' | 'horn'
export const tips = {
  balance: 'Lost your balance. Tap Down again to come out of a handstand before the timer runs out.',
  car: 'Carve around the traffic. Leave room for the vans.',
  crossing: 'Watch the crosswalks. Aim behind the moving cars.',
  door: 'Flashing lights mean a door is about to swing out.',
  truck: 'Hold duck before you reach the trailer.',
  wheels: 'Stay between the wheels and hold duck.',
}
export const moves = ['Kickflip', 'Heelflip', '360 shove-it', 'Christ Air', 'Backflip']
export const christAir = 3
export const backflip = 4
type RampMove = typeof christAir | typeof backflip

// Capture the simulation, including pending trick rewards and the checkpoint.
// Checkpoints are replaced wholesale. Bails and audio belong to the attempt.
function snapshot(run: Run) {
  const { mode, crashes, sound, ...frame } = run
  return frame
}
type RideFrame = ReturnType<typeof snapshot>

export class Run {
  mode: Mode = 'title'
  s = 0
  x = course.left ? -1.8 : 1.8
  vx = 0
  y = 0
  duck = 0
  push = 0
  clock = 0
  // Active play time runs at normal speed even when a trick slows the street.
  rideTime = 0
  // Keep the path back to the start of this attempt so consecutive rewinds
  // can cross the same stretch. Private fields stay out of the snapshots.
  #history: RideFrame[] = []
  #rewind?: { elapsed: number; impact: number; target: RideFrame }
  dropTime = dropDuration
  private jumpQueued = false
  private rampMove?: RampMove
  private suppressDuck = false
  handstand = false
  balance = 0
  invert = 0
  landed = 0
  air = 0
  duration = 0
  big = false
  onRamp = false
  spinDirection = 0
  spinStart = 0
  spinDuration = 0
  move = 0
  spinning = 0
  moveTime = 0
  trickStart = 0
  combo = 0
  points = 0
  crashes = 0
  tricks = 0
  jumpedCars = 0
  closeCalls = 0
  private airborneCars = 0
  bonus = ''
  bonusTime = 0
  cleared = 0
  notice = ''
  timer = 0
  cause: Hit = 'car'
  fallTime = 0
  fallSide = 1
  save = { s: 0, points: 0, tricks: 0, cleared: 0, jumpedCars: 0, closeCalls: 0 }
  sound: (name: Cue) => void = () => {}
  get dropping() {
    return this.dropTime < dropDuration
  }
  get speed() {
    if (this.dropping) return coastingSpeed * smooth((this.dropTime - pushOff) / (dropDuration - pushOff))
    return (
      coastingSpeed +
      downhillGain * (1 - Math.exp(-this.s / 110)) -
      1.15 * smooth(1 - Math.abs(this.s - truck) / 36) +
      this.push * extraSpeed
    )
  }
  get falling() {
    return this.mode === 'crash' && this.fallTime < fallDuration
  }
  get canRewind() {
    return !!this.rewindTarget()
  }
  get rewindProgress() {
    return smooth((this.#rewind?.elapsed ?? 0) / rewindDuration)
  }
  get groundImpact() {
    return 0.5 + 0.14 * this.y
  }
  get spinYaw() {
    if (!this.spinDuration) return 0
    return this.spinDirection * 2 * Math.PI * smooth((this.air - this.spinStart) / this.spinDuration)
  }
  get slow() {
    return this.spinning > 0
  }
  get score() {
    return Math.max(0, Math.floor(this.s) * 5 + this.points - this.crashes * 250)
  }
  get inAir() {
    return this.duration > 0
  }
  get progress() {
    return this.duration ? this.air / this.duration : 0
  }
  get flip() {
    return this.spinning ? 1 - this.spinning / this.moveTime : 0
  }
  get crossingSteer() {
    for (const { start, at, x } of escapeLines) {
      if (this.s < start || this.s >= at - 8) continue
      // Releasing the controls lets the board coast sideways for about
      // another tenth of a second. Cue the release before it overshoots.
      const offset = x - (this.x + this.vx * 0.095)
      return Math.abs(offset) <= lineRadius ? 0 : Math.sign(offset)
    }
  }

  reset(checkpoint = false, dropIn = false) {
    const save = this.save,
      crashes = this.crashes
    this.#history.length = 0
    this.#rewind = undefined
    Object.assign(this, new Run(), { sound: this.sound, mode: 'ride' })
    if (checkpoint) Object.assign(this, save, { save, crashes })
    if (dropIn && !this.s) this.dropTime = 0
  }
  private record() {
    const last = this.#history.at(-1)
    if (last && Math.floor(last.rideTime * samplesPerSecond) === Math.floor(this.rideTime * samplesPerSecond)) return
    this.#history.push(snapshot(this))
  }
  private rewindTarget(): RideFrame | undefined {
    if (this.mode !== 'crash' || this.falling || this.rideTime <= rewindWindow + 1e-9) return
    // Prefer a point where steering is available, close to four seconds
    // before impact. A long slow-motion jump can span the entire window.
    let target: RideFrame | undefined
    let best = Infinity
    for (let i = this.#history.length - 1; i >= 0; i--) {
      const frame = this.#history[i]
      const back = this.rideTime - frame.rideTime
      if (back > rewindWindow) break
      if (back < 3) continue
      const midTrick = frame.duration || frame.onRamp || frame.invert || frame.handstand
      const cost = Math.abs(back - 4) + (midTrick ? 2 : 0)
      if (cost < best) {
        target = frame
        best = cost
      }
    }
    return target
  }
  rewind() {
    const target = this.rewindTarget()
    if (!target) return
    this.#rewind = { elapsed: 0, impact: this.rideTime, target }
    this.mode = 'rewind'
  }
  private reverse(dt: number) {
    const rewind = this.#rewind!
    rewind.elapsed += dt
    const { impact, target } = rewind
    // Unroll the deterministic fall first, then consume the recorded path.
    // Discarding future frames here lets a subsequent ride branch cleanly.
    const time = mix(impact + fallDuration, target.rideTime, this.rewindProgress)
    if (time >= impact) {
      this.fallTime = time - impact
      return
    }
    let frame = this.#history.at(-1)!
    while (frame !== target && frame.rideTime > time) {
      this.#history.pop()
      frame = this.#history.at(-1)!
    }
    Object.assign(this, frame)
    if (rewind.elapsed >= rewindDuration) {
      this.#rewind = undefined
      this.mode = 'ride'
    }
  }
  message(text: string) {
    this.notice = text
    this.timer = 1.12
  }
  private reward(label: string, points: number) {
    this.points += points
    this.bonus = label + '  +' + points.toLocaleString('en-GB')
    this.bonusTime = 1.4
    this.sound('clear')
  }
  // These are presses, separate from holding a key to accelerate or lie down.
  vertical(down: boolean) {
    if (this.mode !== 'ride') return
    if (down && this.handstand) {
      this.handstand = false
      this.suppressDuck = true
      return
    }
    const move = down ? backflip : christAir
    if (this.big) this.trick(0, move)
    else if (this.onRamp) this.rampMove = move
  }
  startHandstand() {
    if (this.mode !== 'ride' || this.inAir || this.onRamp || this.invert || this.handstand) return
    this.jumpQueued = false
    this.handstand = true
    this.balance = 0
    this.sound('pop')
  }
  private bail(cause: Hit, away: number) {
    this.mode = 'crash'
    this.cause = cause
    this.fallSide =
      Math.abs(this.x) > 3 || (Math.abs(away) < 0.18 && this.x !== 0) ? -Math.sign(this.x) : Math.sign(away || this.vx || 1)
    this.crashes++
    this.sound('bail')
  }
  jump(big = false) {
    if (this.mode !== 'ride' || this.inAir || this.duck > 0.4) return
    if (!big && (this.handstand || this.invert || this.onRamp)) return
    if (this.dropping) {
      this.jumpQueued = true
      return
    }
    this.big = big
    this.air = this.combo = 0
    this.duration = big ? 1.88 : 0.91
    this.vx = 0
    this.onRamp = false
    this.sound('pop')
  }
  trick(steer: number, special?: RampMove) {
    if (this.mode !== 'ride' || !this.inAir || this.slow || this.invert || (special && !this.big)) return
    if (this.duration - this.air < (special ? 0.58 : 0.25)) return
    this.move = special ?? (steer < 0 ? 1 : steer > 0 ? 2 : this.combo % 3)
    this.moveTime = this.spinning = Math.min(special ? 1.04 : 0.52, this.duration - this.air - 0.03)
    if (!this.combo) this.trickStart = this.air
    this.combo++
    this.timer = 0
    this.sound('flip')
  }
  private touchDown() {
    this.duration = this.y = this.spinning = 0
    this.spinDuration = this.spinStart = this.spinDirection = 0
    this.landed = 0.32
    const value = (this.big ? 1000 : 0) + 250 * this.combo * (this.combo + 1)
    this.points += value
    this.tricks += this.combo
    if (value) this.message((this.big ? 'Gap cleared' : moves[this.move]) + '  +' + value)
    this.sound('land')
    this.big = this.onRamp = false
  }
  step(dt: number, steer: number, crouch: boolean, forward = false) {
    if (this.mode === 'rewind') {
      this.reverse(dt)
      return
    }
    if (this.falling) {
      this.fallTime = Math.min(fallDuration, this.fallTime + dt)
      return
    }
    if (this.mode !== 'ride') return
    if (this.dropping) {
      const before = this.dropTime
      this.dropTime = Math.min(dropDuration, before + dt)
      if (before < wheelsDown && this.dropTime >= wheelsDown) this.sound('land')
      if (this.dropping) return
      if (this.jumpQueued) this.jump()
      dt -= dropDuration - before
    }
    this.record()
    this.rideTime += dt
    dt *= this.slow ? 0.43 : 1
    this.clock += dt
    this.timer -= dt
    this.bonusTime -= dt
    this.landed = Math.max(0, this.landed - dt)
    this.spinning = Math.max(0, this.spinning - dt)
    this.push = mix(this.push, Number(forward), 1 - Math.exp(-dt * (forward ? 3.2 : 2.4)))
    const last = this.s
    this.s = Math.min(finish, this.s + this.speed * dt)
    if (!crouch) this.suppressDuck = false
    const lie = crouch && !this.suppressDuck && !this.handstand && !this.invert && !this.inAir && !this.onRamp
    this.duck = mix(this.duck, lie ? 1 : 0, 1 - Math.exp(-dt * 14))
    // Left and right in the air only affect rotation. Keep the takeoff lane.
    this.vx = this.inAir ? 0 : mix(this.vx, steer * 7.1, 1 - Math.exp(-dt * 10))
    this.x = clamp(this.x + this.vx * dt, -6.3, 6.3)
    if (Math.abs(this.x) >= 6.3) this.vx = 0

    const aboveRamp = this.s >= ramp.start && last <= ramp.lip && Math.abs(this.x - ramp.x) <= ramp.width / 2
    if (this.handstand) {
      this.balance += dt
      if (this.balance >= balanceLimit) {
        this.bail('balance', Math.sin(this.balance * 8))
        return
      }
      this.invert = Math.min(1, this.invert + dt / plantTime)
    } else if (this.invert) {
      this.invert = Math.max(0, this.invert - dt / 0.46)
      if (!this.invert && this.balance >= plantTime) {
        this.tricks++
        this.reward('Handstand', 500)
      }
    }
    // An ollie that lands on the incline can still take the launch.
    if (this.inAir && this.air > 0 && !this.big && aboveRamp && this.y <= lift(this.s)) this.touchDown()
    if (!this.inAir) {
      this.onRamp = aboveRamp
      if (!aboveRamp) this.rampMove = undefined
      this.y = this.onRamp ? lift(this.s) : 0
      if (this.onRamp && this.s >= ramp.lip) {
        this.duck = 0
        this.jump(true)
        if (this.rampMove) this.trick(0, this.rampMove)
        this.rampMove = undefined
      }
    }
    if (this.inAir) {
      // Commit to a full turn, then let the rider reverse the spin for
      // a second revolution off the ramp. Leave room to land wheels down.
      const remaining = this.duration - this.air
      if (steer && this.air >= this.spinStart + this.spinDuration && remaining >= 0.4) {
        this.spinStart = this.air
        this.spinDuration = Math.min(0.83, remaining - 0.03)
        this.spinDirection = -Math.sign(steer)
      }
      this.air += dt
      const t = clamp(this.progress)
      this.y = (this.big ? ramp.height * (1 - t) : 0) + (this.big ? 15.6 : 7.55) * t * (1 - t)
      if (t >= 1) this.touchDown()
    }
    let closeCall = false
    for (const car of traffic) {
      if (Math.abs(car.meet - this.s) > 10) continue
      const hit = collision(car, this.s, this.x, this.y, this.duck)
      if (hit) {
        const away = car.cross ? car.rate : this.x - position(car, this.s).x
        this.bail(hit, away)
        return
      }
      // Cross the centre of the vehicle once, above its roof. A jump that
      // clips another car before landing never earns the pending points.
      if (this.inAir && last < car.meet && this.s >= car.meet && car.kind !== 'semi') {
        const dx = Math.abs(position(car, this.s).x - this.x)
        if (dx < (car.cross ? 2.06 : 0.9)) this.airborneCars++
      }
      if (car.door && !this.inAir && last < car.meet + doorDepth && this.s >= car.meet + doorDepth) {
        const gap = Math.abs(car.lane - this.x) - doorReach(car, this.s)
        if (gap >= 0 && gap <= 0.55) closeCall = true
      }
    }
    if (closeCall) {
      this.closeCalls++
      this.reward('Close call', doorBonus)
    }
    if (!this.inAir && this.airborneCars) {
      this.jumpedCars += this.airborneCars
      this.reward(this.airborneCars === 1 ? 'Car jump' : this.airborneCars + ' car jumps', this.airborneCars * carBonus)
      this.airborneCars = 0
    }
    if (last < truck - 50 && this.s >= truck - 50) this.sound('horn')
    if (this.cleared < junctions.length && this.s > junctions[this.cleared] + 7) {
      this.cleared++
      if (junctions[this.cleared - 1] === truck) {
        this.message('Under the semi  +1000')
        this.points += 1000
        this.sound('clear')
      }
    }
    // Clear approach to the next block. Never start a retry inside a vehicle.
    if (this.cleared && this.save.cleared < this.cleared && this.s > junctions[this.cleared - 1] + 10 && !this.inAir) {
      this.save = {
        s: junctions[this.cleared - 1] + 10,
        points: this.points,
        tricks: this.tricks,
        cleared: this.cleared,
        jumpedCars: this.jumpedCars,
        closeCalls: this.closeCalls,
      }
    }
    if (this.s === finish) {
      this.mode = 'finish'
      this.sound('win')
    }
  }
}
