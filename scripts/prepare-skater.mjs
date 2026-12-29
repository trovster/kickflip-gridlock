// One-time asset preparation. The supplied Sketchfab downloads and ImageMagick
// are only needed to regenerate the checked-in game model.
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { Matrix4, Vector3, BufferGeometry, Float32BufferAttribute } from 'three'

function load(path) {
  const file = readFileSync(path)
  const end = 20 + file.readUInt32LE(12)
  return { ...JSON.parse(file.toString('utf8', 20, end)), binary: file.subarray(end + 8) }
}
const source = load('concepts/skater/skater.glb')
const helmetSource = load('concepts/sim_bytes_sb_lime_splash_helmet.glb')
const sizes = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }
const formats = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }

function read(id, { binary, accessors, bufferViews } = source) {
  const a = accessors[id]
  const v = bufferViews[a.bufferView]
  const width = sizes[a.type]
  const raw = new formats[a.componentType](
    binary.buffer,
    binary.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0),
    a.count * width,
  )
  return Array.from({ length: a.count }, (_, i) => Array.from(raw.subarray(i * width, (i + 1) * width)))
}

const asset = {
  version: '2.0',
  extras: {
    ...source.asset.extras,
    credit: 'SpatialNeglect',
    changes: 'Game rig, separate garments, plain shirt, shorts and compressed textures',
    helmet: { ...helmetSource.asset.extras, changes: 'Fitted straps and alternative shell finishes' },
  },
}
const scene = { nodes: [0] }
const nodes = [],
  meshes = [],
  materials = [],
  textures = [],
  images = [],
  accessors = [],
  bufferViews = [],
  chunks = []
let byteLength = 0
function append(bytes) {
  const padding = Buffer.alloc((4 - (bytes.length % 4)) % 4)
  chunks.push(bytes, padding)
  byteLength += bytes.length + padding.length
}
function view(bytes) {
  const id = bufferViews.push({ buffer: 0, byteOffset: byteLength, byteLength: bytes.length }) - 1
  append(bytes)
  return id
}
function accessor(rows, type, componentType = 5126, bounds = false) {
  const bufferView = view(Buffer.from(new formats[componentType](rows.flat()).buffer))
  const a = { bufferView, componentType, count: rows.length, type }
  if (bounds) {
    a.min = [0, 1, 2].map((k) => Math.min(...rows.map((v) => v[k])))
    a.max = [0, 1, 2].map((k) => Math.max(...rows.map((v) => v[k])))
  }
  return accessors.push(a) - 1
}

// Rotate the Z-up source into the game's Y-up space and give each IK
// joint the same local axes. Preserve the bind centres and skin weights.
const convert = ([x, y, z]) => [-x, z, y]
const skin = source.skins[0]
if (skin.joints.length !== 54 || source.meshes[3].primitives[0].material !== 7)
  throw Error('Expected the original Skater GLB. Check the skin and garment indices before converting another export.')
const bind = read(skin.inverseBindMatrices).map((m) =>
  convert(new Vector3().setFromMatrixPosition(new Matrix4().fromArray(m).invert()).toArray()),
)
const joints = skin.joints.map((id, i) => {
  const name = source.nodes[id].name.replace(/_human$/, '')
  nodes.push({ name, translation: bind[i] })
  return i
})
nodes[0].children = joints.slice(1)
const inverse = bind.map(([x, y, z]) => new Matrix4().makeTranslation(-x, -y, -z).toArray())
const skins = [{ joints, skeleton: 0, inverseBindMatrices: accessor(inverse, 'MAT4') }]

