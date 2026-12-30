import * as T from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { scatter } from './atmosphere'
import { Bloom } from './bloom'
import type { Climate } from './climate'
import { smooth, type Run } from './run'
import type { World } from './world'

// A camera ray whose length along the optical axis is one metre.
const vertexShader = /* glsl */ `
  uniform mat3 basis;
  uniform vec2 lens;
  varying vec2 coord;
  varying vec3 worldRay;
  void main() {
    coord = uv;
    worldRay = basis * vec3(position.xy * lens, -1.);
    gl_Position = vec4(position.xy, 0., 1.);
  }
`
const depth = /* glsl */ `
  uniform highp sampler2D sceneDepth;
  uniform vec2 clip;
  varying vec2 coord;
  varying vec3 worldRay;
  float viewDepth() {
    float z = texture2D(sceneDepth, coord).r;
    return clip.x * clip.y / mix(clip.y, clip.x, z);
  }
`

const finish = /* glsl */ `
  uniform sampler2D frame, air;
  uniform sampler2D bloomNear, bloomWide;
  uniform float bloom;
  uniform mat4 previous;
  uniform vec3 rider, toSun, sunColour, mistColour, grade;
  uniform vec2 factors, size;
  uniform float exposure, crossingBlur;

  // Bilateral upsampling keeps bright mist behind the skater and traffic.
  vec2 atmosphere(float distanceToEye) {
    vec2 resolution = vec2(textureSize(air, 0));
    vec2 pixel = coord * resolution - .5;
    vec2 f = fract(pixel);
    vec3 sum = vec3(0.);
    for (int i = 0; i < 4; ++i) {
      vec2 corner = vec2(i % 2, i / 2);
      vec3 sampleAir = texture2D(air, (floor(pixel) + corner + .5) / resolution).rgb;
      vec2 w = mix(1. - f, f, corner);
      float gap = sampleAir.b * 64. - min(distanceToEye, 64.);
      float weight = w.x * w.y / (1. + gap * gap);
      sum += vec3(sampleAir.rg, 1.) * weight;
    }
    // Thin silhouettes can fall between all four samples. Fade out the
    // mismatched background instead of normalising it back to full strength.
    return sum.xy / max(sum.z, .02);
  }

  // Crossing vehicles write zero alpha. Reject them in neighbouring blur
  // samples as well so a moving background can't smear their outlines.
  float blurAmount(float alpha) {
    return mix(crossingBlur, 1., smoothstep(.35, .7, alpha));
  }

  vec3 motionBlur(vec3 delta) {
    vec4 centre = texture2D(frame, coord);
    float amount = blurAmount(centre.a);
    vec3 colour = centre.rgb;
    if (exposure == 0. || amount == 0.) return colour;
    // Reproject the current surface into the last chase camera. Only the
    // direction comes from the old frame, so retries never leave trails.
    vec4 old = previous * vec4(delta, 1.);
    vec2 velocity = (coord - .5 - .5 * old.xy / max(.1, old.w)) * size * exposure;
    // The camera tracks the skater. Exclude the body and board in world
    // space even when the camera swings to the side of a trick.
    vec3 offset = delta - rider;
    offset.y = max(0., abs(offset.y - .8) - .85);
    float focus = smoothstep(1.05, 1.7, length(offset));
    float edge = smoothstep(.065, .41, length(coord - .5));
    float limit = min(min(size.x, size.y) * .085, max(size.x, size.y) * .044);
    velocity *= amount * focus * mix(.24, 1., edge) * min(1., limit / max(length(velocity), .01));
    if (dot(velocity, velocity) < .8) return colour;
    vec2 stepUV = velocity / (size * float(TAPS));
    // Break up repeated outlines on long streaks without moving the sample
    // pattern between frames. Pair the taps to keep the blur centred.
    float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    float jitter = (noise - .5) * smoothstep(1., 3., length(velocity) / float(TAPS));
    float total = 1.;
    for (int i = 1; i <= TAPS / 2; ++i) {
      vec2 v = stepUV * (float(i) + jitter);
      float weight = 1. - .64 * float(i) / float(TAPS / 2);
      vec4 a = texture2D(frame, coord + v);
      vec4 b = texture2D(frame, coord - v);
      vec2 weights = weight * vec2(blurAmount(a.a), blurAmount(b.a));
      colour += a.rgb * weights.x + b.rgb * weights.y;
      total += weights.x + weights.y;
    }
    return colour / total;
  }

  vec3 develop(vec3 colour) {
    // Roll off sunlit highlights before converting to display colour. Apply
    // a gentle S curve, cool shadows and a city-specific highlight tint.
    vec3 c = max(colour * grade.x, vec3(0.));
    vec3 high = max(c - .55, 0.);
    c = min(c, .55) + .45 * (1. - exp(-high / .45));
    c = sRGBTransferOETF(vec4(c, 1.)).rgb;
    c += .78 * c * (1. - c) * (c - .42);
    float luma = dot(c, vec3(.2126, .7152, .0722));
    float light = smoothstep(.23, .93, luma);
    c = mix(vec3(luma), c, grade.y);
    c += vec3(-.017, .006, .026) * (1. - light) * smoothstep(.0, .22, luma);
    c += vec3(.035, .006, -.039) * grade.z * light;
    return clamp(c, 0., 1.);
  }

  void main() {
    float z = viewDepth();
    vec3 delta = worldRay * z;
    vec3 colour = motionBlur(delta);
    vec2 column = atmosphere(length(delta));
    // The panorama and distant landmarks already contain aerial perspective.
    float distant = smoothstep(54., 144., z);
    float extinction = 1. - exp(-column.x * factors.x * .31);
    colour = mix(colour, mistColour, extinction * (1. - .94 * distant));
    float cosine = max(dot(normalize(worldRay), toSun), 0.);
    float phase = .21 + 1.6 * pow(cosine, 6.);
    float shafts = column.y * phase * factors.y * (1. - .67 * distant);
    colour += sunColour * shafts;
    if (bloom > 0.) {
      colour += bloom * (texture2D(bloomNear, coord).rgb + .86 * texture2D(bloomWide, coord).rgb);
    }
    gl_FragColor = vec4(develop(colour), 1.);
  }
`

