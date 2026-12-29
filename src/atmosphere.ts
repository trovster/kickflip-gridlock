import * as T from 'three'

// Integrate the air between the eye and each opaque surface. The sun uses
// an orthographic shadow map, so the whole ray is linear in shadow space.
// Its hardware depth comparison lets us reuse the street's actual shadows.
const scatter = /* glsl */ `
#if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF) && NUM_DIR_LIGHT_SHADOWS > 0
{
  vec3 eye = (directionalShadowMatrix[0] * vec4(cameraPosition, 1.)).xyz;
  float distanceToEye = length(vViewPosition);
  float reach = min(distanceToEye, 62.);
  vec3 ray = -vViewPosition / distanceToEye;
  vec3 worldRay = (vec4(ray, 0.) * viewMatrix).xyz;
  vec3 lightRay = (vDirectionalShadowCoord[0].xyz - eye) / distanceToEye;

  // Stratify samples per pixel to avoid bands at the edges of the shafts.
  float jitter = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  float stride = reach / float(FOG_STEPS);
  float haze = 0., direct = 0.;
  for (int i = 0; i < FOG_STEPS; ++i) {
    float d = (float(i) + jitter) * stride;
    vec3 p = eye + lightRay * d;
    vec3 point = cameraPosition + worldRay * d;
    // Marine haze pools over the grade, thinning above the roofs.
    float height = point.y - dot(streetPlane, vec2(1., point.z));
    float mist = (1. - .84 * smoothstep(.5, 12., height)) *
      (.79 + .21 * sin(point.z * .22 + point.x * .37));
    float weight = mist * smoothstep(1., 8., d) * (1. - smoothstep(42., 62., d));
    float sun = texture(directionalShadowMap[0], p);
    float border = max(abs(p.x - .5), abs(p.y - .5));
    direct += weight * mix(sun, .5, smoothstep(.46, .5, border));
    haze += weight;
  }
  float cosine = max(dot(ray, directionalLights[0].direction), 0.);
  float phase = .14 + 1.2 * pow(cosine, 5.);
  float transmission = exp(-.008 * stride * haze * airFactors.x);
  outgoingLight = mix(vec3(.082, .122, .184), outgoingLight, transmission)
    + vec3(1., .72, .4) * direct * stride * .011 * phase * airFactors.y;
}
#endif
#include <opaque_fragment>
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
export function atmosphere(scene: T.Scene, mobile: boolean, plane: T.Vector2, factors: T.Vector2, comic: boolean) {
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
    if (patched.has(m) || !m.fog) continue
    patched.add(m)
    // Keep each model's shader customisations and its distinct cache entry.
    const compile = m.onBeforeCompile
    const key = m.customProgramCacheKey()
    const steps = mobile ? 10 : 18
    m.customProgramCacheKey = () => key + (m.flatShading ? '-ink' : '-fog-' + steps)
    m.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer)
      if (m.flatShading) {
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <normal_fragment_maps>', '')
          .replace('#include <opaque_fragment>', ink)
        return
      }
      if (m instanceof T.MeshStandardMaterial) return
      shader.uniforms.airFactors = { value: factors }
      shader.uniforms.streetPlane = { value: plane }
      shader.fragmentShader = `
        #define FOG_STEPS ${steps}
        uniform vec2 streetPlane, airFactors;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
        #endif
      ` + shader.fragmentShader.replace('#include <opaque_fragment>', scatter)
    }
  }
}