function texture(id, size, model = source, ...ops) {
  const alpha = model === source && id === 7
  const v = model.bufferViews[model.images[id].bufferView]
  const input = model.binary.subarray(v.byteOffset, v.byteOffset + v.byteLength)
  const bytes = execFileSync(
    'magick',
    ['-', '-resize', size + 'x' + size + '>', ...ops, '-strip', '-quality', '90', alpha ? 'png:-' : 'jpg:-'],
    { input, maxBuffer: 8e6 },
  )
  const index = images.push({ bufferView: view(bytes), mimeType: alpha ? 'image/png' : 'image/jpeg' }) - 1
  textures.push({ source: index })
  return { index }
}
function material(name, baseColorTexture, options = {}) {
  return (
    materials.push({
      name,
      doubleSided: true,
      pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.84, baseColorTexture },
      ...options,
    }) - 1
  )
}
const body = material('Skin', texture(6, 1024))
const eyes = material('Eyes', texture(7, 256), { alphaMode: 'BLEND' })
// Keep only the denim portion of the colour atlas. Plain cotton gets
// its colour from the picker and its folds from the fabric normal map.
const denim = texture(10, 1024, source, '-crop', '1024x586+0+0', '+repage', '-gamma', '5', '-extent', '1024x1024')
const fabric = { normalTexture: { ...texture(11, 1024), scale: 0.8 } }
const shirt = material('Cotton', undefined, fabric)
const jeans = material('Denim', denim, fabric)
const shoes = material('Canvas', texture(12, 512))

function geometry(id, model = source) {
  const { attributes, indices } = model.meshes[id].primitives[0]
  const attr = {}
  for (const [name, a] of Object.entries(attributes)) {
    if (name === 'TEXCOORD_1' || name === 'TANGENT') continue
    attr[name] = read(a, model)
  }
  if (model === source) {
    attr.POSITION = attr.POSITION.map(convert)
    attr.NORMAL = attr.NORMAL.map(convert)
  }
  return { attr, index: read(indices, model).flat() }
}
function add(name, material, { attr, index }, keep = () => true) {
  const ids = new Map(),
    indices = []
  for (let i = 0; i < index.length; i += 3) {
    if (!keep(index[i], index[i + 1], index[i + 2])) continue
    for (const j of index.slice(i, i + 3)) {
      if (!ids.has(j)) ids.set(j, ids.size)
      indices.push(ids.get(j))
    }
  }
  const attributes = {}
  for (const [key, rows] of Object.entries(attr)) {
    const values = Array.from(ids.keys(), (j) => rows[j])
    attributes[key] = accessor(values, 'VEC' + rows[0].length, key === 'JOINTS_0' ? 5121 : 5126, key === 'POSITION')
  }
  const primitive = { material, attributes, indices: accessor(indices, 'SCALAR', 5123) }
  const mesh = meshes.push({ primitives: [primitive] }) - 1
  scene.nodes.push(nodes.push({ name, mesh, skin: attr.JOINTS_0 ? 0 : undefined }) - 1)
}

const skinMesh = geometry(0)
add('Body', body, skinMesh, (i) => skinMesh.attr.POSITION[i][1] > 0)
add('Eyes', eyes, geometry(1))
const clothes = geometry(3)
const tee = (i) => clothes.attr.TEXCOORD_0[i][1] > 0.58
add('Tee', shirt, clothes, tee)
add('Jeans', jeans, clothes, (i) => !tee(i))
const sneakers = geometry(4)
// Keep the soles rigid on the grip tape. The high socks flex with the shin.
sneakers.attr.POSITION.forEach(([x, y], i) => {
  if (i >= 1434) return // The final two disconnected islands are the socks.
  sneakers.attr.JOINTS_0[i] = [x < 0 ? 48 : 52, 0, 0, 0]
  sneakers.attr.WEIGHTS_0[i] = [1, 0, 0, 0]
})
add('Shoes', shoes, sneakers)

