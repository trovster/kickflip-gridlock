import * as T from 'three'
import { random, smooth } from './run'
import { paint } from './geometry'

// Build the marine layer once from several scales of stretched, soft noise.
// Keeping it in the panorama avoids a procedural sky shader on every frame.
function clouds(g: CanvasRenderingContext2D, rand: () => number) {
  const layer = document.createElement('canvas')
  const ctx = layer.getContext('2d')!
  const width = layer.width = 1024
  const height = layer.height = 256
  const noise = document.createElement('canvas')
  const pixels = noise.getContext('2d')!
  for (let i = 0; i < 6; i++) {
    noise.width = 11 << i
    noise.height = 9 << i
    const data = pixels.createImageData(noise.width, noise.height)
    for (let j = 0; j < data.data.length; j += 4) {
      data.data[j] = 255 * rand()
      data.data[j + 3] = 255
    }
    pixels.putImageData(data, 0, 0)
    ctx.globalAlpha = 1 / (1 + i * i * 0.9)
    ctx.drawImage(noise, 0, 0, width, height)
  }
  const field = ctx.getImageData(0, 0, width, height)
  for (let i = 0; i < field.data.length; i += 4) {
    const density = smooth((field.data[i] - 84) / 93)
    field.data[i] = 255
    field.data[i + 1] = 251
    field.data[i + 2] = 249
    field.data[i + 3] = 184 * density
  }
  ctx.putImageData(field, 0, 0)
  g.drawImage(layer, -2048, -768, 4096, 920)
}

// A suspension span seen obliquely through the sea mist. The far shore
// recedes to the left and the nearer tower clears the roofs to the right.
function bridge(g: CanvasRenderingContext2D) {
  function line(x: number, y: number, a: number, b: number, color: string, width: number) {
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(a, b)
    g.strokeStyle = color
    g.lineWidth = width
    g.stroke()
  }
  const deck = (x: number) => 83 + x * 0.02
  for (const [x1, x2, y1, y2, sag] of [
    [-1020, -546, 62, -28, 21],
    [-546, 119, -28, -66, 118],
    [119, 874, -66, 96, 48],
  ]) {
    const height = (u: number) => y1 + (y2 - y1) * u + 4 * sag * u * (1 - u)
    for (let x = x1; x < x2; x += 11) {
      const y = height((x - x1) / (x2 - x1))
      line(x, y, x, deck(x), '#997d7866', 0.85)
    }
    g.beginPath()
    g.moveTo(x1, y1)
    g.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + 2 * sag, x2, y2)
    g.strokeStyle = '#94766f99'
    g.lineWidth = 2
    g.stroke()
  }
  for (const [x, height, size] of [[-546, -28, 0.68], [119, -66, 1]]) {
    g.save()
    g.translate(x, height)
    g.scale(size, size)
    for (const side of [-1, 1]) {
      const a = side * 9
      g.fillStyle = '#754f49'
      g.fillRect(a - 3, -3, 6, 240)
      g.fillStyle = '#b4806d'
      g.fillRect(a - 3, 0, 1.6, 237)
      g.fillStyle = '#573e40'
      g.fillRect(a + 1, -2, 2.4, 238)
      g.fillRect(a - 3, -4, 6, 3)
      g.fillRect(a - 4, 118, 8, 120)
    }
    for (const y of [0, 24, 61, 103, 149, 200]) {
      g.fillStyle = '#674440'
      g.fillRect(-7, y, 14, 5.5)
      g.fillStyle = '#a46e5c'
      g.fillRect(-7, y, 14, 1.5)
    }
    g.fillStyle = '#696262'
    g.fillRect(-19, 224, 38, 13)
    g.restore()
  }
  for (let x = -1020; x < 875; x += 6) {
    line(x, deck(x), x + 3, deck(x) + 6, '#866e698c', 1.2)
    line(x + 3, deck(x) + 6, x + 6, deck(x + 6), '#866e698c', 1.2)
  }
  for (const y of [0, 6]) line(-1020, deck(-1020) + y, 875, deck(875) + y, '#806463', y ? 2 : 3)
}

export function bay() {
  const rand = random(12)
  const map = paint(4096, 1536, (g) => {
    g.translate(2048, 768)
    const sky = g.createLinearGradient(0, -768, 0, 120)
    sky.addColorStop(0, '#7b9fb9')
    sky.addColorStop(0.59, '#a9c6da')
    sky.addColorStop(0.92, '#e5e6e9')
    sky.addColorStop(1, '#f8f0eb')
    g.fillStyle = sky
    g.fillRect(-2048, -768, 4096, 1536)
    clouds(g, rand)
    const glow = g.createRadialGradient(-254, -266, 0, -254, -266, 625)
    glow.addColorStop(0, '#ffffff')
    glow.addColorStop(0.11, '#fffefde8')
    glow.addColorStop(0.48, '#fff7f19c')
    glow.addColorStop(1, '#fff8ef00')
    g.fillStyle = glow
    g.fillRect(-930, -768, 1352, 1200)

    for (let k = 0; k < 3; k++) {
      g.fillStyle = ['#cfc7c4', '#a5a3a6', '#8f9295'][k]
      g.beginPath()
      g.moveTo(-2048, 200)
      for (let x = -2048; x <= 2048; x += 5) {
        const h = 109 + k * 22 + 13 * Math.sin(x / 57 + k) + 24 * Math.sin(x / 143 - k) + 4 * rand()
        g.lineTo(x, h)
      }
      g.lineTo(2048, 200)
      g.fill()
    }
    const water = g.createLinearGradient(0, 156, 0, 326)
    water.addColorStop(0, '#d2dbdc')
    water.addColorStop(0.45, '#8fa7b3')
    water.addColorStop(1, '#657f8f')
    g.fillStyle = water
    g.fillRect(-2048, 156, 4096, 612)
    for (let i = 0; i < 3900; i++) {
      const x = rand() * 2000 - 1000
      const y = rand() ** 2 * 260
      g.fillStyle = Math.abs(x + 235) < rand() * 180 ? '#fffcecac' : rand() > 0.54 ? '#f9f5e94c' : '#52667a43'
      g.fillRect(x, 156 + y, rand() * (14 + y * 0.11), 0.5 + rand() * y * 0.018)
    }
    bridge(g)
    const mist = g.createLinearGradient(0, -84, 0, 284)
    mist.addColorStop(0, '#eeeeef48')
    mist.addColorStop(0.46, '#fff7f39e')
    mist.addColorStop(0.69, '#fff8f4da')
    mist.addColorStop(1, '#f3efeb00')
    g.fillStyle = mist
    g.fillRect(-2048, -84, 4096, 368)
  })
  return new T.Mesh(new T.PlaneGeometry(1536, 576), new T.MeshBasicMaterial({ map, fog: false, depthWrite: false }))
}
