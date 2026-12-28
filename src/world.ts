import * as T from 'three'
import { Skater } from './skater'
import { street } from './street'
import { StreetTraffic } from './traffic'
import { bay } from './bay'
import { Shutter } from './shutter'
import { atmosphere } from './atmosphere'
import { road, slope, type Run, clamp, mix, smooth, truck, ramp, finish, fallDuration } from './run'

const sunlight = new T.Vector3(-22, 29, -61)
const hill = new T.Vector3(0, 0.17, 1).normalize()
const lightRight = new T.Vector3().crossVectors(hill, sunlight).normalize()
const lightUp = new T.Vector3().crossVectors(sunlight, lightRight).normalize()

export class World {
  renderer: T.WebGLRenderer
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(54, 1, 0.075, 950)
  rider = new Skater()
  backdrop = bay()
  cars = new StreetTraffic(this.scene)
  blocks = street(this.scene)
  sun = new T.DirectionalLight(0xffe8cc, 8.35)
  reduce = matchMedia('(prefers-reduced-motion: reduce)')
  shutter = new Shutter()
  streetPlane: T.Vector2
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFShadowMap
    this.scene.background = new T.Color(0xbacbd7)
    this.scene.fog = new T.Fog(0xe4e5e5, 20, 190)
    const sky = new T.HemisphereLight(0xdae5ff, 0xf7d4b9, 0.56)
    this.scene.add(this.backdrop, this.rider.root, sky, this.sun, this.sun.target)
    this.sun.castShadow = true
    const shadow = this.sun.shadow
    const coarse = matchMedia('(pointer:coarse)').matches
    this.streetPlane = atmosphere(this.scene, coarse)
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
        Math.min(
          2,
          devicePixelRatio,
          Math.sqrt((matchMedia('(pointer:coarse)').matches ? 1700000 : 2750000) / (w * h)),
        ),
      )
      this.renderer.setSize(w, h, false)
      this.camera.updateProjectionMatrix()
    }
    new ResizeObserver(resize).observe(canvas)
    resize()
  }
  draw(r: Run, time: number, intro = 0) {
    const { camera: cam, rider, sun } = this
    const { s, x, y } = r,
      title = r.mode === 'title',
      portrait = clamp((1.4 - cam.aspect) / 0.77)
    const poster = title ? 1 : intro
    const idle = this.reduce.matches ? 0 : time
    const motion = this.reduce.matches ? 0 : 1
    const bottom = road(s)
    const gradeAhead = (bottom - road(s + 48)) / 48
    this.streetPlane.set(bottom + gradeAhead * s, gradeAhead)
    rider.root.position.set(x, bottom, -s)
    rider.pose(r, idle)
    this.blocks(s)
    const coast = r.fallTime * (1 - r.fallTime / (2 * fallDuration)) * r.speed * 0.6
    this.cars.update(s, r.clock + r.fallTime, x, coast)
    // Move the sun's projection in whole shadow texels. Lamp posts, cables
    // and building edges then stay fixed on the asphalt as the camera moves.
    const target = sun.target.position.set(0, road(s + 30) + 3, -s - 30)
    const { camera: light, mapSize } = sun.shadow
    const texelX = (light.right - light.left) / mapSize.x
    const texelY = (light.top - light.bottom) / mapSize.y
    const u = target.dot(lightRight), v = target.dot(lightUp)
    target.addScaledVector(lightRight, Math.round(u / texelX) * texelX - u)
    target.addScaledVector(lightUp, Math.round(v / texelY) * texelY - v)
    sun.position.copy(target).add(sunlight)

    // Drop to deck height on the approach so the gap under the trailer is visible.
    const tuck = Math.max(r.duck, smooth((s - truck + 1.65) / 3.3))
    const low = smooth((s - truck + 31) / 13) * (1 - smooth((s - truck - 5) / 11)) * tuck
    const turn = r.vx / 7.1
    const air = Math.sin(r.progress * Math.PI)
    const range = mix(4.76 + portrait * 1.32 - low * 1.68 + air * 0.3, 3.18 + portrait * 1.4, poster)
    // Swing to a three-quarter view on a big flip, settling behind the deck before touchdown.
    const arc =
      r.big && r.combo
        ? motion * smooth(r.progress * 3) * smooth((1 - r.progress) * 3) * smooth((r.air - r.trickStart) * 2.7)
        : 0
    const off = mix(-turn * 0.45 - arc * 1.78, -1.32 * (1 - portrait) + Math.sin(idle * 0.36) * 0.027, poster)
    // Follow the lip into the air without a sudden camera step on takeoff.
    const launch = r.big ? 1 - smooth((r.progress - 0.15) / 0.8)
      : r.onRamp ? smooth((s - ramp.start) / (ramp.lip - ramp.start)) : 0
    const rise = mix(3.06 + portrait * 0.38 - low * (2.14 + 0.18 * smooth((truck - s - 7) / 9)), 1.47 + 0.514 * portrait, poster)
    const height = road(s - range) + rise + y * (0.52 + 0.46 * launch)
    cam.position.set(x + off, height, -s + range)
    // Keep the wheels in frame as the board approaches the flat cross streets.
    const grade = mix(slope(s + 4, 15), slope(s - range / 2, 7), 0.66 * (1 - launch) * (1 - low))
    cam.fov = mix(55 + portrait * 10 + motion * (2 * air + 4 * r.push), 48 + portrait * 9, poster)
    const pitch = grade - mix(0.238 + portrait * 0.04 - low * 0.174 + 0.092 * launch, 0.094 + 0.102 * portrait, poster)
    const yaw = mix(-turn * 0.052 - arc * 0.308, -0.064 * (1 - portrait), poster)
    cam.rotation.set(pitch, yaw, motion * (0.076 * turn + poster * 0.018), 'YXZ')
    if (r.fallTime) {
      // Ease into a low tracking shot as the rider separates from the board.
      const hips = rider.shirt.getWorldPosition(new T.Vector3())
      const follow = smooth(r.fallTime / 0.45)
      const close = smooth(r.fallTime / 1.32) * motion
      const from = cam.quaternion.clone()
      const gap = 4.34 + 1.56 * portrait - close * 1.16
      cam.position.lerp(new T.Vector3(
        hips.x - r.fallSide * (0.5 + close * 0.34),
        road(-hips.z - gap) + 2.35 - close * 0.69 + portrait * 0.24,
        hips.z + gap,
      ), follow)
      cam.lookAt(hips.x - (0.24 - 0.23 * portrait) * r.fallSide, hips.y + 0.21, hips.z)
      cam.quaternion.slerp(from, 1 - follow)
      cam.fov = mix(cam.fov, 47 + portrait * 9, close)
    }
    cam.updateProjectionMatrix()
    this.backdrop.position.set(x * 0.6, cam.position.y + (36 * s) / finish, -s - 530)
    this.renderer.render(this.scene, cam)
    if (r.mode === 'ride' && motion) {
      this.shutter.apply(this.renderer, r.speed * (1 - intro) * (r.slow ? 0.43 : 1), grade - pitch, cam.fov, turn)
    }
  }
}