// Tailor the trousers to end above the knee. Use the last row of fabric
// for a turned-in hem, bound to the thigh so it stays open during a tuck.
const heights = clothes.attr.POSITION.map((p) => p[1])
for (const [i, p] of clothes.attr.POSITION.entries()) {
  if (p[1] > -0.125) continue
  const side = Math.sign(p[0])
  const fold = Math.min(1, Math.max(0, (-p[1] - 0.245) / 0.025))
  const width = 1.14 - 0.36 * fold
  p[0] = 0.14 * side + (p[0] - 0.14 * side) * width
  p[2] = -0.028 + (p[2] + 0.028) * width
  p[1] = Math.max(-0.241, p[1]) + 0.008 * fold
  clothes.attr.JOINTS_0[i] = [side < 0 ? 46 : 50, 0, 0, 0]
  clothes.attr.WEIGHTS_0[i] = [1, 0, 0, 0]
}
add('Shorts', jeans, clothes, (...ids) => !tee(ids[0]) && ids.some((i) => heights[i] > -0.245))

// The original only models skin visible outside the jeans. Extend the
// ankle texture over calves with blended thigh/knee and ankle weights.
const legs = { attr: { POSITION: [], JOINTS_0: [], WEIGHTS_0: [], TEXCOORD_0: [] }, index: [] }
const rings = [
  // height, centre X, centre Z, radii, influence of the thigh
  [-0.69, 0.19, -0.002, 0.029, 0.034, 0],
  [-0.61, 0.185, -0.002, 0.035, 0.038, 0],
  [-0.54, 0.174, 0.002, 0.046, 0.053, 0],
  [-0.46, 0.166, 0.001, 0.055, 0.067, 0],
  [-0.41, 0.161, -0.005, 0.057, 0.069, 0],
  [-0.36, 0.157, -0.016, 0.052, 0.063, 0.09],
  [-0.32, 0.152, -0.029, 0.056, 0.066, 0.46],
  [-0.285, 0.149, -0.031, 0.057, 0.067, 0.77],
  [-0.25, 0.146, -0.03, 0.058, 0.064, 0.98],
  [-0.21, 0.142, -0.03, 0.054, 0.058, 1],
  [-0.17, 0.136, -0.025, 0.045, 0.046, 1],
]
for (const side of [-1, 1]) {
  const joint = side < 0 ? 46 : 50
  rings.forEach(([h, x, z, w, d, t], r) => {
    for (let j = 0; j <= 24; j++) {
      const a = (j * Math.PI) / 12
      const i = legs.attr.POSITION.push([side * x + Math.sin(a) * w, h, z + Math.cos(a) * d]) - 1
      legs.attr.JOINTS_0.push([joint, joint + 1, 0, 0])
      legs.attr.WEIGHTS_0.push([t, 1 - t, 0, 0])
      legs.attr.TEXCOORD_0.push([0.15 + (0.07 * j) / 24, 0.22 - (0.04 * r) / rings.length])
      if (r && j) legs.index.push(i - 26, i - 25, i - 1, i - 1, i - 25, i)
    }
  })
}
const geo = new BufferGeometry()
  .setAttribute('position', new Float32BufferAttribute(legs.attr.POSITION.flat(), 3))
  .setIndex(legs.index)
geo.computeVertexNormals()
legs.attr.NORMAL = legs.attr.POSITION.map((_, i) => new Vector3().fromBufferAttribute(geo.attributes.normal, i).toArray())
add('Calves', body, legs)

// The helmet is a single mesh, with the shell, webbing and fittings on
// separate UV islands. Group triangles without changing the source UVs.
const helmet = geometry(0, helmetSource)
if (helmet.attr.POSITION.length !== 7291 || helmet.index.length !== 29874)
  throw Error(
    'Expected the original SimBytes Lime Splash helmet. Check the shell and strap islands before converting another export.',
  )
