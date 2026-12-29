import { InstancedMesh, Matrix4, PlaneGeometry, type Scene, ShaderMaterial } from "three";
import type { MundoLeitura } from "../mundo/mundo";

/** Raio da sombra de contato de cada personagem, em casas. */
const RAIO: Partial<Record<string, number>> = { heroi: 0.62, comum: 0.75, corredor: 0.5, bruto: 1.15, semeador: 1.1, viva: 0.9, escaravelho: 1.7, chefe: 2.2, lorde: 1.8 };

const MAXIMO = 260;

/** A mancha escura onde cada um pisa: é ela que assenta o personagem no chão. */
export function criarContato(cena: Scene): (mundo: MundoLeitura) => void {
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }",
    fragmentShader: "varying vec2 vUv; void main() { float a = 1. - smoothstep(.1, 1., length(vUv)); gl_FragColor = vec4(.012, .004, .01, a * a * .7); }",
  });
  const malha = new InstancedMesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), material, MAXIMO);
  malha.frustumCulled = false; malha.count = 0; malha.renderOrder = 1; cena.add(malha);
  const m = new Matrix4();
  return (mundo) => {
    let i = 0;
    for (const { aparencia, posicao, raio } of mundo.with("aparencia", "posicao")) {
      const base = RAIO[aparencia];
      if (!base || i >= MAXIMO) continue;
      const r = aparencia === "viva" ? base * ((raio ?? 0.8) / 0.8) : base;
      malha.setMatrixAt(i++, m.makeScale(r, 1, r).setPosition(posicao.x, 0.02, posicao.z));
    }
    malha.count = i; malha.instanceMatrix.needsUpdate = true;
  };
}
