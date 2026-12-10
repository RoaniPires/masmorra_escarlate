import {
  BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PointLight,
} from "three";
import { METADE } from "../calculo/arena";

/** Chão de lajes, quatro paredes e uma tocha em cada canto. */
export function montarArena(): Group {
  const arena = new Group();
  arena.add(montarChao());

  const pedra = new MeshStandardMaterial({ color: "#7a4650", roughness: 0.9 });
  const comprimento = METADE * 2 + 2;
  const borda = METADE + 0.5;
  for (const lado of [-1, 1]) {
    // A parede de baixo é mais baixa para não tampar o jogador.
    const altura = lado === 1 ? 0.6 : 2;
    const horizontal = new Mesh(new BoxGeometry(comprimento, altura, 1), pedra);
    horizontal.position.set(0, altura / 2, lado * borda);
    const vertical = new Mesh(new BoxGeometry(1, 1.2, comprimento), pedra);
    vertical.position.set(lado * borda, 0.6, 0);
    for (const parede of [horizontal, vertical]) {
      parede.receiveShadow = true;
      arena.add(parede);
    }
    arena.add(montarTocha(-borda, altura, lado * borda), montarTocha(borda, altura, lado * borda));
  }
  return arena;
}

function montarChao(): InstancedMesh {
  const lado = METADE * 2;
  const chao = new InstancedMesh(
    new BoxGeometry(0.96, 0.2, 0.96),
    new MeshStandardMaterial({ roughness: 1 }),
    lado * lado,
  );
  chao.receiveShadow = true;
  for (let i = 0; i < lado * lado; i++) {
    const x = (i % lado) - METADE + 0.5;
    const z = Math.floor(i / lado) - METADE + 0.5;
    chao.setMatrixAt(i, new Matrix4().makeTranslation(x, -0.1, z));
    chao.setColorAt(i, new Color("#77575c").multiplyScalar(0.8 + Math.random() * 0.35));
  }
  return chao;
}

function montarTocha(x: number, y: number, z: number): Group {
  const tocha = new Group();
  const brasa = new Mesh(
    new BoxGeometry(0.35, 0.35, 0.35),
    new MeshStandardMaterial({ color: "#ff9a4a", emissive: "#ff6a1f", emissiveIntensity: 2 }),
  );
  brasa.position.y = 1.2;
  const haste = new Mesh(new BoxGeometry(0.15, 1.1, 0.15), new MeshStandardMaterial({ color: "#2a1a14" }));
  haste.position.y = 0.55;
  const luz = new PointLight("#ff7a3a", 90, 16);
  luz.position.y = 1.6;
  tocha.add(brasa, haste, luz);
  tocha.position.set(x, y, z);
  return tocha;
}