const { attr, index } = helmet
const parent = attr.POSITION.map((_, i) => i)
const island = (i) => (parent[i] === i ? i : (parent[i] = island(parent[i])))
for (let i = 0; i < index.length; i += 3) {
  const face = index.slice(i, i + 3).map(island)
  const first = Math.min(...face)
  for (const vertex of face) parent[vertex] = first
}
// First vertex of each island in the supplied SimBytes export.
const shell = new Set([31, 209, 1135])
const straps = new Set([386, 666, 904, 1732, 4454, 5075, 5373, 6181, 6987])
// Two of the source's isolated faces overlap their neighbours, leaving
// triangular gaps above the right ear. Stitch each corner to the free edge.
for (const [corner, edge] of [
  [209, 80],
  [1137, 92],
]) {
  attr.POSITION[corner] = attr.POSITION[edge]
  attr.NORMAL[corner] = attr.NORMAL[edge]
}
const relief = { normalTexture: { ...texture(1, 768, helmetSource), scale: 0.65 } }
const lid = material('HelmetPaint', undefined, relief)
materials[lid].pbrMetallicRoughness.roughnessFactor = 0.54
const trim = material('Foam', undefined, relief)
materials[trim].pbrMetallicRoughness.baseColorFactor = [0.018, 0.017, 0.022, 1]
const strap = material('Webbing', undefined, relief)
materials[strap].pbrMetallicRoughness.baseColorFactor = [0.03, 0.026, 0.031, 1]

// Rotate the front (-X) downhill (-Z). Raise the brow and taper the
// webbing towards the jaw, keeping each anchor fixed to the rim.
const pattern = attr.POSITION.map(([x, y, z]) => [0.5 + Math.atan2(-z, x) / (Math.PI * 2), (y - 0.335) / 0.65])
attr.POSITION = attr.POSITION.map(([x, y, z]) => {
  const jaw = Math.max(0, 1 - y / 0.43)
  const width = 0.267 - 0.061 * Math.min(1, 1.9 * jaw)
  return [-z * width, y * 0.303 - 0.156 - 0.022 * x * (1 - jaw), x * 0.296 - 0.004 - 0.054 * jaw]
})
attr.NORMAL = attr.NORMAL.map(([x, y, z]) =>
  new Vector3(-z / 0.267, y / 0.303, (x + 0.073 * y) / 0.296).normalize().toArray(),
)

// A second UV set takes the selectable finishes. Duplicate just the seam
// vertices so the artwork wraps cleanly without crossing the whole atlas.
attr.TEXCOORD_1 = pattern
const copies = new Map()
for (let i = 0; i < index.length; i += 3) {
  if (!shell.has(island(index[i]))) continue
  const us = index.slice(i, i + 3).map((j) => attr.TEXCOORD_1[j][0])
  if (Math.max(...us) - Math.min(...us) < 0.5) continue
  for (let j = i; j < i + 3; j++) {
    const vertex = index[j]
    if (attr.TEXCOORD_1[vertex][0] > 0.5) continue
    if (!copies.has(vertex)) {
      copies.set(vertex, parent.length)
      parent.push(island(vertex))
      for (const rows of Object.values(attr)) rows.push(rows[vertex].slice())
      attr.TEXCOORD_1.at(-1)[0] += 1
    }
    index[j] = copies.get(vertex)
  }
}
add('HelmetShell', lid, helmet, (i) => shell.has(island(i)))
delete attr.TEXCOORD_1
add('HelmetStraps', strap, helmet, (i) => straps.has(island(i)))
add('HelmetTrim', trim, helmet, (i) => !shell.has(island(i)) && !straps.has(island(i)))

const gltf = {
  asset,
  scene: 0,
  scenes: [scene],
  nodes,
  skins,
  meshes,
  materials,
  textures,
  images,
  accessors,
  bufferViews,
  buffers: [{ byteLength }],
}
const bin = Buffer.concat(chunks)
const raw = Buffer.from(JSON.stringify(gltf))
const json = Buffer.concat([raw, Buffer.alloc((4 - (raw.length % 4)) % 4, 32)])
const header = (...values) => Buffer.from(new Uint32Array(values).buffer)
writeFileSync(
  'public/assets/skater.glb',
  Buffer.concat([
    header(0x46546c67, 2, 28 + json.length + bin.length, json.length, 0x4e4f534a),
    json,
    header(bin.length, 0x004e4942),
    bin,
  ]),
)
