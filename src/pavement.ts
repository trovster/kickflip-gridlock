import * as T from 'three'
import { Batch, paint, pi, type Point } from './geometry'
import { course, escapeLines, finish, junctions, lift, lineRadius, ramp, random, road } from './run'

// Several scales of aggregate, from broad, ground-in tyre wear down to
// individual grains. Draw each octave small and let the canvas interpolate.
function aggregate(g: CanvasRenderingContext2D, rand: () => number, strength: number) {
  const layer = document.createElement('canvas')
  const { width, height } = g.canvas
  for (const scale of [64, 16, 4, 1]) {
    layer.width = width / scale
    layer.height = height / scale
    const ctx = layer.getContext('2d')!
    const pixels = ctx.createImageData(layer.width, layer.height)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const v = 255 * rand()
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v
      pixels.data[i + 3] = 255
    }
    ctx.putImageData(pixels, 0, 0)
    g.globalAlpha = strength * (scale === 1 ? 1.6 : scale === 16 ? 0.36 : 0.68)
    g.drawImage(layer, 0, 0, width, height)
  }
  g.globalAlpha = 1
}

// All of these surfaces share a world-space projection. This keeps the grain
// continuous over the changing grade, including across each flat intersection.
function surface(b: Batch, map: T.Texture, width: number, depth: number, sheen = 0x212121, shine = 9) {
  map.wrapS = map.wrapT = T.RepeatWrapping
  const mesh: T.Mesh = b.mesh(false)
  const uv = new Float32Array((b.p.length / 3) * 2)
  for (let i = 0; i < b.p.length; i += 3) {
    uv[(i / 3) * 2] = 0.5 + b.p[i] / width
    uv[(i / 3) * 2 + 1] = -b.p[i + 2] / depth
  }
  mesh.geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
  mesh.material = new T.MeshPhongMaterial({
    map,
    side: T.DoubleSide,
    vertexColors: true,
    specularMap: map,
    specular: sheen,
    shininess: shine,
  })
  return mesh
}

