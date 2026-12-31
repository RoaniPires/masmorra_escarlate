import { AdditiveBlending, BufferAttribute, BufferGeometry, Group, Mesh, NormalBlending, PlaneGeometry, Points, ShaderMaterial, type Vector3 } from "three";
import { ARENA_HALF_SIZE } from "../formulas/arena";
import { type Cleansing, CLEANSING_GLSL, NOISE_GLSL } from "./cleansing-shader";
import { createRandom } from "./noise";

/*
 * The air of the arena. In the Storm: fine ash falling, embers rising and blinking, and a low crimson mist
 * that creeps along the floor. It all lives in a box around the hero (particles wrap around when they
 * leave it) and vanishes where the cleansing wave has passed; there, golden pollen floats.
 */

/** The box around the hero that holds the particles: width, height and depth. */
const BOX = { x: 44, y: 7, z: 36 };

type AirUniforms = Cleansing & { uFocus: { value: Vector3 } };

const COMMON = `${CLEANSING_GLSL}uniform vec3 uFocus;`;

function createSeeds(n: number) {
  const g = new BufferGeometry(), a = new Float32Array(n * 4);
  const random = createRandom(1);
  for (let i = 0; i < n * 4; i++) a[i] = random();
  g.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute("aSeed", new BufferAttribute(a, 4));
  return g;
}

/** How each kind of particle drifts, where it lives, its size and its color. */
const LOOKS = {
  ash: {
    drift: "vec3(sin(t * .7 + s.x * 30.) * 1.4 + t * .55, -t * (.25 + .3 * s.y), cos(t * .5 + s.z * 20.) * 1.2 + t * .15)",
    where: "(1. - cleanAt(p.xz))",
    size: "(.4 + .6 * s.w)",
    color: "float a = smoothstep(.5, .1, d) * .45; gl_FragColor = vec4(vec3(.62, .55, .55), a * vStrength);",
  },
  ember: {
    drift: "vec3(sin(t * 1.7 + s.x * 30.) * .6 + t * .3, t * (.7 + s.y), cos(t * 1.3 + s.z * 20.) * .6)",
    where: "(1. - cleanAt(p.xz))",
    size: "(.5 + .8 * s.w) * (.6 + vBlink * .6)",
    color: "float a = smoothstep(.5, 0., d); gl_FragColor = vec4(mix(vec3(1., .25, .05), vec3(1., .75, .35), a) * a * (.5 + vBlink) * vStrength * 1.4, 1.);",
  },
  pollen: {
    drift: "vec3(sin(t * .4 + s.x * 30.) * 1.5 + t * .2, sin(t * .6 + s.y * 9.) * .6, cos(t * .35 + s.z * 20.) * 1.5)",
    where: "cleanAt(p.xz) * smoothstep(3.5, 0., p.y)",
    size: "(.4 + .6 * s.w) * (.7 + vBlink * .5)",
    color: "float a = smoothstep(.5, 0., d); gl_FragColor = vec4(vec3(1., .9, .55) * a * (.4 + .6 * vBlink) * vStrength * .9, 1.);",
  },
};

function createParticles(n: number, u: AirUniforms, kind: keyof typeof LOOKS) {
  const look = LOOKS[kind];
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: kind === "ash" ? NormalBlending : AdditiveBlending,
    uniforms: u,
    vertexShader: COMMON + `
      attribute vec4 aSeed; varying float vStrength; varying float vBlink;
      const vec3 BOX = vec3(${BOX.x.toFixed(1)}, ${BOX.y.toFixed(1)}, ${BOX.z.toFixed(1)});
      void main() {
        vec4 s = aSeed; float t = uTime * (.6 + .8 * s.w);
        vec3 drift = ${look.drift};
        // Each particle wraps around the box that follows the hero, so they never run out.
        vec3 p = mod(s.xyz * BOX + drift - (uFocus - BOX * .5), BOX) + uFocus - BOX * .5;
        p.y = mod(s.y * BOX.y + drift.y, BOX.y);
        vec4 view = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * view;
        // They fade near the edges of the box, to hide the wrapping, and where the arena is already clean.
        vec3 b = abs(p - uFocus - vec3(0., BOX.y * .5, 0.)) / (BOX * .5);
        vStrength = (1. - smoothstep(.75, 1., max(b.x, b.z))) * smoothstep(0., .1, p.y / BOX.y) * (1. - smoothstep(.85, 1., p.y / BOX.y));
        vStrength *= ${look.where} * step(max(abs(p.x), abs(p.z)), ${(ARENA_HALF_SIZE + 0.5).toFixed(1)});
        vBlink = .5 + .5 * sin(uTime * (6. + s.w * 10.) + s.x * 50.);
        gl_PointSize = ${look.size} * 140. / -view.z;
      }`,
    fragmentShader: `
      varying float vStrength; varying float vBlink;
      void main() {
        vec2 c = gl_PointCoord - .5; float d = length(c);
        if (d > .5 || vStrength < .01) discard;
        ${look.color}
      }`,
  });
  const pts = new Points(createSeeds(n), m);
  pts.frustumCulled = false;
  return pts;
}

/** A layer of mist: flowing noise that follows the hero. */
function createMist(height: number, strength: number, u: AirUniforms) {
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: u,
    vertexShader: `
      uniform vec3 uFocus; varying vec3 vWorld;
      void main() {
        vec3 p = position + vec3(uFocus.x, ${height.toFixed(2)}, uFocus.z);
        vWorld = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: COMMON + NOISE_GLSL + `
      varying vec3 vWorld;
      float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return v; }
      void main() {
        vec2 q = vWorld.xz * .12;
        float d = fbm(q + vec2(uTime * .05, uTime * .02) + ${(height * 7).toFixed(2)}) * fbm(q * 1.7 - vec2(uTime * .03, -uTime * .04));
        d = smoothstep(.08, .4, d);
        // Fades at the edges of the layer and where the arena is already clean.
        vec2 b = abs(vWorld.xz - uFocus.xz) / vec2(30., 26.);
        d *= 1. - smoothstep(.6, 1., max(b.x, b.y));
        d *= 1. - cleanAt(vWorld.xz);
        // Leaves a clearing around the hero, where the fight happens.
        d *= smoothstep(4., 11., length(vWorld.xz - uFocus.xz));
        // Only inside the arena.
        d *= step(max(abs(vWorld.x), abs(vWorld.z)), ${ARENA_HALF_SIZE.toFixed(1)});
        gl_FragColor = vec4(vec3(.42, .12, .14), d * ${strength.toFixed(2)});
      }`,
  });
  const mesh = new Mesh(new PlaneGeometry(60, 52).rotateX(-Math.PI / 2), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

/** All of the air. "focus" is the hero position, which the particle box and the mist follow. */
export function createAir(cleansing: Cleansing, focus: Vector3): Group {
  const u = { ...cleansing, uFocus: { value: focus } };
  const group = new Group();
  group.add(createMist(0.08, 0.55, u), createParticles(700, u, "ash"), createParticles(160, u, "ember"), createParticles(260, u, "pollen"));
  return group;
}
