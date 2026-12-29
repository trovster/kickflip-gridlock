import * as T from 'three'
import { Skater } from './skater'
import { street } from './street'
import { StreetTraffic } from './traffic'
import { climates, weather } from './climate'
import { skyline } from './landmarks'
import { bay } from './bay'
import { Shutter } from './shutter'
import { atmosphere } from './atmosphere'
import {
  course,
  road,
  slope,
  type Run,
  clamp,
  mix,
  smooth,
  truck,
  ramp,
  finish,
  fallDuration,
  dropDuration,
  pushOff,
  coastingSpeed,
} from './run'

const sunlight = new T.Vector3(-22, 29, -61)
const hill = new T.Vector3(0, 0.17, 1).normalize()
const lightRight = new T.Vector3().crossVectors(hill, sunlight).normalize()
const lightUp = new T.Vector3().crossVectors(sunlight, lightRight).normalize()

export class World {
  renderer: T.WebGLRenderer
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(54, 1, 0.075, 950)
  rider: Skater
  city = new T.Scene()
  backdrop!: ReturnType<typeof bay>
  cars!: StreetTraffic
  blocks!: ReturnType<typeof street>
  skyline!: ReturnType<typeof skyline>
  weather!: ReturnType<typeof weather>
  sky = new T.HemisphereLight()
  sun = new T.DirectionalLight(0xffe8cc, 8.35)
  reduce = matchMedia('(prefers-reduced-motion: reduce)')
  shutter = new Shutter()
  streetPlane = new T.Vector2()
  factors = new T.Vector2()
  comic = false
  constructor(canvas: HTMLCanvasElement, model: T.Group, comic = false) {
    this.rider = new Skater(model)
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFShadowMap
    this.scene.add(this.city, this.rider.root, this.sky, this.sun, this.sun.target)
    this.buildCourse(comic)
    this.sun.castShadow = true
    const shadow = this.sun.shadow
    const coarse = matchMedia('(pointer:coarse)').matches
    shadow.mapSize.setScalar(coarse ? 1024 : 2048)
    // Aim the long edge of the shadow map along the grade. This keeps both
    // kerbs in range all the way to the next crossing without a second pass.
    shadow.camera.up.copy(hill)
    Object.assign(shadow.camera, { left: -23, right: 23, bottom: -39, top: 36, near: 1, far: 140 })
    shadow.camera.updateProjectionMatrix()
    shadow.bias = coarse ? -0.00075 : -0.00043
    shadow.normalBias = coarse ? 0.046 : 0.032
    shadow.radius = coarse ? 0.8 : 1.12
    const resize = () => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      if (!w || !h) return
      this.camera.aspect = w / h
      this.renderer.setPixelRatio(
        Math.min(2, devicePixelRatio, Math.sqrt((matchMedia('(pointer:coarse)').matches ? 1700000 : 2750000) / (w * h))),
      )
      this.renderer.setSize(w, h, false)
      this.camera.updateProjectionMatrix()
    }
    new ResizeObserver(resize).observe(canvas)
    resize()
  }
  buildCourse(comic = this.comic) {
    this.comic = comic
    // The renderer and rider persist. Release the old blocks, car detail
    // variants and textures before building another level on the same canvas.
    const materials = new Set<T.Material>()
    const geometries = new Set<T.BufferGeometry>()
    this.city.traverse((node) => {
      if (node instanceof T.Mesh || node instanceof T.LineSegments) {
        geometries.add(node.geometry)
        materials.add(node.material)
      }
    })
    this.cars?.models.forEach((m) => geometries.add(m.geometry))
    geometries.forEach((g) => g.dispose())
    for (const m of materials) {
      if ('map' in m && m.map instanceof T.Texture) m.map.dispose()
      m.dispose()
    }
    this.city.clear()
    const climate = climates[course.id]
    sunlight.set(...climate.direction)
    lightRight.crossVectors(hill, sunlight).normalize()
    lightUp.crossVectors(sunlight, lightRight).normalize()
    this.sun.color.setHex(climate.sun)
    this.sun.intensity = comic ? Math.min(4.1, climate.power * 0.72 + 1.15) : climate.power
    const evening = course.id === 'tokyo' || course.id === 'shanghai'
    this.sky.color.setHex(evening ? 0x9ca9ff : 0xdae5ff)
    this.sky.groundColor.setHex(evening ? 0xd595b6 : 0xf7d4b9)
    this.sky.intensity = comic ? (evening ? 1.65 : 2.15) : climate.ambient
    this.renderer.shadowMap.type = comic ? T.BasicShadowMap : T.PCFShadowMap
    this.factors.set(climate.mist, climate.glow)
    this.scene.background = new T.Color(climate.sky[0])
    this.scene.fog = new T.Fog(climate.fog, course.id === 'london' ? 5 : 20, climate.range * (comic ? 1.18 : 1))
    this.cars = new StreetTraffic(this.city, comic)
    this.blocks = street(this.city, comic)
    this.backdrop = bay(comic)
    this.skyline = skyline()
    this.weather = weather()
    this.city.add(this.backdrop, this.skyline.group, this.weather.lines)
    atmosphere(this.scene, matchMedia('(pointer:coarse)').matches, this.streetPlane, this.factors, comic)
  }
  draw(r: Run, time: number) {
    const { camera: cam, rider, sun } = this
    const { x, y } = r,
      title = r.mode === 'title'
    const start = title ? 0 : r.dropTime
    const poster = 1 - smooth((start - 0.19) / (dropDuration - 0.19))
    const portrait = mix(clamp((1.4 - cam.aspect) / 0.77), 1, cam.aspect <= 1 ? poster : 0)
    // Integrate the push-off speed uphill of the starting line. Reach the
    // normal coasting speed at zero metres, with the whole route still ahead.
    const span = dropDuration - pushOff
    const roll = clamp((start - pushOff) / span)
    const s = r.s - coastingSpeed * span * (0.5 - roll ** 3 * (1 - 0.5 * roll))
    const idle = this.reduce.matches ? 0 : time
    const motion = this.reduce.matches ? 0 : 1
    const bottom = road(s)
    const gradeAhead = (bottom - road(s + 48)) / 48
    this.streetPlane.set(bottom + gradeAhead * s, gradeAhead)
    rider.root.position.set(x, bottom, -s)
    rider.pose(r, idle, this.reduce.matches)
    const seconds = title ? idle : r.clock + r.fallTime
    this.skyline.update(s, seconds)
    this.weather.update(s, bottom, this.reduce.matches ? 0 : seconds)
    this.blocks(s)
    const coast = r.fallTime * (1 - r.fallTime / (2 * fallDuration)) * r.speed * 0.6
    this.cars.update(r.s, r.clock + r.fallTime, x, coast)
    // Move the sun's projection in whole shadow texels. Lamp posts, cables
    // and building edges then stay fixed on the asphalt as the camera moves.
    const target = sun.target.position.set(0, road(s + 30) + 3, -s - 30)
    const { camera: light, mapSize } = sun.shadow
    const texelX = (light.right - light.left) / mapSize.x
    const texelY = (light.top - light.bottom) / mapSize.y
    const u = target.dot(lightRight),
      v = target.dot(lightUp)
    target.addScaledVector(lightRight, Math.round(u / texelX) * texelX - u)
    target.addScaledVector(lightUp, Math.round(v / texelY) * texelY - v)
    sun.position.copy(target).add(sunlight)

    // Drop to deck height on the approach so the gap under the trailer is visible.
    const tuck = Math.max(r.duck, smooth((s - truck + 1.65) / 3.3))
    const low = smooth((s - truck + 31) / 13) * (1 - smooth((s - truck - 5) / 11)) * tuck
    const turn = r.vx / 7.1
    const air = Math.sin(r.progress * Math.PI)
    // Reveal the hands and the length of the reclining pose from one side.
    // Centre the camera again to follow the deck underneath the trailer.
    const balance = motion * smooth(r.invert)
    const recline = motion * r.duck * (1 - low)
    const side = 1.85 * balance + 1.15 * recline
    const range = mix(4.76 + portrait * 1.32 - low * 1.68 + air * 0.3, 3.81 + portrait * 1.58, poster)
    // Swing to a three-quarter view on a big flip, settling behind the deck before touchdown.
    const arc =
      r.big && r.combo
        ? motion * smooth(r.progress * 3) * smooth((1 - r.progress) * 3) * smooth((r.air - r.trickStart) * 2.7)
        : 0
    const off = mix(
      -turn * 0.45 - arc * 1.78 - side,
      -1.15 * (1 - portrait) + 0.23 * portrait + Math.sin(idle * 0.36) * 0.027,
      poster,
    )
    // Follow the lip into the air without a sudden camera step on takeoff.
    const launch = r.big
      ? 1 - smooth((r.progress - 0.15) / 0.8)
      : r.onRamp
        ? smooth((s - ramp.start) / (ramp.lip - ramp.start))
        : 0
    const rise = mix(
      3.06 + portrait * 0.38 - low * (2.14 + 0.18 * smooth((truck - s - 7) / 9)),
      1.24 + 0.65 * portrait,
      poster,
    )
    const height = road(s - range) + rise + y * (0.52 + 0.46 * launch) - 0.58 * balance - 0.42 * recline
    cam.position.set(x + off, height, -s + range)
    // Keep the wheels in frame as the board approaches the flat cross streets.
    const grade = mix(slope(s + 4, 15), slope(s - range / 2, 7), 0.66 * (1 - launch) * (1 - low))
    cam.fov = mix(55 + portrait * 10 + motion * (2 * air + 4 * r.push), 48 + portrait * 9, poster)
    const pitch = grade - mix(0.238 + portrait * 0.04 - low * 0.174 + 0.092 * launch, 0.094 + 0.102 * portrait, poster)
    const yaw = mix(-turn * 0.052 - arc * 0.308 - Math.atan2(side, range) * 0.88, -0.064 * (1 - portrait), poster)
    cam.rotation.set(pitch, yaw, motion * (0.076 * turn + poster * 0.018), 'YXZ')
    if (r.fallTime) {
      // Ease into a low tracking shot as the rider separates from the board.
      const hips = rider.shirt.getWorldPosition(new T.Vector3())
      const follow = smooth(r.fallTime / 0.45)
      const close = smooth(r.fallTime / 1.32) * motion
      const from = cam.quaternion.clone()
      const gap = 4.34 + 1.56 * portrait - close * 1.16
      cam.position.lerp(
        new T.Vector3(
          hips.x - r.fallSide * (0.5 + close * 0.34),
          road(-hips.z - gap) + 2.35 - close * 0.69 + portrait * 0.24,
          hips.z + gap,
        ),
        follow,
      )
      cam.lookAt(hips.x - (0.24 - 0.23 * portrait) * r.fallSide, hips.y + 0.21, hips.z)
      cam.quaternion.slerp(from, 1 - follow)
      cam.fov = mix(cam.fov, 47 + portrait * 9, close)
    }
    if (course.id === 'rio' && s < 16) {
      const reveal = Math.max(poster, (1 - smooth(s / 13)) * (1 - 0.66 * portrait))
      cam.fov += (17 + 19 * portrait) * reveal
      // Keep both the skater and Corcovado in view on a narrow screen.
      cam.position.x -= 0.78 * portrait * reveal
      cam.rotation.x = mix(cam.rotation.x, 0.115 - 0.05 * portrait, reveal)
      cam.rotation.y = mix(cam.rotation.y, -0.22 - 0.145 * portrait, reveal)
      cam.position.y = mix(cam.position.y, bottom + 1.38 + portrait * 0.31, reveal)
    }
    if (course.id !== 'sf' && s > finish - 52) {
      const reveal = smooth((s - finish + 52) / 48)
      cam.position.y = mix(cam.position.y, bottom + 2.48, reveal)
      cam.position.z += 1.4 * reveal
      cam.rotation.x = mix(cam.rotation.x, 0.024, reveal)
    }
    // Leave room for the logo above the helmet and the menu below the wheels.
    if (poster && cam.aspect <= 1) {
      const height = this.renderer.domElement.clientHeight
      const short = smooth((800 - height) / 230)
      const compact = smooth((655 - height) / 90)
      cam.fov += (3 + 9 * short) * poster
      cam.rotation.x -= (course.id === 'rio' ? 0.027 + 0.09 * compact : 0.005 + 0.032 * compact) * poster
    }
    // Leave the landmark visible beside the results, or above them on a phone.
    if (r.mode === 'finish') {
      if (course.id === 'shanghai') {
        cam.position.y += 3.3
        cam.position.z += 8.4
      }
      if (cam.aspect > 1) cam.rotation.y += 0.28
      else {
        cam.rotation.x -= 0.19
        cam.fov += 10
      }
    }
    cam.updateProjectionMatrix()
    const lift = course.id === 'sf' ? (36 * s) / finish : 3
    this.backdrop.position.set(x * 0.6, cam.position.y + lift, -s - 530)
    this.backdrop.scale.y = course.id === 'sf' ? 1 : course.id === 'rio' ? 2.42 : 1.82
    this.backdrop.scale.x = Math.max(course.id === 'rio' ? 1.43 : 1, r.mode === 'finish' ? cam.aspect * 0.8 : 1)
    if (course.id === 'rio') {
      const opening = Math.max(poster, 1 - smooth(s / 12))
      this.backdrop.position.x += 190 * opening
    }
    this.renderer.render(this.scene, cam)
    if (!this.comic && r.mode === 'ride' && motion && r.speed > 0) {
      this.shutter.apply(this.renderer, r.speed * (r.slow ? 0.43 : 1), grade - pitch, cam.fov, turn)
    }
  }
}