function asphaltMap(comic: boolean) {
  return paint(1024, 2048, (g) => {
    const r = random(781)
    g.fillStyle = {
      sf: '#6c6966',
      tokyo: '#42475e',
      shanghai: '#544e60',
      london: '#56565a',
      rio: '#836f60',
      cape: '#716a5f',
      paris: '#70655e',
      sydney: '#686669',
    }[course.id]
    g.fillRect(0, 0, 1024, 2048)
    if (comic) {
      aggregate(g, r, 0.044)
      return
    }
    // Resurfaced sections and sunken joins.
    for (let i = 0; i < 18; i++) {
      const x = r() * 1000,
        y = r() * 2048,
        w = 42 + r() * 110,
        d = 80 + r() * 332
      g.fillStyle = i % 2 ? '#27241e24' : '#e7c99d17'
      g.fillRect(x, y, w, d)
      g.strokeStyle = '#18151339'
      g.lineWidth = 1.3
      g.strokeRect(x, y, w, d)
      g.strokeStyle = '#20181021'
      g.lineWidth = 4.4
      g.strokeRect(x, y, w, d)
    }
    for (const side of [-1, 1]) {
      for (const lane of [1.78, 4.96, 7.7]) {
        for (const wheel of [-0.79, 0.79]) {
          const x = 512 + ((lane + wheel) * side * 1024) / 18
          const wear = g.createLinearGradient(x - 35, 0, x + 35, 0)
          wear.addColorStop(0, '#221e1d00')
          wear.addColorStop(0.5, '#211a191c')
          wear.addColorStop(1, '#221e1d00')
          g.fillStyle = wear
          g.fillRect(x - 35, 0, 70, 2048)
          g.fillStyle = '#2219160b'
          for (let k = 0; k < 32; k++) g.fillRect(x + r() * 34 - 17, r() * 2048, r() * 4, 38 + r() * 236)
        }
      }
    }
    for (let i = 0; i < 130; i++) {
      const x = r() * 1024,
        y = r() * 2048,
        radius = 2 + 22 * r()
      const stain = g.createRadialGradient(x, y, 0, x, y, radius)
      stain.addColorStop(0, '#19130e37')
      stain.addColorStop(1, '#211b1500')
      g.fillStyle = stain
      g.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
    }
    // Tar snakes are sealed repairs. Give them a soft shoulder and a
    // narrower, irregular core instead of equally weighted line work.
    g.lineCap = g.lineJoin = 'round'
    for (let i = 0; i < 64; i++) {
      let x = r() * 1024,
        y = r() * 2048,
        a = i % 3 ? pi * 0.5 : r() * pi
      const sealed = i % 4 === 0,
        length = 6 + Math.floor(23 * r())
      g.beginPath()
      g.moveTo(x, y)
      for (let k = 0; k < length; k++) {
        a += (r() - 0.5) * 1.14
        x += 9 * Math.cos(a) + 3 * (r() - 0.5)
        y += 9 * Math.sin(a) + 3 * (r() - 0.5)
        g.lineTo(x, y)
        if (r() < 0.15) {
          g.lineTo(x + 8, y - 3)
          g.lineTo(x + 12 + 5 * r(), y - 15)
          g.moveTo(x, y)
        }
      }
      g.strokeStyle = '#30251f26'
      g.lineWidth = sealed ? 8 : 3
      g.stroke()
      g.strokeStyle = sealed ? '#211c1b72' : '#1d181699'
      g.lineWidth = sealed ? 3.1 + 2 * r() : 1.1
      g.stroke()
    }
    // The covers sit in the same projection as the asphalt, so they follow
    // both the grade and the specular reflection down the road.
    for (const [x, y] of [
      [678, 440],
      [214, 1620],
    ]) {
      g.save()
      g.translate(x, y)
      for (const [i, color] of ['#29282380', '#949089', '#393639', '#767473'].entries()) {
        g.fillStyle = color
        g.beginPath()
        g.arc(0, 0, 25 - 1.45 * i, 0, 2 * pi)
        g.fill()
      }
      g.clip()
      for (let i = -19; i < 20; i += 4) {
        g.fillStyle = '#363433'
        g.fillRect(i, -21, 2, 42)
        g.fillStyle = '#b5afa5'
        g.fillRect(i - 0.8, -21, 0.8, 42)
      }
      g.restore()
    }
    aggregate(g, r, 0.036)
  })
}

