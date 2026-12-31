import { BoxGeometry, Group, Mesh, MeshStandardMaterial, PointLight } from "three";
import { ARENA_HALF_SIZE } from "../calculo/arena";
import { WALL_HEIGHT } from "./paredes/plan";

/** Floor, walls and a torch on top of each corner: the only real lights of the arena. */
export function buildArena(floor: Mesh, walls: Group): Group {
  const arena = new Group();
  arena.add(floor, walls);
  const edge = ARENA_HALF_SIZE + 0.5;
  for (const x of [-edge, edge]) for (const z of [-edge, edge]) arena.add(buildTorch(x, WALL_HEIGHT, z));
  return arena;
}

function buildTorch(x: number, y: number, z: number): Group {
  const torch = new Group();
  const ember = new Mesh(
    new BoxGeometry(0.35, 0.35, 0.35),
    new MeshStandardMaterial({ color: "#ff9a4a", emissive: "#ff6a1f", emissiveIntensity: 2 }),
  );
  ember.position.y = 1.2;
  const shaft = new Mesh(new BoxGeometry(0.15, 1.1, 0.15), new MeshStandardMaterial({ color: "#2a1a14" }));
  shaft.position.y = 0.55;
  const light = new PointLight("#ff7a3a", 90, 16);
  light.position.y = 1.6;
  torch.add(ember, shaft, light);
  torch.position.set(x, y, z);
  return torch;
}
