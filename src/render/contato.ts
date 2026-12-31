import { InstancedMesh, Matrix4, PlaneGeometry, type Scene, ShaderMaterial } from "three";
import { ENEMY_STATS } from "../calculo/enemies";
import type { Components } from "../componentes/components";
import type { ReadonlyWorld } from "../mundo/world";

/** Raio da sombra de contato de cada personagem, em casas. */
const RAIO: Partial<Record<Components["appearance"], number>> = {
  hero: 0.62, common: 0.75, runner: 0.5, brute: 1.15, sower: 1.1, jellyfish: 0.9, scarab: 1.7, boss: 2.2, lord: 1.8,
};

const MAXIMO = 260;

/** A mancha escura onde cada um pisa: é ela que assenta o personagem no chão. */
export function criarContato(cena: Scene): (world: ReadonlyWorld) => void {
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }",
    fragmentShader: "varying vec2 vUv; void main() { float a = 1. - smoothstep(.1, 1., length(vUv)); gl_FragColor = vec4(.012, .004, .01, a * a * .7); }",
  });
  const malha = new InstancedMesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), material, MAXIMO);
  malha.frustumCulled = false; malha.count = 0; malha.renderOrder = 1; cena.add(malha);
  const m = new Matrix4();
  return (world) => {
    let i = 0;
    for (const { appearance, position, radius } of world.with("appearance", "position")) {
      const base = RAIO[appearance];
      if (!base || i >= MAXIMO) continue;
      const r = appearance === "jellyfish" ? base * ((radius ?? ENEMY_STATS.jellyfish.radius) / ENEMY_STATS.jellyfish.radius) : base;
      malha.setMatrixAt(i++, m.makeScale(r, 1, r).setPosition(position.x, 0.02, position.z));
    }
    malha.count = i; malha.instanceMatrix.needsUpdate = true;
  };
}
