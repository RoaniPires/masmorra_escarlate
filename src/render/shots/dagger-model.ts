import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** The middle of the dagger, between the pommel and the tip: it spins around it. */
const MIDDLE = 0.07;

/** The parts grow in the shader: the hooks come out of the blade according to the strength, from 0 to 1. */
const STRENGTH_SHAPE = `
  attribute float aStrength;
  vec3 withStrength(vec3 p, float part) {
    if (part > 3.5) { vec3 root = vec3(clamp(p.x, -.02, .14), 0., 0.); return mix(root, p, smoothstep(.2, 1., aStrength)); }
    if (part < .5 && p.x > 0.) p.x *= 1. + .35 * aStrength;
    return p;
  }`;

/** The parts of the dagger, for the shader to paint each one. 0 blade, 1 guard, 2 grip, 3 pommel, 4 hooks. */
export function daggerGeometry() {
  const createPart = (g: T.BufferGeometry, n: number) => {
    const ng = g.index ? g.toNonIndexed() : g;
    ng.deleteAttribute("uv");
    ng.setAttribute("aPart", new T.BufferAttribute(new Float32Array(ng.getAttribute("position").count).fill(n), 1));
    return ng;
  };
  // Short, wide, leaf-shaped dagger blade: wide next to the guard, narrowing to the tip (towards +x).
  const outline = new T.Shape([new T.Vector2(0, -0.06), new T.Vector2(0.09, -0.068), new T.Vector2(0.2, -0.045), new T.Vector2(0.31, 0), new T.Vector2(0.2, 0.045), new T.Vector2(0.09, 0.068), new T.Vector2(0, 0.06)]);
  const blade = new T.ExtrudeGeometry(outline, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.01, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -0.002);
  // Short guard bent forward, wrapped grip and a gem pommel.
  const guard = mergeGeometries([-1, 1].map((l) => new T.BoxGeometry(0.03, 0.06, 0.04).rotateZ(l * 0.5).translate(-0.006, l * 0.062, 0)).concat([new T.BoxGeometry(0.035, 0.08, 0.045).translate(-0.01, 0, 0)]));
  const grip = new T.CylinderGeometry(0.022, 0.026, 0.12, 6).rotateZ(Math.PI / 2).translate(-0.09, 0, 0);
  const pommel = new T.OctahedronGeometry(0.036, 0).translate(-0.17, 0, 0);
  // Hooks facing back, on the guard and in the middle of the blade: they only show with Heavy Strike.
  const hook = (x: number, y: number, size: number) => [-1, 1].map((l) => new T.ConeGeometry(0.026, size, 4).toNonIndexed().rotateZ(l > 0 ? 0.85 : Math.PI - 0.85).translate(x - size * 0.3, l * (y + size * 0.3), 0));
  const hooks = mergeGeometries([...hook(0, 0.05, 0.27), ...hook(0.15, 0.035, 0.19)]);
  // Centered halfway along its length, to spin around itself like a thrown knife.
  const g = mergeGeometries([createPart(blade, 0), createPart(guard, 1), createPart(grip, 2), createPart(pommel, 3), createPart(hooks, 4)]).translate(-MIDDLE, 0, 0);
  g.computeVertexNormals();
  return g;
}

/** Spectral glass: light in the core, violet and pink at the edges, glowing sideways (fresnel). */
export function spectralMaterial(clock: { value: number }) {
  return new T.ShaderMaterial({
    // Without strength, it adds light like glass; with Heavy Strike, alpha rises and the blade becomes a
    // dark body.
    transparent: true, depthWrite: false, side: T.DoubleSide,
    blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    uniforms: { uTime: clock },
    vertexShader: `
      attribute float aPart; attribute float aAlpha;
      ${STRENGTH_SHAPE}
      varying float vPart; varying float vAlpha; varying float vStrength; varying vec3 vNormal; varying vec3 vView; varying vec3 vLocal;
      void main() {
        vPart = aPart; vAlpha = aAlpha; vLocal = position; vStrength = aStrength;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(withStrength(position, aPart), 1.);
        vNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal); vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime;
      varying float vPart; varying float vAlpha; varying float vStrength; varying vec3 vNormal; varying vec3 vView; varying vec3 vLocal;
      void main() {
        float p = floor(vPart + .5);
        float fresnel = pow(1. - abs(dot(normalize(vNormal), vView)), 2.);
        vec3 color;
        if (p < .5) {
          // Blade: a white streak in the middle, running from base to tip, and a pink edge.
          float middle = exp(-pow(vLocal.y / .012, 2.));
          float flow = .6 + .4 * sin(vLocal.x * 30. - uTime * 25.);
          color = mix(vec3(.55, .3, 1.), vec3(1., .45, .85), smoothstep(.02, .05, abs(vLocal.y))) * (.5 + fresnel * 1.6) + vec3(1.) * middle * flow;
        } else if (p > 3.5) color = vec3(1., .3, .85) * (.7 + fresnel * 1.4);
        else if (p < 1.5) color = vec3(.7, .45, 1.) * (.6 + fresnel);
        else if (p < 2.5) color = vec3(.35, .2, .8) * (.5 + fresnel);
        else color = vec3(1., .6, .95) * (1.2 + fresnel);
        // With Heavy Strike, the blade darkens inside and the edge lights up in magenta.
        float along = vLocal.x + ${MIDDLE.toFixed(2)};
        float halfWidth = along < .09 ? .07 : along < .2 ? mix(.07, .048, (along - .09) / .11) : mix(.048, .004, (along - .2) / .11);
        float edge = p < .5 ? smoothstep(.5, .72, abs(vLocal.y) / halfWidth) : p > 3.5 ? .8 : .15;
        vec3 dark = mix(vec3(.05, 0., .11), vec3(1., .12, .78), edge);
        color = mix(color, dark, smoothstep(.1, 1., vStrength));
        gl_FragColor = vec4(color * vAlpha, smoothstep(.2, 1., vStrength) * .92 * vAlpha);
      }`,
  });
}

/** The dark outline, so the dagger is readable on any floor. */
export function outlineMaterial() {
  const m = new T.MeshBasicMaterial({ color: "#1a0838", side: T.BackSide, transparent: true, opacity: 0.95, depthWrite: false });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nattribute float aPart;${STRENGTH_SHAPE}`).replace("#include <begin_vertex>", "vec3 transformed = withStrength(position, aPart) + normal * (.014 + .012 * aStrength);");
  };
  m.customProgramCacheKey = () => "outline-dagger";
  return m;
}

/** The ripple on the floor: violet inside, pink at the rim. */
export const rippleMaterial = () => new T.ShaderMaterial({
  transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  vertexShader: "attribute float aAlpha; varying float vFade; varying vec2 vUv; void main() { vFade = aAlpha; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }",
  fragmentShader: "varying float vFade; varying vec2 vUv; void main() { gl_FragColor = vec4(mix(vec3(.55, .25, 1.), vec3(1., .55, .9), vUv.x) * vFade, 1.); }",
});
