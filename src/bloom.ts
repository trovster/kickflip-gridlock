import * as T from 'three'
import type { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'

const vertexShader = /* glsl */ `
  varying vec2 coord;
  void main() {
    coord = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }
`

const extract = /* glsl */ `
  uniform sampler2D source;
  varying vec2 coord;

  // Use peak intensity, not luminance, so saturated red and blue lamps
  // survive. Filter before averaging to preserve small, distant lights.
  vec3 bright(vec2 p) {
    vec3 c = texture2D(source, p).rgb;
    float peak = max(c.r, max(c.g, c.b));
    return c * smoothstep(.32, .76, peak) / max(2., peak);
  }
  void main() {
    vec2 d = .25 * fwidth(coord);
    vec3 colour = bright(coord - d) + bright(coord + d)
      + bright(coord + vec2(d.x, -d.y)) + bright(coord + vec2(-d.x, d.y));
    gl_FragColor = vec4(colour * .25, 1.);
  }
`

const spread = /* glsl */ `
  uniform sampler2D source;
  varying vec2 coord;
  void main() {
    vec2 d = 1.4 / vec2(textureSize(source, 0));
    vec3 colour = vec3(0.);
    for (int y = -1; y <= 1; ++y) {
      for (int x = -1; x <= 1; ++x) {
        float weight = float((2 - abs(x)) * (2 - abs(y)));
        colour += weight * texture2D(source, coord + vec2(x,y) * d).rgb;
      }
    }
    gl_FragColor = vec4(colour / 16., 1.);
  }
`

function filter(fragmentShader: string) {
  return new T.ShaderMaterial({
    uniforms: { source: { value: null } },
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
  })
}

// Two radii give lights a tight core and a wider halo. Only Tokyo renders
// these small buffers. All three can use eight-bit colour, even in HDR.
export class Bloom {
  private levels = [0, 1, 2].map(() => new T.WebGLRenderTarget(1, 1, { depthBuffer: false }))
  private extract = filter(extract)
  private spread = filter(spread)
  readonly near = this.levels[1].texture
  readonly wide = this.levels[2].texture

  render(renderer: T.WebGLRenderer, quad: FullScreenQuad, frame: T.WebGLRenderTarget) {
    let source = frame
    let scale = Math.max(3, Math.max(frame.width, frame.height) / 340)
    for (const target of this.levels) {
      target.setSize(Math.ceil(frame.width / scale), Math.ceil(frame.height / scale))
      const pass = source === frame ? this.extract : this.spread
      pass.uniforms.source.value = source.texture
      quad.material = pass
      renderer.setRenderTarget(target)
      quad.render(renderer)
      source = target
      scale *= 2
    }
  }
}
