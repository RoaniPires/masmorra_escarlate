import { BoxGeometry, Group, Mesh, MeshStandardMaterial, PointLight } from "three";
import { ARENA_HALF_SIZE } from "../calculo/arena";
import { ALTURA } from "./paredes/plano";

/** Chão, paredes e uma tocha no alto de cada canto: as únicas luzes de verdade da arena. */
export function montarArena(chao: Mesh, paredes: Group): Group {
  const arena = new Group();
  arena.add(chao, paredes);
  const borda = ARENA_HALF_SIZE + 0.5;
  for (const x of [-borda, borda]) for (const z of [-borda, borda]) arena.add(montarTocha(x, ALTURA, z));
  return arena;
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
