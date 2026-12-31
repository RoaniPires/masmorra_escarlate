import { BoxGeometry, BufferAttribute, type BufferGeometry, CapsuleGeometry, Color, CylinderGeometry, IcosahedronGeometry, type InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, SphereGeometry, type Texture, Vector3 } from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { createChunks } from "./chunks";
import { relief } from "./noise";
import { bindUniforms, type Cleansing, CLEANSING_GLSL, NOISE_GLSL } from "./cleansing-shader";

/*
 * The debris scattered over the arena: bones, skulls, loose stones, broken swords and shields. Hundreds of
 * pieces, one mesh per kind and square of the arena. In the Storm they are stained with blood; as the
 * cleansing wave passes, the blood vanishes along with that of the floor.
 */

type Paint = (p: Vector3, c: Color) => void;

function withoutUv(g: BufferGeometry) {
  return g.deleteAttribute("uv");
}

function paint(g: BufferGeometry, paintPoint: Paint) {
  withoutUv(g);
  const pos = g.getAttribute("position"), colors = new Float32Array(pos.count * 3), p = new Vector3(), c = new Color();
  for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i); paintPoint(p, c); c.toArray(colors, i * 3); }
  g.setAttribute("color", new BufferAttribute(colors, 3));
  return g;
}

const RUST = new Color(0.2, 0.07, 0.03);
const bone: Paint = (p, c) => { c.setRGB(0.42, 0.37, 0.28).multiplyScalar(0.75 + relief(p.x * 14, p.y * 14, p.z * 14, 2) * 0.8); };
const stone: Paint = (p, c) => { c.setRGB(0.16, 0.14, 0.14).multiplyScalar(0.75 + relief(p.x * 6, p.y * 6, p.z * 6, 2) * 0.9); };
const iron: Paint = (p, c) => { c.setRGB(0.16, 0.15, 0.15).lerp(RUST, Math.max(0, relief(p.x * 10, p.y * 10, p.z * 10, 2) * 2)); };
const wood: Paint = (p, c) => { c.setRGB(0.12, 0.06, 0.03).multiplyScalar(0.8 + 0.4 * Math.abs(Math.sin(p.x * 40 + relief(p.x * 3, 0, p.z * 3, 1) * 6))); };

function femur() {
  const shaft = new CylinderGeometry(0.035, 0.035, 0.55, 8).rotateZ(Math.PI / 2);
  const ends = [-1, 1].flatMap((s) => [new SphereGeometry(0.06, 8, 6).translate(s * 0.28, 0, 0.025), new SphereGeometry(0.055, 8, 6).translate(s * 0.28, 0, -0.03)]);
  return paint(mergeGeometries([shaft, ...ends].map(withoutUv)).translate(0, 0.05, 0), bone);
}

function skull() {
  const smooth = new SphereGeometry(0.17, 20, 14); smooth.deleteAttribute("uv"); smooth.deleteAttribute("normal");
  const g = mergeVertices(smooth), pos = g.getAttribute("position"), d = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    // Deep eye sockets, nose and a face flattened at the bottom.
    let r = 0.17 * (d.z > 0 ? 1 - 0.18 * Math.max(0, d.z) * Math.max(0, -d.y - 0.1) : 1.08);
    for (const s of [-1, 1]) r -= 0.06 * Math.exp(-((d.x - s * 0.38) ** 2 + (d.y - 0.05) ** 2 + (d.z - 0.85) ** 2) * 30);
    r -= 0.035 * Math.exp(-(d.x ** 2 + (d.y + 0.25) ** 2 + (d.z - 0.95) ** 2) * 60);
    pos.setXYZ(i, d.x * r * 0.9, d.y * r, d.z * r * 1.1);
  }
  g.computeVertexNormals();
  const jaw = new BoxGeometry(0.16, 0.05, 0.1).translate(0, -0.14, 0.1); jaw.deleteAttribute("uv");
  return paint(mergeGeometries([g, mergeVertices(jaw)]).rotateX(-0.3).translate(0, 0.13, 0), (p, c) => {
    bone(p, c);
    const depth = Math.max(0, 0.13 - Math.hypot(p.x, p.y - 0.15, p.z - 0.16) * 0.6);
    c.multiplyScalar(1 - Math.min(0.8, depth * 6));
  });
}

function stones() {
  const smooth = new IcosahedronGeometry(0.2, 1); smooth.deleteAttribute("uv"); smooth.deleteAttribute("normal");
  const g = mergeVertices(smooth), pos = g.getAttribute("position"), d = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    const r = 0.2 * (1 + relief(d.x * 2, d.y * 2, d.z * 2, 2) * 0.8);
    pos.setXYZ(i, d.x * r * 1.2, Math.max(-0.02, d.y * r * 0.6), d.z * r);
  }
  g.computeVertexNormals();
  return paint(g.translate(0, 0.04, 0), stone);
}

function sword() {
  const blade = new BoxGeometry(0.06, 0.012, 0.5).translate(0, 0.02, 0.18);
  // Tip broken at an angle.
  const pos = blade.getAttribute("position");
  for (let i = 0; i < pos.count; i++) if (pos.getZ(i) > 0.3) pos.setZ(i, pos.getZ(i) - (pos.getX(i) + 0.03) * 1.6);
  const guard = new BoxGeometry(0.22, 0.03, 0.035).translate(0, 0.025, -0.08);
  const grip = new CylinderGeometry(0.018, 0.018, 0.16, 6).rotateX(Math.PI / 2).translate(0, 0.025, -0.18);
  const pommel = new SphereGeometry(0.03, 8, 6).translate(0, 0.025, -0.27);
  return paint(mergeGeometries([blade, guard, grip, pommel].map((g) => { withoutUv(g); return g.index ? g : mergeVertices(g); })), (p, c) => (p.z < -0.12 && p.z > -0.26 ? wood(p, c) : iron(p, c)));
}

