import * as T from 'three'
import { climates } from './climate'
import { course, random, smooth } from './run'
import { paint } from './geometry'

// Build the marine layer once from several scales of stretched, soft noise.
// Keeping it in the panorama avoids a procedural sky shader on every frame.
function clouds(g: CanvasRenderingContext2D, rand: () => number) {
  const layer = document.createElement('canvas')
  const ctx = layer.getContext('2d')!
  const width = (layer.width = 1024)
  const height = (layer.height = 256)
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
function bridge(g: CanvasRenderingContext2D, comic: boolean) {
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
    g.strokeStyle = comic ? '#b5412c' : '#94766f99'
    g.lineWidth = comic ? 3 : 2
    g.stroke()
  }
  for (const [x, height, size] of [
    [-546, -28, 0.68],
    [119, -66, 1],
  ]) {
    g.save()
    g.translate(x, height)
    g.scale(size, size)
    for (const side of [-1, 1]) {
      const a = side * 9
      g.fillStyle = comic ? '#d0492b' : '#754f49'
      g.fillRect(a - 3, -3, 6, 240)
      g.fillStyle = comic ? '#ff7840' : '#b4806d'
      g.fillRect(a - 3, 0, 1.6, 237)
      g.fillStyle = comic ? '#983334' : '#573e40'
      g.fillRect(a + 1, -2, 2.4, 238)
      g.fillRect(a - 3, -4, 6, 3)
      g.fillRect(a - 4, 118, 8, 120)
    }
    for (const y of [0, 24, 61, 103, 149, 200]) {
      g.fillStyle = comic ? '#af3928' : '#674440'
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

function coast(g: CanvasRenderingContext2D, rand: () => number) {
  const cape = course.id === 'cape',
    rio = course.id === 'rio'
  // The flat summit and layered sandstone escarpment, or the granite dome
  // of Sugarloaf with the smaller headlands of Guanabara Bay.
  if (cape || rio) {
    for (let x = -2048; x < 2048; x++) {
      const t = x / 580
      const peak = cape
        ? Math.max(0, Math.min(1, 2.4 - 2.2 * Math.abs(t))) * 280 + 50 * Math.sin(t * 14) * smooth((Math.abs(t) - 0.45) * 5)
        : 263 * Math.exp(-(((x - 64) / 134) ** 2)) + 143 * Math.exp(-(((x + 185) / 164) ** 2))
      const y = 127 - peak + 2 * Math.sin(x / 12) + 6 * rand()
      const rock = cape ? '#5f6d7d' : '#607d73'
      g.fillStyle = rock
      g.fillRect(x, y, 1, 164 - y)
      // Split the face into ledges, with a talus slope beneath the cliffs.
      const ridge = Math.sin(x / 47) + 0.36 * Math.cos(x / 13) + 0.23 * Math.cos(x / 4)
      const base = 112 - 0.34 * peak + 26 * ridge + 6 * rand()
      for (let j = 0; j < 14 && peak > 50; j++) {
        const at = y + 9 * j + 4 * Math.sin(j + x / 88) + 2 * ridge
        g.fillStyle = ridge + Math.sin(j * 0.71) > 0 ? '#dbc2ab48' : '#25364851'
        g.fillRect(x, at, 1, 8 + rand() * 5)
      }
      for (let j = 0; j < 3; j++) {
        const low = base + 29 * j + 22 * Math.sin(x / (j * 10 + 24) + j)
        g.fillStyle = cape ? ['#445668', '#516775', '#394f57'][j] : ['#476255', '#517044', '#345740'][j]
        if (low < 157) g.fillRect(x, low, 1, 157 - low)
      }
      if (peak > 70 && rand() < 0.57) {
        g.fillStyle = '#f3eee3'
        g.fillRect(x, 112 + base * 0.11 + rand() * 37, rand() * 6 + 1, rand() * 4 + 1)
      }
    }
  }
  const night = course.id === 'tokyo' || course.id === 'shanghai'
  for (let j = 0; j < 2; j++)
    for (let x = -2048; x < 2048; ) {
      const w = 5 + rand() * (night ? 53 : 21),
        h = rand() * (cape || rio ? 42 : night ? 164 : 76)
      g.fillStyle = night ? (j ? '#343554' : '#463c62') : j ? '#88979f' : '#acb3b6'
      g.fillRect(x, 156 - h, w, h)
      g.fillStyle = night ? '#f7ca9b99' : '#ece6d88a'
      for (let a = 2; a < w; a += 4) for (let k = 2; k < h; k += 5) if (rand() < 0.28) g.fillRect(x + a, 156 - k, 2, 2)
      x += w
    }
}

export function bay(comic = false) {
  const rand = random(12)
  const c = climates[course.id],
    sf = course.id === 'sf'
  const map = paint(4096, 1536, (g) => {
    g.translate(2048, 768)
    const sky = g.createLinearGradient(0, -768, 0, 120)
    const colors = sf && comic ? ['#1274b9', '#57b8db', '#ffe2ac', '#ffbb7d'] : c.sky
    sky.addColorStop(0, colors[0])
    sky.addColorStop(0.59, colors[1])
    sky.addColorStop(0.92, colors[2])
    sky.addColorStop(1, colors[3])
    g.fillStyle = sky
    g.fillRect(-2048, -768, 4096, 1536)
    g.globalAlpha = course.id === 'tokyo' || course.id === 'shanghai' ? 0.13 : sf ? 1 : 0.57
    if (!comic) clouds(g, rand)
    g.globalAlpha = Math.min(c.glow, 1)
    g.save()
    if (c.direction[0] > 0) g.scale(-1, 1)
    const glow = g.createRadialGradient(-254, -266, 0, -254, -266, 625)
    glow.addColorStop(0, '#ffffff')
    glow.addColorStop(0.11, '#fffefde8')
    glow.addColorStop(0.48, '#fff7f19c')
    glow.addColorStop(1, '#fff8ef00')
    g.fillStyle = glow
    if (comic && sf) {
      g.fillStyle = '#fff5cd'
      g.beginPath()
      g.arc(-63, -14, 36, 0, Math.PI * 2)
      g.fill()
      g.strokeStyle = '#283152b0'
      g.lineWidth = 3
      for (const [x, y] of [[-86, -167], [-49, -114], [3, -139], [48, -176]]) {
        g.beginPath()
        g.moveTo(x - 8, y)
        g.lineTo(x, y + 5)
        g.lineTo(x + 8, y)
        g.stroke()
      }
    } else g.fillRect(-930, -768, 1352, 1200)

    g.restore()
    g.globalAlpha = 1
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
    if (sf) bridge(g, comic)
    else {
      g.save()
      if (course.id === 'rio' || course.id === 'cape') g.scale(1, course.id === 'rio' ? 0.49 : 0.6)
      if (course.id === 'rio' || course.id === 'cape') {
        g.fillStyle = course.id === 'cape' ? '#79adbe' : '#75a8ab'
        g.fillRect(-2048, 155, 4096, 1600)
        for (let i = 0; i < 2200; i++) {
          g.fillStyle = rand() > 0.5 ? '#57849777' : '#fffdd5ac'
          g.fillRect(rand() * 2600 - 1300, 158 + rand() * 182, rand() * 21, 1.4)
        }
      }
      coast(g, rand)
      g.restore()
    }
    g.globalAlpha = sf ? 1 : course.id === 'london' ? 0.62 : course.id === 'tokyo' ? 0.07 : 0.27
    if (comic) g.globalAlpha *= 0.28
    const mist = g.createLinearGradient(0, -84, 0, 284)
    mist.addColorStop(0, '#eeeeef00')
    mist.addColorStop(0.46, '#fff7f39e')
    mist.addColorStop(0.69, '#fff8f4da')
    mist.addColorStop(1, '#f3efeb00')
    g.fillStyle = mist
    g.fillRect(-2048, -84, 4096, 368)
    if (course.id === 'tokyo' || course.id === 'shanghai') {
      g.fillStyle = '#272a46'
      g.fillRect(-2048, 156, 4096, 612)
    }
  })
  // Extend the sky above the summit for the upward-looking launch camera.
  const geo = new T.PlaneGeometry(1536, 576)
  if (course.id === 'rio') {
    for (const i of [0, 1]) {
      geo.attributes.position.setY(i, 576)
      geo.attributes.uv.setY(i, 1.5)
    }
  }
  return new T.Mesh(geo, new T.MeshBasicMaterial({ map, fog: false, depthWrite: false }))
}
