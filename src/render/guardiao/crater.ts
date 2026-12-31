import {
  CanvasTexture, Color, DodecahedronGeometry, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial,
  PlaneGeometry, PointLight, Quaternion, type Scene, ShaderMaterial, Vector3,
} from "three";
import { createSheet } from "../canvas";
import { createRandom } from "../noise";

/** Side of the drawing on the floor, in tiles. The hole takes a little more than a third of it. */
const SIZE = 10;
const HOLE_RADIUS = 1.75;
const STONES = 24;

export type Crater = ReturnType<typeof createCrater>;

/** The cracked floor through which the Guardian comes out. */
export function createCrater(scene: Scene) {
  /** How far the cracks went, the size of the hole and the strength of the embers inside the cracks. */
  const crack = { value: 0 }, hole = { value: 0 }, embers = { value: 0 };
  const floor = createCrackedFloor({ uMap: { value: drawCracks() }, uCrack: crack, uHole: hole, uEmbers: embers });
  const stones = pileStones();
  const group = new Group().add(floor, stones);
  group.visible = false;
  // The light stays outside the group and never vanishes, it only goes out: if the number of lights in the
  // scene changed, three.js would recompile every material at once and the game would freeze.
  const light = new PointLight("#ff3a1a", 0, 10);
  scene.add(group, light);

  return {
    group, crack, hole, embers,
    update(): void {
      light.position.set(group.position.x, 1.2, group.position.z);
      light.intensity = group.visible ? embers.value * 28 : 0;
      stones.visible = hole.value > 0.01;
      stones.scale.set(0.6 + hole.value * 0.4, Math.max(0.01, hole.value), 0.6 + hole.value * 0.4);
    },
  };
}

function createCrackedFloor(uniforms: ShaderMaterial["uniforms"]): Mesh {
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `
      uniform sampler2D uMap; uniform float uCrack, uHole, uEmbers; varying vec2 vUv;
      void main() {
        vec2 p = (vUv - .5) * 2.; float d = length(p), a = atan(p.y, p.x);
        float line = texture2D(uMap, vUv).r * smoothstep(uCrack + .03, uCrack - .07, d);
        float radius = uHole * (.33 + .035 * sin(a * 7.) + .025 * sin(a * 13. + 1.) + .015 * sin(a * 29.));
        float inside = smoothstep(radius, radius - .025, d) * step(.01, uHole);
        vec3 hot = vec3(1., .22, .05) * uEmbers;
        vec3 color = vec3(.035, .008, .012) + hot * line * line * max(0., 1.1 - d);
        color = mix(color, vec3(.012, .002, .005) + hot * .35 * smoothstep(radius * .55, radius, d), inside);
        gl_FragColor = vec4(color, max(line, inside));
        #include <colorspace_fragment>
      }`,
  });
  const floor = new Mesh(new PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), material);
  floor.position.y = 0.03;
  return floor;
}

/** Pieces of slab lifted around the hole. */
function pileStones(): InstancedMesh {
  const random = createRandom(23);
  const stones = new InstancedMesh(new DodecahedronGeometry(0.5, 0), new MeshStandardMaterial({ roughness: 1, flatShading: true }), STONES);
  const rotation = new Quaternion();
  for (let i = 0; i < STONES; i++) {
    const angle = ((i + random() * 0.7) / STONES) * Math.PI * 2;
    const distance = HOLE_RADIUS + random() * 0.45;
    const size = 0.45 + random() * 0.75;
    rotation.setFromEuler(new Euler(Math.sin(angle) * 0.7, random() * 6, -Math.cos(angle) * 0.7));
    stones.setMatrixAt(i, new Matrix4().compose(
      new Vector3(Math.cos(angle) * distance, 0.05, Math.sin(angle) * distance),
      rotation,
      new Vector3(size, size * 0.45, size * 0.8),
    ));
    stones.setColorAt(i, new Color("#6d4d53").multiplyScalar(0.65 + random() * 0.5));
  }
  stones.castShadow = true;
  stones.receiveShadow = true;
  return stones;
}

/** Cracks that leave the center, bend and split. */
function drawCracks(): CanvasTexture {
  const random = createRandom(11);
  const side = 512, count = 11;
  const { canvas, g } = createSheet(side);

  function crackFrom(x: number, y: number, heading: number, width: number): void {
    if (width < 0.8) return;
    const step = 9 + random() * 16;
    const turned = heading + (random() - 0.5) * 0.95;
    const nextX = x + Math.cos(turned) * step, nextY = y + Math.sin(turned) * step;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(nextX, nextY);
    g.stroke();
    if (random() < 0.24) crackFrom(nextX, nextY, turned + (random() < 0.5 ? -0.8 : 0.8), width * 0.65);
    crackFrom(nextX, nextY, turned * 0.8 + heading * 0.2, width * 0.93);
  }

  g.fillRect(0, 0, side, side);
  g.strokeStyle = "#fff";
  g.lineCap = "round";
  for (let i = 0; i < count; i++) crackFrom(side / 2, side / 2, ((i + random() * 0.6) / count) * Math.PI * 2, 7 + random() * 4);
  return new CanvasTexture(canvas);
}
