import { InstancedMesh, Matrix4, PlaneGeometry, type Scene, ShaderMaterial } from "three";
import { ENEMY_STATS } from "../calculo/enemies";
import type { Components } from "../componentes/components";
import type { ReadonlyWorld } from "../mundo/world";

/** Contact shadow radius of each character. */
const RADIUS: Partial<Record<Components["appearance"], number>> = {
  hero: 0.62, common: 0.75, runner: 0.5, brute: 1.15, sower: 1.1, jellyfish: 0.9, scarab: 1.7, boss: 2.2, lord: 1.8,
};

const MAX = 260;

/** The dark blot under each character: it is what grounds it on the floor. */
export function createContactShadows(scene: Scene): (world: ReadonlyWorld) => void {
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }",
    fragmentShader: "varying vec2 vUv; void main() { float a = 1. - smoothstep(.1, 1., length(vUv)); gl_FragColor = vec4(.012, .004, .01, a * a * .7); }",
  });
  const mesh = new InstancedMesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), material, MAX);
  mesh.frustumCulled = false; mesh.count = 0; mesh.renderOrder = 1; scene.add(mesh);
  const m = new Matrix4();
  return (world) => {
    let i = 0;
    for (const { appearance, position, radius } of world.with("appearance", "position")) {
      const base = RADIUS[appearance];
      if (!base || i >= MAX) continue;
      const r = appearance === "jellyfish" ? base * ((radius ?? ENEMY_STATS.jellyfish.radius) / ENEMY_STATS.jellyfish.radius) : base;
      mesh.setMatrixAt(i++, m.makeScale(r, 1, r).setPosition(position.x, 0.02, position.z));
    }
    mesh.count = i; mesh.instanceMatrix.needsUpdate = true;
  };
}
