import { BoxGeometry, Color, ConeGeometry, DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, OctahedronGeometry, PlaneGeometry, ShaderMaterial, Vector3, type BufferGeometry, type Scene } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { randomBetween, type Particles } from "./particles";

/*
 * The rune circle of the Arcane Crown: a drawing of light that spins on the floor around the arcanist,
 * with jewels (or daggers) floating over the rim. The streaks of light come out of them.
 */

/** A place in the air that a streak of light can come out of. */
export interface Spot { x: number; y: number; z: number }

/** Colors of the crown for each Heavy Strike: the shade of the jewel, its color and the light. */
const STAR_COLORS = [["#0b3a86", "#22b4f0", "#eafdff"], ["#160f7a", "#4a68ff", "#e6ebff"], ["#2a0a78", "#8f3cff", "#f3e2ff"], ["#3a0660", "#cc34f5", "#ffdcff"], ["#1c0030", "#f028cc", "#ffd9f8"]] as const;
const DAGGER_COLORS = [["#35107e", "#9a55ff", "#fbeaff"], ["#3b0c80", "#ac3cff", "#fbe0ff"], ["#450870", "#cc35f2", "#ffdcfb"], ["#3c0350", "#ea28cc", "#ffd0f6"], ["#220028", "#ff2aa6", "#ffd6ee"]] as const;

const JEWELS = 6;
const RADIUS = 1.35;
const SIZE = 0.2;
/** Daggers are thin: they must be larger than the jewels to be readable. */
const DAGGER_SCALE = 1.7;
/** How much the jewels rise when the arcanist flies; the drawing stays on the floor. */
const RISE = 0.4;

/** Cut jewel: a long upright diamond, with its waist above the middle. */
function jewel(): BufferGeometry {
  const g = new OctahedronGeometry(1, 0);
  g.deleteAttribute("uv");
  g.scale(0.42, 1, 0.42);
  g.computeVertexNormals();
  return g;
}
/** Small upright dagger: four-sided blade, guard and grip. */
function smallDagger(): BufferGeometry {
  const blade = new ConeGeometry(0.2, 1.25, 4).scale(1, 1, 0.45).translate(0, 0.45, 0);
  const guard = new BoxGeometry(0.62, 0.1, 0.14).translate(0, -0.2, 0);
  const grip = new BoxGeometry(0.11, 0.42, 0.11).translate(0, -0.44, 0);
  const g = mergeGeometries([blade, guard, grip].map((p) => { const n = p.toNonIndexed(); n.deleteAttribute("uv"); return n; }));
  g.computeVertexNormals();
  return g;
}

