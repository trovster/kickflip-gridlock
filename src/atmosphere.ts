import * as T from 'three'

// March once at reduced resolution, including through gaps between rooftops.
// The red and green channels store total and sunlit columns of air. Blue
// records how far the ray travelled for depth-aware filtering at silhouettes.
export const scatter = /* glsl */ `
  #ifdef INK
    uniform highp sampler2D sunDepth;
  #else
    uniform highp sampler2DShadow sunDepth;
  #endif
  uniform mat4 sunMatrix;
  uniform vec3 eye;
  uniform vec2 streetPlane;

  void main() {
    vec3 delta = worldRay * viewDepth();
    float reach = min(length(delta), 64.);
    vec3 ray = normalize(delta);
    vec3 origin = (sunMatrix * vec4(eye, 1.)).xyz;
    vec3 stepRay = mat3(sunMatrix) * ray;
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    float stride = reach / float(STEPS);
    vec2 column = vec2(0.);
    for (int i = 0; i < STEPS; ++i) {
      float d = (float(i) + jitter) * stride;
      vec3 p = origin + stepRay * d;
      vec3 point = eye + ray * d;
      float height = point.y - dot(streetPlane, vec2(1., point.z));
      float density = (1. - .86 * smoothstep(1., 14., height)) *
        (.86 + .14 * sin(point.z * .22 + point.x * .37));
      float weight = density * smoothstep(2., 8., d) * (1. - smoothstep(40., 64., d));
      #ifdef INK
        float lit = step(p.z, texture2D(sunDepth, p.xy).r);
      #else
        float lit = texture(sunDepth, p);
      #endif
      // Emphasise nearby breaks in the shade and fade out at the shadow boundary.
      float border = max(abs(p.x - .5), abs(p.y - .5));
      float beam = lit * (1. - smoothstep(.44, .5, border)) * (1.65 - .022 * d);
      column += weight * vec2(1., beam);
    }
    gl_FragColor = vec4(column * stride / 48., reach / 64., 1.);
  }
`

// Keep the real cast shadows, but print the sunlit faces in three tones.
// Use the diffuse colour so helmet prints and deck art keep their colours.
const ink = /* glsl */ `
{
  vec3 direct = reflectedLight.directDiffuse;
  float value = dot(direct, vec3(1.)) / max(.005, dot(diffuseColor.rgb, vec3(1.)));
  float band = .27 * step(.11, value) + .34 * step(.43, value) + .34 * step(.81, value);
  vec3 light = mix(direct, direct * (band / max(.001, value)), .74);
  vec3 paint = light + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
  float grey = dot(paint, vec3(.27, .61, .12));
  outgoingLight = max(vec3(0.), mix(vec3(grey), paint, 1.18)) + vec3(.005, .004, .016);
}
#include <opaque_fragment>
`

const patched = new WeakSet<T.Material>()
export function comicMaterials(scene: T.Scene, comic: boolean) {
  const materials = new Set<T.Material>()
  scene.traverse((mesh) => {
    if (mesh instanceof T.Mesh) materials.add(mesh.material)
  })
  for (const m of materials) {
    if (!(m instanceof T.MeshLambertMaterial || m instanceof T.MeshPhongMaterial || m instanceof T.MeshStandardMaterial)) continue
    // Rider and shared batch materials survive changes of city and style.
    if (m.flatShading !== comic) {
      m.flatShading = comic
      m.needsUpdate = true
    }
    if (!comic || patched.has(m) || !m.fog) continue
    patched.add(m)
    // Keep each model's shader customisations and its distinct cache entry.
    const compile = m.onBeforeCompile
    const key = m.customProgramCacheKey()
    m.customProgramCacheKey = () => key + (m.flatShading ? '-ink' : '')
    m.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer)
      if (m.flatShading) {
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <normal_fragment_maps>', '')
          .replace('#include <opaque_fragment>', ink)
      }
    }
  }
}