export class Shutter {
  private frame: T.WebGLRenderTarget
  private air = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  private bloom = new Bloom()
  private last = -1
  private projection = new T.Matrix4()
  private uniforms = {
    basis: { value: new T.Matrix3() },
    lens: { value: new T.Vector2() },
    clip: { value: new T.Vector2() },
    sceneDepth: { value: new T.DepthTexture(1, 1, T.UnsignedIntType) },
    sunDepth: { value: null as T.Texture | null },
    sunMatrix: { value: new T.Matrix4() },
    eye: { value: new T.Vector3() },
    streetPlane: { value: new T.Vector2() },
    frame: { value: null as T.Texture | null },
    air: { value: this.air.texture },
    bloomNear: { value: this.bloom.near },
    bloomWide: { value: this.bloom.wide },
    bloom: { value: 0 },
    previous: { value: new T.Matrix4() },
    rider: { value: new T.Vector3() },
    toSun: { value: new T.Vector3() },
    sunColour: { value: new T.Color() },
    mistColour: { value: new T.Color() },
    grade: { value: new T.Vector3() },
    factors: { value: new T.Vector2() },
    size: { value: new T.Vector2() },
    exposure: { value: 0 },
    crossingBlur: { value: 0 },
  }
  private volume: T.ShaderMaterial
  private composite: T.ShaderMaterial
  private quad: FullScreenQuad
  private mobile: boolean

