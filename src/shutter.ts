import * as T from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'

// Short exposure along the direction of travel. The rider and the distant
// vanishing point stay in focus while the edges of the road rush past.
export class Shutter {
  private frame = new T.FramebufferTexture(1, 1)
  private uniforms = {
    frame: { value: this.frame },
    exposure: { value: 0 },
    horizon: { value: new T.Vector2() },
  }
  private quad = new FullScreenQuad(new T.ShaderMaterial({
    uniforms: this.uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D frame;
      uniform float exposure;
      uniform vec2 horizon;
      varying vec2 coord;
      void main() {
        vec2 d = coord - horizon;
        float edge = smoothstep(.16, .55, max(abs(coord.x - .5), .56 - coord.y));
        vec2 stepUV = d * edge * exposure;
        vec3 color = texture2D(frame, coord).rgb * .28;
        color += (texture2D(frame, coord + stepUV).rgb + texture2D(frame, coord - stepUV).rgb) * .22;
        color += (texture2D(frame, coord + 2. * stepUV).rgb + texture2D(frame, coord - 2. * stepUV).rgb) * .14;
        gl_FragColor = vec4(color, 1.);
      }
    `,
  }))

  apply(renderer: T.WebGLRenderer, speed: number, pitch: number, fov: number, turn: number) {
    const { width, height } = renderer.domElement
    if (width !== this.frame.image.width || height !== this.frame.image.height) {
      this.frame.dispose()
      this.frame = new T.FramebufferTexture(width, height)
      this.frame.minFilter = this.frame.magFilter = T.LinearFilter
      this.uniforms.frame.value = this.frame
    }
    this.uniforms.exposure.value = speed * 0.00024
    this.uniforms.horizon.value.set(0.5 + turn * 0.08, 0.5 + 0.5 * Math.tan(pitch) / Math.tan(fov * Math.PI / 360))
    renderer.copyFramebufferToTexture(this.frame)
    this.quad.render(renderer)
  }
}