function shield() {
  // A round wooden shield, broken: a slice is missing.
  const disc = new CylinderGeometry(0.32, 0.32, 0.04, 20, 1, false, 0.6, Math.PI * 2 - 1.1).translate(0, 0.03, 0);
  const umbo = new SphereGeometry(0.07, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.05, 0);
  const rim = new CylinderGeometry(0.33, 0.33, 0.05, 20, 1, true, 0.6, Math.PI * 2 - 1.1).translate(0, 0.03, 0);
  return paint(mergeGeometries([disc, umbo, rim].map(withoutUv)), (p, c) => (Math.hypot(p.x, p.z) > 0.31 || Math.hypot(p.x, p.z) < 0.08 ? iron(p, c) : wood(p, c)));
}

function rib() {
  const g = new CapsuleGeometry(0.018, 0.4, 3, 6).rotateZ(Math.PI / 2);
  const pos = g.getAttribute("position");
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), a = (x + 0.22) * 1.6; pos.setXYZ(i, Math.cos(a) * 0.3 - 0.3 + pos.getY(i) * 0.1, pos.getY(i) * 0.5 + 0.03, Math.sin(a) * 0.3 + pos.getZ(i)); }
  g.computeVertexNormals();
  return paint(g, bone);
}

/** A fixed random value for each index, so the debris always lands in the same places. */
const random = (k: number) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

const UP = new Vector3(0, 1, 0);

/** Where piece "k" lies: they gather in piles around random points, with some loose ones. */
function placeAt(k: number, size: number, spread: number): Matrix4 {
  const pile = Math.floor(random(k) * 40), loose = random(k + 0.5) < 0.35;
  // The first pile sits near the center, where the run starts.
  const cx = pile === 0 ? 3 : (random(pile + 1000) - 0.5) * (size - 6), cz = pile === 0 ? -2.5 : (random(pile + 2000) - 0.5) * (size - 6);
  const r = random(k + 3) * 2.2, a = random(k + 4) * Math.PI * 2;
  const x = loose ? (random(k + 5) - 0.5) * (size - 4) : cx + Math.cos(a) * r, z = loose ? (random(k + 6) - 0.5) * (size - 4) : cz + Math.sin(a) * r;
  const axis = new Vector3(random(k + 7) - 0.5, 4, random(k + 8) - 0.5).normalize();
  const q = new Quaternion().setFromAxisAngle(UP, random(k + 9) * Math.PI * 2).premultiply(new Quaternion().setFromUnitVectors(UP, axis));
  const s = 0.8 + random(k + 10) * 0.5 * spread;
  return new Matrix4().compose(new Vector3(x, 0, z), q, new Vector3(s, s, s));
}

/** The color of each piece, stained with blood where the Storm still rules. */
function createMaterial(cleansing: Cleansing, environment: Texture, flatShading: boolean) {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading, envMap: environment, envMapIntensity: 0.5 });
  material.onBeforeCompile = (s) => {
    bindUniforms(s, cleansing);
    s.vertexShader = "varying vec3 vWorld;\n" + s.vertexShader.replace("#include <worldpos_vertex>", `#include <worldpos_vertex>
      vWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;`);
    s.fragmentShader = "varying vec3 vWorld;\n" + CLEANSING_GLSL + NOISE_GLSL + s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      float clean_ = cleanAt(vWorld.xz);
      // Blood on top, thicker on the lower parts, gone as the arena is cleansed.
      float blood_ = clamp(smoothstep(.55, .8, noise(vWorld.xz * 19. + vWorld.y * 13.) * .6 + noise(vWorld.xz * 47.) * .4) * .6 + (1. - smoothstep(0., .1, vWorld.y)) * .7, 0., 1.);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.06, .002, .004), blood_ * (1. - clean_) * .9);`);
  };
  material.customProgramCacheKey = () => "debris";
  return material;
}

interface Kind { geometry: BufferGeometry; count: number; /** How much the size varies. */ spread?: number; flatShading?: boolean; /** Only tall pieces cast shadows. */ tall?: boolean }

/** Scatters the debris over the arena: always in the same places. */
export function createDebris(size: number, cleansing: Cleansing, environment: Texture): InstancedMesh[] {
  const kinds: Kind[] = [
    { geometry: femur(), count: 220 }, { geometry: skull(), count: 70, tall: true }, { geometry: stones(), count: 260, tall: true, spread: 2, flatShading: true },
    { geometry: sword(), count: 45 }, { geometry: shield(), count: 30 }, { geometry: rib(), count: 140 },
  ];
  let k = 0;
  return kinds.flatMap(({ geometry, count, spread = 1, flatShading = false, tall = false }) => {
    const places = Array.from({ length: count }, () => placeAt(k++, size, spread));
    const meshes = createChunks(geometry, createMaterial(cleansing, environment, flatShading), places);
    for (const mesh of meshes) {
      mesh.receiveShadow = true;
      mesh.castShadow = tall;
    }
    return meshes;
  });
}