  constructor(renderer: T.WebGLRenderer, mobile: boolean) {
    this.mobile = mobile
    const hdr = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')
    // An HDR buffer can be renderable without supporting multisampling.
    // WebGL requires matching sample counts for both attachments.
    const gl = renderer.getContext() as WebGL2RenderingContext
    const samples = (format: number): Int32Array =>
      gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES) ?? new Int32Array()
    const depthSamples = samples(gl.DEPTH_COMPONENT24)
    const counts = samples(hdr ? gl.RGBA16F : gl.SRGB8_ALPHA8).filter((n) => n <= 4 && depthSamples.includes(n))
    this.frame = new T.WebGLRenderTarget(1, 1, {
      type: hdr ? T.HalfFloatType : T.UnsignedByteType,
      colorSpace: hdr ? T.LinearSRGBColorSpace : T.SRGBColorSpace,
      samples: mobile && counts.includes(2) ? 2 : counts[0] ?? 0,
      depthTexture: this.uniforms.sceneDepth.value,
    })
    this.uniforms.frame.value = this.frame.texture
    const pass = { uniforms: this.uniforms, vertexShader, depthTest: false, depthWrite: false }
    this.volume = new T.ShaderMaterial({
      ...pass,
      defines: { STEPS: mobile ? 18 : 32 },
      fragmentShader: depth + scatter,
    })
    this.composite = new T.ShaderMaterial({
      ...pass,
      defines: { TAPS: mobile ? 9 : 15 },
      fragmentShader: depth + finish,
    })
    this.quad = new FullScreenQuad(this.volume)
  }

  configure(climate: Climate, comic: boolean) {
    const u = this.uniforms
    this.last = -1
    u.toSun.value.set(...climate.direction).normalize()
    u.sunColour.value.setHex(climate.sun)
    u.mistColour.value.setHex(climate.fog).multiplyScalar(0.26)
    u.grade.value.set(...climate.grade)
    u.factors.value.set(climate.mist, climate.shafts)
    u.bloom.value = (climate.bloom ?? 0) * (comic ? 0.55 : 1)
    // Comic book mode uses a raw depth texture for its hard-edged shadows.
    if (comic) {
      this.volume.defines.INK = 1
      u.factors.value.multiplyScalar(0.34)
      u.grade.value.set(1, 1.02, 0)
    } else delete this.volume.defines.INK
    this.volume.needsUpdate = true
  }

  render(world: World, run: Run) {
    const { renderer, scene, camera, sun, rider, streetPlane, reduce } = world
    const u = this.uniforms
    const { width, height } = renderer.domElement
    if (width !== this.frame.width || height !== this.frame.height) {
      this.last = -1
      this.frame.setSize(width, height)
      const scale = this.mobile ? 3 : 2
      this.air.setSize(Math.ceil(width / scale), Math.ceil(height / scale))
      u.size.value.set(width, height)
    }
    renderer.setRenderTarget(this.frame)
    renderer.render(scene, camera)
    if (u.bloom.value) this.bloom.render(renderer, this.quad, this.frame)

    u.basis.value.setFromMatrix4(camera.matrixWorld)
    const lens = camera.projectionMatrixInverse.elements
    u.lens.value.set(lens[0], lens[5])
    u.clip.value.set(camera.near, camera.far)
    u.eye.value.copy(camera.position)
    u.sunDepth.value = sun.shadow.map!.depthTexture
    u.sunMatrix.value.copy(sun.shadow.matrix)
    u.streetPlane.value.copy(streetPlane)
    renderer.setRenderTarget(this.air)
    this.quad.material = this.volume
    this.quad.render(renderer)

    rider.body.getWorldPosition(u.rider.value).sub(camera.position)
    u.previous.value.makeTranslation(camera.position).premultiply(this.projection)
    this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    // Scale the measured displacement to a fixed shutter duration. The ride
    // clock stops during the rewind countdown. Camera cuts reset it here.
    const now = run.mode === 'ride' && !run.dropping && !reduce.matches ? run.rideTime : -1
    const dt = now - this.last
    u.exposure.value = this.last >= 0 && dt > 0 && dt <= 0.101 ? (run.slow ? 0.012 : 0.05) / dt : 0
    // Coasting tops out just below 65 km/h. Ease in over the next 12 km/h.
    u.crossingBlur.value = run.slow || !u.exposure.value ? 0 : smooth((run.speed * 3.6 - 65) / 12)
    this.last = now
    renderer.setRenderTarget(null)
    this.quad.material = this.composite
    this.quad.render(renderer)
  }
}