/** A batch of cut pieces: each face catches the light its own way, and the edge lights up. */
function batch(scene: Scene, geometry: BufferGeometry) {
  const colors = [0, 1, 2].map(() => new InstancedBufferAttribute(new Float32Array(JEWELS * 3), 3));
  ["aShade", "aColor", "aLight"].forEach((n, i) => geometry.setAttribute(n, colors[i] as InstancedBufferAttribute));
  const material = new ShaderMaterial({
    vertexShader: `attribute vec3 aShade, aColor, aLight; varying vec3 vShade, vColor, vLight, vNormal, vView;
      void main() { vShade = aShade; vColor = aColor; vLight = aLight;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.);
        vNormal = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vShade, vColor, vLight, vNormal, vView;
      void main() {
        vec3 n = normalize(vNormal); if (dot(n, vView) < 0.) n = -n;
        float l = dot(n, normalize(vec3(-.55, .75, .35))) * .5 + .5;
        float glint = pow(max(dot(reflect(-normalize(vec3(-.3, .8, .5)), n), vView), 0.), 10.);
        vec3 c = mix(vShade, vColor, smoothstep(.12, .5, l));
        c = mix(c, vLight, clamp(smoothstep(.55, .9, l) * .85 + glint, 0., 1.));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
    side: DoubleSide,
  });
  const mesh = new InstancedMesh(geometry, material, JEWELS);
  mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh);
  return { mesh, colors };
}

export function createRuneCircle(scene: Scene, glow: Particles) {
  const jewels = batch(scene, jewel()), daggers = batch(scene, smallDagger());
  const u = { uTime: { value: 0 }, uColor: { value: new Color() }, uShade: { value: new Color() }, uLight: { value: new Color() }, uSides: { value: 3 } };
  const circle = new Mesh(new PlaneGeometry(3.6, 3.6).rotateX(-Math.PI / 2), new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: u,
    vertexShader: `varying vec2 vPoint; void main() { vPoint = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 vPoint; uniform float uTime, uSides; uniform vec3 uColor, uShade, uLight;
      float ring(float r, float radius, float g) { return 1. - smoothstep(g, g + .018, abs(r - radius)); }
      vec2 rotate(vec2 p, float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c) * p; }
      float segment(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
      float polygon(vec2 p, float n, float radius) { float a = 6.28318 / n, f = mod(atan(p.y, p.x), a) - a * .5; return abs(length(p) * cos(f) - radius * cos(a * .5)); }
      float random(float n) { return fract(sin(n * 91.7) * 4375.5); }
      void main() {
        float r = length(vPoint), t = 0.;
        t = max(ring(r, 1.5, .012), ring(r, 1.2, .008));
        // Runes: random dashes in twenty-four cells, between the two rims.
        vec2 g = rotate(vPoint, uTime * .45); float cell = (atan(g.y, g.x) + 3.14159) / 6.28318 * 24., k = floor(cell);
        vec2 c = vec2((fract(cell) - .5) * .36, r - 1.35);
        float d = segment(c, vec2(-.06 * random(k), -.08), vec2(.06, .08 * (random(k + 3.) * 2. - 1.)));
        d = min(d, segment(c, vec2(.0, -.08), vec2(0., .08)));
        d = min(d, segment(c, vec2(-.06, .08 * (random(k + 7.) * 2. - 1.)), vec2(.05, .07)));
        t = max(t, (1. - smoothstep(.008, .026, d)) * .9);
        // The inner star spins the other way; it gains points with strength.
        vec2 e = rotate(vPoint, -uTime * .6);
        float p = min(polygon(e, uSides, 1.2), polygon(rotate(e, 3.14159 / uSides), uSides, 1.2));
        t = max(t, (1. - smoothstep(.006, .026, p)) * step(r, 1.21) * .75);
        float band = smoothstep(1.16, 1.22, r) * (1. - smoothstep(1.48, 1.54, r));
        float a = max(t, band * .5);
        if (a < .01) discard;
        gl_FragColor = vec4(mix(uShade, mix(uColor, uLight, t * .45), t), a);
        #include <colorspace_fragment>
      }`,
  }));
  circle.visible = false;
  circle.renderOrder = 1;
  scene.add(circle);

  const spots: Spot[] = Array.from({ length: JEWELS }, () => ({ x: 0, y: 0, z: 0 }));
  const m4 = new Matrix4(), color = new Color(), scale = new Vector3();
  let t = 0, lift = 0;

  return {
    turnOff() {
      circle.visible = false;
      jewels.mesh.count = daggers.mesh.count = 0;
    },
    /** Puts the circle around the arcanist and returns where each jewel is. */
    spinAround(center: { x: number; z: number }, strength: number, dagger: boolean, flying: boolean, dt: number): readonly Spot[] {
      t += dt;
      lift += ((flying ? RISE : 0) - lift) * Math.min(1, dt * 8);
      const palette = dagger ? DAGGER_COLORS : STAR_COLORS, colors = palette[strength] ?? palette[0];
      circle.visible = true;
      circle.position.set(center.x, 0.06, center.z);
      u.uTime.value = t;
      // With Heavy Strike, the star in the middle gains points.
      u.uSides.value = 3 + Math.floor(strength / 2);
      u.uShade.value.set(colors[0]);
      u.uColor.value.set(colors[1]);
      u.uLight.value.set(colors[2]);

      const used = dagger ? daggers : jewels;
      (dagger ? jewels : daggers).mesh.count = 0;
      const size = SIZE * (1 + strength * 0.075) * (dagger ? DAGGER_SCALE : 1);
      spots.forEach((p, k) => {
        const a = (k / JEWELS) * Math.PI * 2 + t * 0.6;
        p.x = center.x + Math.cos(a) * RADIUS;
        p.y = 0.4 + lift + Math.sin(t * 2.4 + k * 1.9) * 0.08;
        p.z = center.z + Math.sin(a) * RADIUS;
        used.mesh.setMatrixAt(k, m4.makeRotationY(-t * 2.5 - k).scale(scale.setScalar(size)).setPosition(p.x, p.y, p.z));
        used.colors.forEach((attribute, i) => color.set(colors[i] ?? colors[1]).toArray(attribute.array, k * 3));
        if (Math.random() < dt * 1.4) glow.release({ x: p.x, y: p.y + 0.05, z: p.z, life: 0.35, size: [0.1, 0.42], color: ["#ffffff", colors[1]], alpha: [0.9, 0], shape: 1, spin: randomBetween(0, 1) });
      });
      used.mesh.count = JEWELS;
      used.mesh.instanceMatrix.needsUpdate = true;
      for (const attribute of used.colors) attribute.needsUpdate = true;
      return spots;
    },
  };
}
