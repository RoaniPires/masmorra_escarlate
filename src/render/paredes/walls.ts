import { BoxGeometry, BufferAttribute, type BufferGeometry, Color, CylinderGeometry, InstancedBufferAttribute, InstancedMesh, type Material, Matrix4, Group, MeshStandardMaterial, OctahedronGeometry, PlaneGeometry, Quaternion, SphereGeometry, type Texture, TorusGeometry, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Cleansing } from "../cleansing-shader";
import type { Torch, WallPlan } from "./plan";
import { clothMaterial, crystalMaterial, flameMaterial, grassMaterial, stoneMaterial, type WallUniforms, withCutaway } from "./wall-materials";

/*
 * The living walls, drawn from the plan. In the Storm, the stone is crimson, with pulsing veins and
 * dripping blood, and crystals sprout from the base; with each defeated boss the cleansing wave passes,
 * the crystals shrink until they vanish and the arena becomes an open-air ruin: pale stone, ivy hanging
 * from the top and grass at the foot of the walls. The light of the lit torches is painted on the floor
 * (floor.ts).
 */

const UP = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);

function tint(g: BufferGeometry, color: string) {
  if (g.getAttribute("uv")) g.deleteAttribute("uv");
  const c = new Color(color), n = g.getAttribute("position").count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute("color", new BufferAttribute(a, 3));
  return g.index ? g.toNonIndexed() : g;
}

function createBracket(lit: boolean) {
  return mergeGeometries([
    tint(new BoxGeometry(0.07, 0.07, 0.38).translate(0, 0, 0.19), "#1a1414"),
    tint(new BoxGeometry(0.05, 0.3, 0.05).rotateX(0.7).translate(0, -0.1, 0.12), "#1a1414"),
    tint(new CylinderGeometry(0.15, 0.08, 0.17, 8, 1, true).translate(0, 0.08, 0.38), "#231a18"),
    tint(new SphereGeometry(0.11, 8, 6).scale(1, 0.55, 1).translate(0, 0.14, 0.38), lit ? "#ff6a1a" : "#1c1514"),
  ]);
}

function instantiate(geometry: BufferGeometry, material: Material, matrices: Matrix4[]) {
  const mesh = new InstancedMesh(geometry, material, Math.max(1, matrices.length));
  matrices.forEach((m, i) => { mesh.setMatrixAt(i, m); });
  mesh.count = matrices.length;
  return mesh;
}

function createBlocks({ blocks }: WallPlan, u: WallUniforms, environment: Texture) {
  const mesh = instantiate(new RoundedBoxGeometry(1, 1, 1, 2, 0.06), stoneMaterial(u, environment), blocks.map((b) => b.m));
  mesh.geometry.setAttribute("aTone", new InstancedBufferAttribute(new Float32Array(blocks.map((b) => b.tone)), 1));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** The brackets, lit and unlit, and the flame of each lit torch. */
function createTorches({ torches }: WallPlan, u: WallUniforms, iron: Material) {
  const facing = ({ heading }: Torch) => new Quaternion().setFromAxisAngle(UP, heading);
  const brackets = [true, false].map((lit) =>
    instantiate(createBracket(lit), iron, torches.filter((t) => t.lit === lit).map((t) => new Matrix4().compose(t.pos, facing(t), ONE))));
  const flames = instantiate(new PlaneGeometry(0.7, 1.1).translate(0, 0.45, 0), flameMaterial(u.uTime), torches.filter((t) => t.lit).map((t) =>
    new Matrix4().setPosition(new Vector3(0, 0.18, 0.38).applyAxisAngle(UP, t.heading).add(t.pos))));
  flames.renderOrder = 5;
  return [...brackets, flames];
}

/** Chains and shackles. */
function createChains({ chains }: WallPlan, u: WallUniforms, environment: Texture) {
  const link = tint(new TorusGeometry(0.06, 0.017, 5, 10).scale(1, 1.25, 1), "#2a2524");
  const metal = new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.8, envMap: environment });
  return instantiate(link, withCutaway(metal, u, "link"), chains);
}

function createCrystals({ crystals }: WallPlan, u: WallUniforms, environment: Texture) {
  const mesh = instantiate(new OctahedronGeometry(0.5, 0).translate(0, 0.5, 0), crystalMaterial(u, environment), crystals);
  mesh.castShadow = true;
  return mesh;
}

function createGrass({ tufts }: WallPlan, cleansing: Cleansing) {
  const tuft = mergeGeometries([0, 1, 2].map((k) => new PlaneGeometry(0.5, 0.5).translate(0, 0.25, 0).rotateY((k * Math.PI) / 3)));
  return instantiate(tuft, grassMaterial(cleansing), tufts);
}

/** The banners, each with its own size, and the rod that holds each one. */
function createBanners({ banners }: WallPlan, u: WallUniforms, iron: Material) {
  const rod = tint(new CylinderGeometry(0.025, 0.025, 1.15, 6).rotateZ(Math.PI / 2), "#2a1c14");
  const rods = banners.map((banner) => {
    const pos = new Vector3(), q = new Quaternion(), size = new Vector3();
    banner.decompose(pos, q, size);
    return new Matrix4().compose(pos.setY(pos.y + 0.02), q, new Vector3(size.x, 1, 1));
  });
  return [instantiate(new PlaneGeometry(1, 1, 6, 16).translate(0, -0.5, 0), clothMaterial(u), banners), instantiate(rod, iron, rods)];
}

/** Everything on the walls. "focus" is where the hero is: the wall opens between them and the camera. */
export function createWalls(plan: WallPlan, cleansing: Cleansing, environment: Texture): { group: Group; focus: Vector3 } {
  const focus = new Vector3();
  const u: WallUniforms = { ...cleansing, uFocus: { value: focus } };
  const iron = withCutaway(new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.5, envMap: environment }), u, "iron");
  const group = new Group();
  group.add(
    createBlocks(plan, u, environment),
    ...createTorches(plan, u, iron),
    createChains(plan, u, environment),
    createCrystals(plan, u, environment),
    createGrass(plan, cleansing),
    ...createBanners(plan, u, iron),
  );
  return { group, focus };
}
