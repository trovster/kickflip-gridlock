import * as T from 'three'
import { paint, shadow, pi } from './geometry'
import type { World } from './world'

export type View = 'outfit' | 'helmet' | 'deck'

// The dressing room borrows the live skater and WebGL context. A small
// neutral studio keeps colour choices consistent in every city's weather.
export class Studio {
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(25, 1, 0.04, 48)
  private turntable = new T.Group()
  private base = new T.Group()
  private view: View = 'outfit'
  private heightAvailable = 1
  private offset = 0
  private width = 1
  private height = 1
  private left = 0
  private bottom = 0
  private world: World
  private target = 0
  private angle = 0
  private dirty = true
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
      this.dirty = true
    }
    new ResizeObserver(this.measure).observe(frame)
    const key = new T.DirectionalLight(0xfff5e8, 2.28)
    key.position.set(-3, 4, 3)
    const rim = new T.DirectionalLight(0xc8e4ff, 3.26)
    rim.position.set(3, 2, -3)
    this.scene.add(key, rim, new T.HemisphereLight(0xe1eeff, 0xffd3ad, 1.42), this.turntable, this.base)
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
    this.turntable.add(this.world.rider.root)
    this.world.rider.studioClothes(true)
  }
  close() {
    const { rider, scene } = this.world
    for (const part of rider.body.children) part.visible = true
    rider.studioClothes(false)
    scene.add(rider.root)
    rider.root.rotation.set(0, 0, 0)
  }
  focus(view: View) {
    this.view = view
    const { rider } = this.world
    rider.stand()
    for (const part of rider.body.children) part.visible = view !== 'deck' || part === rider.deck
    if (view === 'helmet') rider.root.position.copy(rider.head.position).negate()
    if (view === 'deck') rider.root.position.copy(rider.deck.position).negate()
    this.base.visible = view === 'outfit'
    this.target = this.angle = pi + (view === 'helmet' ? -1.03 : view === 'deck' ? 0.14 : -0.29)
    this.dirty = true
  }
  turn(radians: number, immediate = false) {
    this.target += radians
    if (immediate || this.world.reduce.matches) this.angle = this.target
  }
  draw(dt: number) {
    const { camera, width, height, view, world } = this
    const { renderer } = world
    this.angle = T.MathUtils.lerp(this.angle, this.target, 1 - Math.exp(-dt * 14))
    this.turntable.rotation.y = this.angle
    this.base.rotation.y = this.angle - pi
    if (this.dirty) {
      const tan = Math.tan((25 * pi) / 360)
      camera.fov = (360 / pi) * Math.atan((tan * height) / this.heightAvailable)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      const [focus, vertical, horizontal] =
        view === 'outfit' ? [0.87, 2.17, 1.68] : view === 'helmet' ? [-0.09, 0.68, 0.59] : [0, 1.2, 1.17]
      const fit = Math.max(vertical, (horizontal * this.heightAvailable) / width)
      const distance = fit / (2 * tan)
      const dy = (this.offset * fit) / this.heightAvailable
      camera.position.set(0, focus - dy + distance * (view === 'outfit' ? 0.095 : 0.02), distance)
      camera.lookAt(0, focus - dy, 0)
      this.dirty = false
    }
    renderer.setViewport(this.left, this.bottom, width, height)
    renderer.render(this.scene, camera)
    renderer.setViewport(0, 0, renderer.domElement.clientWidth, renderer.domElement.clientHeight)
  }
}
