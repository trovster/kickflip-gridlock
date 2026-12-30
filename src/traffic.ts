import * as T from 'three'
import { pi, shadow } from './geometry'
import { course, position, road, slope, traffic, doorAngle, type Vehicle } from './run'
import { vehicle, door } from './vehicles'
import { lampReflections } from './reflections'

const blink = new T.MeshBasicMaterial({ color: 0xffbb29 })
const bulb = new T.BoxGeometry(0.236, 0.167, 0.108)
export class StreetTraffic {
  models = new Map<string, T.Mesh>()
  entries
  reflections?: ReturnType<typeof lampReflections>
  private comic: boolean
  private crossing?: T.Material
  constructor(scene: T.Scene, comic = false) {
    this.comic = comic
    this.entries = traffic.map((car) => this.entry(car))
    if (course.id === 'tokyo') this.reflections = lampReflections(scene, this.entries)
    for (const e of this.entries) scene.add(e.g)
  }
  private model(car: Vehicle, detail: boolean) {
    const key = car.kind + car.paint + detail
    if (!this.models.has(key)) this.models.set(key, vehicle(car.kind, car.paint, detail, this.comic))
    return this.models.get(key)!
  }
  private entry(car: Vehicle) {
    const g = new T.Group()
    const model = this.model(car, car.kind === 'semi').clone()
    if (car.cross) {
      // Keep opaque RGB and depth, but write zero to the offscreen alpha
      // channel. The shutter can then protect the exact vehicle silhouette.
      if (!this.crossing) {
        const base = model.material as T.Material
        this.crossing = base.clone()
        if (!this.comic) this.crossing.onBeforeCompile = base.onBeforeCompile
        this.crossing.blending = T.NoBlending
        this.crossing.opacity = 0
      }
      model.material = this.crossing
    }
    if (course.left && !car.cross) g.scale.x = -1
    g.add(
      model,
      car.kind === 'semi'
        ? shadow(4.1, 24)
        : car.kind === 'bus'
          ? shadow(4.35, 11.7)
          : car.kind === 'van'
            ? shadow(3.8, 7.6)
            : shadow(3.46, 6.92),
    )
    const panel = car.door ? door(car.kind, car.paint, this.comic) : null
    const lights = new T.Group()
    if (panel) {
      panel.position.set(-0.915, 0, -1.021)
      for (const s of [-1, 1]) {
        const lamp = new T.Mesh(bulb, blink)
        lamp.position.set(-0.73, car.kind === 'coupe' ? 0.611 : 0.709, s * 2.209)
        lights.add(lamp)
      }
      g.add(panel, lights)
    }
    return { g, car, panel, lights, model }
  }
  update(s: number, time: number, riderX: number, coast = 0) {
    for (const { g, car, panel, lights, model } of this.entries) {
      // Cross traffic and vehicles driving away coast on while the rider falls.
      const p = position(car, car.cross || (car.rate > 0 && car.meet > s) ? s + coast : s)
      const semi = car.kind === 'semi'
      g.visible = p.at - s > (semi ? -6.5 : -9) && p.at - s < 190 && Math.abs(p.x) < (semi ? 41 : 35)
      // Between the camera and the rider a passed roof can obscure the entire board.
      if (
        !semi &&
        p.at < s - (car.cross ? 1.16 : car.kind === 'bus' ? 4.55 : 2.38) &&
        Math.abs(p.x - riderX) < (car.cross ? 2.86 : 1.45)
      )
        g.visible = false
      if (!g.visible) continue
      // Swap geometry on the shared material as trim and wheel detail become visible.
      if (!semi && !this.comic) model.geometry = this.model(car, p.at - s < 34).geometry
      g.position.set(p.x, road(p.at), -p.at)
      g.rotation.set(car.cross ? 0 : slope(p.at, 2), heading(car), 0)
      if (panel) {
        panel.rotation.y = -doorAngle(car, s)
        lights.visible = p.at - s < 37 && Math.sin(time * 22) > 0
      }
    }
  }
}
function heading(car: Vehicle) {
  return car.cross ? (-Math.sign(car.rate) * pi) / 2 : (course.left ? car.lane > 0 : car.lane < 0) ? pi : 0
}