function asphalt(comic: boolean) {
  const b = new Batch()
  const end = finish + (course.id === 'shanghai' ? 34 : 70)
  for (let s = -30; s < end; s++) {
    b.quad(0xffffff, [-9, road(s), -s], [9, road(s), -s], [9, road(s + 1), -s - 1], [-9, road(s + 1), -s - 1])
  }
  for (const j of junctions) {
    const y = road(j)
    for (const side of [-1, 1]) {
      const x = side * 9,
        end = side * 55
      b.quad(0xebe8e5, [x, y, -j + 10], [end, y, -j + 10], [end, y, -j - 10], [x, y, -j - 10])
      for (const sign of [-1, 1]) {
        for (let k = 7; k < 10; k++) {
          const a = j + k * sign,
            d = a + sign
          b.quad(0x6a6058, [x, y, -d], [x, road(d), -d], [x, road(a), -a], [x, y, -a])
        }
      }
    }
  }
  const ground = surface(b, asphaltMap(comic), 18, 36, 0xb4ada4, 46)
  if (course.id === 'tokyo') {
    // Long broken pools of reflected signage. Project the camera ray onto
    // the street walls, distorting the reflection with the asphalt grain.
    const wet = ground.material as T.MeshPhongMaterial
    wet.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
        #include <emissivemap_fragment>
        vec3 v = (vec4(-vViewPosition,0.)*viewMatrix).xyz;
        vec3 street = cameraPosition+v;
        float ripple = diffuseColor.g*20.-1.;
        // Looking straight down the street, the reflected walls recede into
        // a soft wash. Fade by viewing angle so it follows lane changes too.
        float slope = v.x / max(1., abs(v.z));
        float detail = smoothstep(.025, .29, abs(slope));
        float invSlope = inversesqrt(slope*slope + .065*.065);
        float wall = 11. - cameraPosition.x * slope * invSlope;
        float z = cameraPosition.z - wall * invSlope + ripple * 1.9;
        float panel = z / 12. + .5;
        float band = abs(fract(panel) - .5);
        vec3 neon = mix(vec3(.027,.245,.46),vec3(.55,.022,.084),step(.5,fract(floor(panel)*.619)));
        // Change sign colour in the dark gap between reflections.
        float signLight = 1. - smoothstep(.04, .44, band);
        float wet = smoothstep(.003,.072,diffuseColor.r);
        float lane = smoothstep(.45, 7.5, abs(street.x));
        vec3 reflection = mix(vec3(.07,.045,.105), neon * signLight, detail);
        vec3 pool = reflection * lane * (.78 + .47 * signLight * detail);
        pool += vec3(.046,.061,.121) * (.55 + .45 * detail * cos(z*.04));
        // Keep reflections in the emissive term so the ink shader retains them.
        totalEmissiveRadiance += pool * wet * ${comic ? '.72' : '1.'};
      `,
      )
    }
  }
  return ground
}

function markings(comic: boolean) {
  const b = new Batch(),
    rails = new Batch(),
    wetLines = course.id === 'tokyo' ? new Batch() : null
  function strip(batch: Batch, c: number, x: number, w: number, s: number, t: number, h = 0.012) {
    const a = road(s) + h,
      d = road(t) + h
    batch.quad(c, [x - w / 2, a, -s], [x + w / 2, a, -s], [x + w / 2, d, -t], [x - w / 2, d, -t])
  }
  const white = 0xfffbf4,
    gold = comic ? 0xffb514 : 0xffdb79
  const id = course.id,
    middle = id === 'sf' || id === 'rio' || id === 'tokyo' || id === 'shanghai' ? gold : white
  for (let s = -30; s < finish + 20; s++) {
    if (junctions.some((j) => Math.abs(s + 0.5 - j) < 11)) continue
    if (wetLines) strip(wetLines, middle, 0, 0.604, s, s + 1)
    for (const side of [-1, 1]) {
      if (!wetLines && ((id !== 'london' && id !== 'paris') || s % 6 < 3))
        strip(b, middle, side * 0.151, 0.105, s, s + 1)
      if (id === 'london') for (const dx of [8.65, 8.84]) strip(b, gold, side * dx, 0.104, s, s + 1)
      if (id === 'cape') strip(b, gold, side * 6.21, 0.121, s, s + 1)
      strip(b, white, side * 6.418, 0.105, s, s + 1)
      if (s % 7 < 3) strip(b, white, side * 3.458, 0.142, s, s + 1)
      // Polished running surfaces, wheel flanges and centre cable slot.
      if (id === 'sf')
        for (const offset of [-0.67, 0, 0.67]) {
          const x = side * 1.778 + offset
          strip(b, 0x302d2a, x, offset ? 0.115 : 0.056, s, s + 1)
          if (offset) strip(rails, 0xb2b1aa, x + Math.sign(offset) * 0.026, 0.071, s, s + 1, 0.019)
        }
    }
  }
  for (const j of junctions) {
    for (const side of [-1, 1]) {
      const s = j + side * 8.14
      for (let i = -8; i <= 8; i++) strip(b, white, i, 0.57, s - 1.127, s + 1.127, 0.023)
      strip(b, white, (course.left ? side : -side) * 4.5, 8.95, s + side * 1.66, s + side * 1.973, 0.026)
      for (let k = -7; k <= 7; k++) strip(b, white, side * 10.6, 2.375, j + k - 0.26, j + k + 0.26, 0.027)
      for (const x of [-0.15, 0.15]) strip(b, middle, side * 32, 39, j + x - 0.065, j + x + 0.065, 0.027)
    }
  }
  for (const { at: j, x } of escapeLines) {
    const mark = (s: number, offset: number): Point => [x + offset, road(s) + 0.046, -s]
    for (const s of [j - 19, j - 15.6]) {
      for (const side of [-1, 1]) {
        b.quad(0xffc431, mark(s, side * lineRadius), mark(s + 1.05, 0), mark(s + 1.81, 0), mark(s + 0.76, side * lineRadius))
      }
    }
  }
  const paintwork: T.Mesh[] = []
  if (wetLines) {
    // One translucent strip covers the two painted lines. Each peak sits
    // 151 mm from the crown, tapering into the wet asphalt on both sides.
    const fade = paint(128, 1, (g) => {
      const gradient = g.createLinearGradient(0, 0, 128, 0)
      for (const peak of [0.25, 0.75]) {
        gradient.addColorStop(peak - 0.24, '#ffffff00')
        gradient.addColorStop(peak - 0.12, '#ffffff3d')
        gradient.addColorStop(peak, '#ffffffad')
        gradient.addColorStop(peak + 0.12, '#ffffff3d')
        gradient.addColorStop(peak + 0.24, '#ffffff00')
      }
      g.fillStyle = gradient
      g.fillRect(0, 0, 128, 1)
    })
    const lines = surface(wetLines, fade, 0.604, 1, 0x403d37)
    Object.assign(lines.material, { transparent: true, depthWrite: false, side: T.FrontSide })
    lines.renderOrder = -1 // Under tyre shadows and rain.
    paintwork.push(lines)
  }
  if (comic) {
    paintwork.push(b.mesh(false))
    if (id === 'sf') paintwork.push(rails.mesh(false))
    return paintwork
  }
  const worn = paint(512, 512, (g) => {
    const r = random(480)
    g.fillStyle = '#f5f3f0'
    g.fillRect(0, 0, 512, 512)
    for (let j = 0; j < 1800; j++) {
      g.fillStyle = j % 3 ? '#352e2c85' : '#5b515030'
      const x = r() * 512,
        y = r() * 512
      for (let i = 0; i < 4; i++) g.fillRect(x + 8 * r(), y + 12 * r(), 1.8 * r(), 5 * r())
    }
    aggregate(g, r, 0.076)
  })
  paintwork.push(surface(b, worn, 5, 5, 0x403d37))
  if (id === 'sf') paintwork.push(surface(rails, worn, 4, 4, 0xd8cbc4, 28))
  return paintwork
}

function kicker() {
  const deck = new Batch(),
    trim = new Batch()
  function point(s: number, x: number, h = 0): Point {
    return [ramp.x + x, road(s) + lift(s) + 0.016 + h, -s]
  }
  const r = ramp.width / 2
  for (let s = ramp.start; s < ramp.lip; s++) {
    deck.quad(0xffffff, point(s, -r), point(s, r), point(s + 1, r), point(s + 1, -r))
    for (const side of [-1, 1]) {
      trim.quad(0x514c46, point(s, r * side), point(s + 1, r * side), point(s + 1, r * side, -2), point(s, r * side, -2))
      const edge = side * (r - 0.18)
      trim.quad(0x6e4c0f, point(s, edge), point(s, edge, 0.084), point(s + 1, edge, 0.084), point(s + 1, edge))
      trim.quad(
        0xf5bb28,
        point(s, edge, 0.084),
        point(s, r * side, 0.084),
        point(s + 1, r * side, 0.084),
        point(s + 1, edge, 0.084),
      )
      for (const x of [edge - side * 0.07, side * 0.08]) {
        const [px, py, pz] = point(s + 0.16, x)
        trim.rod(0x4a4541, [px, py - 0.01, pz], [px, py + 0.014, pz], 0.026, 0.026, 6)
      }
    }
    if (s % 3 === 1) {
      trim.quad(0x59544e, point(s, -r, 0.009), point(s, r, 0.009), point(s + 0.014, r, 0.009), point(s + 0.014, -r, 0.009))
    }
  }
  // Pressed steel tread, lit edges and recessed valleys.
  const tread = paint(512, 512, (g) => {
    const r = random(184)
    g.fillStyle = '#817c76'
    g.fillRect(0, 0, 512, 512)
    for (let y = 0; y < 512; y += 32) {
      for (let x = 0; x < 512; x += 32) {
        g.save()
        g.translate(x + 16, y + 16)
        g.rotate((x + y) % 64 ? pi / 4 : -pi / 4)
        const gradient = g.createLinearGradient(-7, 0, 7, 0)
        gradient.addColorStop(0, '#675f55')
        gradient.addColorStop(0.18, '#efeee6')
        gradient.addColorStop(0.48, '#bab6ae')
        gradient.addColorStop(0.86, '#514e4a')
        gradient.addColorStop(1, '#413e39')
        g.fillStyle = gradient
        g.beginPath()
        g.ellipse(0, 0, 7, 17, 0, 0, 2 * pi)
        g.fill()
        g.restore()
      }
    }
    aggregate(g, r, 0.105)
  })
  return [surface(deck, tread, 1.03, 1.03, 0x83807b, 28), trim.mesh()]
}

export function pavement(scene: T.Scene, comic: boolean) {
  scene.add(asphalt(comic), ...markings(comic), ...kicker())
}

const stone = paint(512, 512, (g) => {
  const r = random(69)
  g.fillStyle = '#ddd4c9'
  g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 900; i++) {
    g.fillStyle = '#46372a55'
    g.fillRect(512 * r(), 512 * r(), 3 * r(), r() + 1)
  }
  aggregate(g, r, 0.075)
})

const mosaic = paint(512, 512, (g) => {
  g.fillStyle = '#f0ebd9'
  g.fillRect(0, 0, 512, 512)
  g.lineWidth = 35
  g.strokeStyle = '#383536'
  for (let k = -1; k < 5; k++) {
    g.beginPath()
    for (let i = 0; i <= 512; i++) g.lineTo(128 * k + 39 * Math.sin((i * Math.PI) / 128), i)
    g.stroke()
  }
  aggregate(g, random(921), 0.16)
})

export function sidewalk(b: Batch, start: number, end: number) {
  const top = new Batch()
  for (const side of [-1, 1]) {
    for (let s = start; s < end; s++) {
      const y = road(s),
        dy = road(s + 1)
      const kerb = (at: number) => side * (9 + 0.58 * Math.max(0, 1 - Math.min(at - start, end - at)))
      const x = kerb(s),
        nx = kerb(s + 1)
      const slab = (from: number, to: number, c: number) => {
        top.quad(
          c,
          [x + side * from, y + 0.173, -s],
          [nx + side * from, dy + 0.173, -s - 1],
          [nx + side * to, dy + 0.173, -s - 1],
          [x + side * to, y + 0.173, -s],
        )
      }
      slab(0, 0.28, 0xe8ded0)
      slab(0.28, 0.302, 0x6c635a)
      slab(0.302, 3.6, Math.floor((s - start) / 2) % 3 ? 0xf6f2ef : 0xeeeae8)
      if (s % 2 === 0) {
        b.quad(
          0x70675e,
          [x, y + 0.177, -s],
          [x, y + 0.177, -s - 0.024],
          [side * 12.7, y + 0.177, -s - 0.024],
          [side * 12.7, y + 0.177, -s],
        )
      }
      b.quad(0x9d9386, [x, y - 0.07, -s], [x, y + 0.173, -s], [nx, dy + 0.173, -s - 1], [nx, dy - 0.07, -s - 1])
    }
    for (const s of [start, end]) {
      const y = road(s),
        dir = s === start ? -1 : 1
      b.box(0xada599, 32.29 * side, y - 0.03, -s, 45.42, 0.4, 0.08)
      top.quad(
        0xe8ded0,
        [12.8 * side, y + 0.173, -s],
        [55 * side, y + 0.173, -s],
        [55 * side, y + 0.173, -s + 3 * dir],
        [12.8 * side, y + 0.173, -s + 3 * dir],
      )
    }
  }
  return surface(top, course.id === 'rio' ? mosaic : stone, 5, 5)
}
