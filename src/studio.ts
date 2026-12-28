import * as T from 'three'
import { paint, shadow, pi } from './geometry'
import type { World } from './world'
import { smooth, mix } from './run'

export type View = 'outfit' | 'helmet' | 'deck'

// Camera targets in the standing skater's space after turning to face the lens.
// Keep the wrist and the front of the jeans in shot above the deck.
const views = {
  outfit: { at: new T.Vector3(0, 0.87, 0), height: 2.17, width: 1.68, tilt: 0.095, yaw: 0.29 },
  helmet: { at: new T.Vector3(-0.021, 1.555, 0.08), height: 0.68, width: 0.59, tilt: 0.02, yaw: 1.06 },
  deck: { at: new T.Vector3(0.364, 0.553, 0.17), height: 1.27, width: 0.92, tilt: 0.04, yaw: -0.21 },
}

// The dressing room borrows the live skater and WebGL context. A small
// neutral studio keeps colour choices consistent in every city's weather.
export class Studio {
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(25, 1, 0.04, 48)
  private base = new T.Group()
  private view = views.outfit
  private shot = { ...views.outfit, at: views.outfit.at.clone() }
  private from = { ...views.outfit, at: views.outfit.at.clone() }
  private progress = 1
  private heightAvailable = 1
  private offset = 0
  private width = 1
  private height = 1
  private left = 0
  private bottom = 0
  private world: World
  private target = views.outfit.yaw
  private manual = false
  private measure: () => void

  constructor(world: World, frame: HTMLElement) {
    this.world = world
    this.measure = () => {
      const bounds = frame.getBoundingClientRect()
      if (!bounds.width || !bounds.height) return
      this.width = bounds.width
      const preview = frame.parentElement!.getBoundingClientRect()
      this.heightAvailable = bounds.height
      this.offset = preview.top + preview.height / 2 - (bounds.top + bounds.height / 2)
      this.height = preview.height
      this.left = bounds.left
      this.bottom = world.renderer.domElement.clientHeight - preview.bottom
      this.camera.aspect = this.width / this.height
      this.camera.fov = (360 / pi) * Math.atan((Math.tan((25 * pi) / 360) * this.height) / this.heightAvailable)
      this.camera.updateProjectionMatrix()
    }
    new ResizeObserver(this.measure).observe(frame)
    const key = new T.DirectionalLight(0xfff5e8, 2.28)
    key.position.set(-3, 4, 3)
    const rim = new T.DirectionalLight(0xc8e4ff, 3.26)
    rim.position.set(3, 2, -3)
    this.scene.add(key, rim, new T.HemisphereLight(0xe1eeff, 0xffd3ad, 1.42), this.base)
    this.scene.background = new T.Color(0x222830)
    const backdrop = paint(1024, 1024, (g) => {
      const light = g.createRadialGradient(520, 460, 30, 520, 460, 704)
      light.addColorStop(0, '#8194a3')
      light.addColorStop(0.53, '#465360')
      light.addColorStop(1, '#1c212a')
      g.fillStyle = light
      g.fillRect(0, 0, 1024, 1024)
      for (let j = 0; j < 46000; j++) {
        g.fillStyle = j % 2 ? '#ffffff07' : '#07070709'
        g.fillRect(Math.random() * 1024, Math.random() * 1024, 1.6, 1.6)
      }
    })
    const wall = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.MeshBasicMaterial({ map: backdrop, depthTest: false, depthWrite: false }),
    )
    wall.renderOrder = -10
    wall.position.z = -12
    this.camera.add(wall)
    this.scene.add(this.camera)
    const plinth = new T.Mesh(
      new T.CylinderGeometry(0.88, 0.89, 0.076, 96),
      new T.MeshPhongMaterial({ color: 0x343c43, shininess: 16 }),
    )
    plinth.position.y = -0.04
    this.base.add(plinth)
    for (const radius of [0.76, 0.79]) {
      const line = new T.Mesh(new T.RingGeometry(radius, radius + 0.005, 96), new T.MeshBasicMaterial({ color: 0xdb9c50 }))
      line.rotation.x = -pi / 2
      this.base.add(line)
    }
    for (const x of [-0.19, 0.19, 0.45]) {
      const contact = shadow(0.48, 0.72)
      contact.position.set(x, 0.003, 0)
      this.base.add(contact)
    }
    // Keep the backdrop parallel to the camera, including in wide phone layouts.
    wall.onBeforeRender = () => {
      const side = 12 * Math.tan((this.camera.fov * pi) / 360)
      wall.scale.set(Math.max(1, this.camera.aspect) * side, side, 1)
      wall.updateMatrixWorld()
    }
  }

  open() {
    this.measure()
    const rider = this.world.rider
    this.scene.add(rider.root)
    rider.stand()
    rider.root.rotation.y = pi
    rider.studioClothes(true)
    this.shot = { ...views.outfit, at: views.outfit.at.clone() }
  }
  close() {
    const { rider, scene } = this.world
    rider.studioClothes(false)
    scene.add(rider.root)
    rider.root.rotation.set(0, 0, 0)
  }
  focus(view: View) {
    this.view = views[view]
    // Start from the live camera even when switching tabs partway through a zoom.
    this.from = { ...this.shot, at: this.shot.at.clone() }
    const delta = this.view.yaw - this.from.yaw
    this.target = this.from.yaw + Math.atan2(Math.sin(delta), Math.cos(delta))
    this.progress = 0
    this.manual = false
  }
  turn(radians: number, immediate = false) {
    // Manual rotation takes over the orbit without stopping the camera's dolly.
    this.target = (this.manual ? this.target : this.shot.yaw) - radians
    this.manual = true
    if (immediate || this.world.reduce.matches) this.shot.yaw = this.target
  }
  draw(dt: number) {
    const { camera, width, height, view, world, from, shot } = this
    const { renderer } = world
    if (this.progress < 1) {
      this.progress = world.reduce.matches ? 1 : Math.min(1, this.progress + dt / 0.56)
      const t = smooth(this.progress)
      shot.at.lerpVectors(from.at, view.at, t)
      shot.height = mix(from.height, view.height, t)
      shot.width = mix(from.width, view.width, t)
      shot.tilt = mix(from.tilt, view.tilt, t)
      if (!this.manual) shot.yaw = mix(from.yaw, this.target, t)
    }
    if (this.manual) {
      shot.yaw = mix(shot.yaw, this.target, 1 - Math.exp(-dt * 14))
    }
    const fit = Math.max(shot.height, (shot.width * this.heightAvailable) / width)
    const distance = fit / (2 * Math.tan((25 * pi) / 360))
    const y = shot.at.y - (this.offset * fit) / this.heightAvailable
    camera.position.set(
      shot.at.x + Math.sin(shot.yaw) * distance,
      y + distance * shot.tilt,
      shot.at.z + Math.cos(shot.yaw) * distance,
    )
    camera.lookAt(shot.at.x, y, shot.at.z)
    renderer.setViewport(this.left, this.bottom, width, height)
    renderer.render(this.scene, camera)
    renderer.setViewport(0, 0, renderer.domElement.clientWidth, renderer.domElement.clientHeight)
  }
}
