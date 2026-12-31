import { type BufferGeometry, Color, DoubleSide, Group, type Material, MathUtils, Mesh, MeshPhysicalMaterial, type Scene, type Texture } from "three";
import { paintEye } from "./eye-texture";
import { sculptEyeball, sculptEyelid, sculptHorns, sculptLashes, sculptTentacles } from "./sculpture";
import { bendTentacles, createTentacleMotion, createTentacleShadow } from "./tentacles";

const SCALE = 1.4;
/** How far the head leans back, so that the eye faces the camera up above. */
export const TILT = -0.7;

const WHITE = new Color("#ffffff");
const EMBER = new Color("#ff2410");

export type Body = ReturnType<typeof createBody>;

/** The Guardian: a huge eye with eyelids and horns, on top of its tentacles. */
export function createBody(scene: Scene, environment: Texture) {
  const tentacles = createTentacleMotion();
  const base = { vertexColors: true, envMap: environment, envMapIntensity: 0.25 };
  const flesh = new MeshPhysicalMaterial({ ...base, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35, side: DoubleSide });
  const bone = new MeshPhysicalMaterial({ ...base, roughness: 0.55 });
  const tentacleFlesh = flesh.clone();
  bendTentacles(tentacleFlesh, tentacles);
  const eyeMaterial = new MeshPhysicalMaterial({
    ...paintEye(), emissive: "#ffffff", color: "#b5a69c", roughness: 0.22,
    clearcoat: 1, clearcoatRoughness: 0.05, envMap: environment, envMapIntensity: 0.4,
  });

  const eye = createMesh(sculptEyeball(), eyeMaterial);
  const upperLid = new Group().add(createMesh(sculptEyelid(1), flesh), createMesh(sculptLashes(1), bone));
  const lowerLid = new Group().add(createMesh(sculptEyelid(-1), flesh), createMesh(sculptLashes(-1), bone));
  const head = new Group().add(eye, upperLid, lowerLid, createMesh(sculptHorns(), bone));
  head.rotation.x = TILT;
  const arms = createMesh(sculptTentacles(), tentacleFlesh);
  arms.customDepthMaterial = createTentacleShadow(tentacles);
  // In the arrival they are far from where the piece was sculpted.
  arms.frustumCulled = false;
  const group = new Group().add(head, arms);
  group.scale.setScalar(SCALE);
  group.visible = false;
  scene.add(group);

  return {
    group, head, eye, tentacles,
    /** From 0 (calm) to 1 (furious): the eye turns to ember, and everything pulses and shakes. */
    fury: 0,
    /** 0 closes the eyelids, 1 is normal, and above that they open wide. */
    openEyelids(amount: number): void {
      upperLid.rotation.x = -0.6 * amount;
      lowerLid.rotation.x = 0.42 * amount;
    },
    /** Lights up the eye and, with "white", the skin. */
    lightUp(glow: number, white: number, now: number): void {
      eyeMaterial.emissiveIntensity = glow;
      eyeMaterial.emissive.lerpColors(WHITE, EMBER, this.fury * 0.8);
      const pulse = this.fury * (0.5 + 0.5 * Math.sin(now * 9)) * 0.22;
      for (const material of [flesh, bone, tentacleFlesh]) material.emissive.setRGB(white + pulse, white + pulse * 0.06, white);
    },
    /** Turns the eye little by little. */
    turnEye(x: number, y: number, speedX: number, speedY: number, dt: number): void {
      eye.rotation.x = MathUtils.damp(eye.rotation.x, x, speedX, dt);
      eye.rotation.y = MathUtils.damp(eye.rotation.y, y, speedY, dt);
    },
    /** Stretches the head upwards without changing its volume; below 1, squashes it. */
    stretch(amount: number): void {
      head.scale.set(1 / Math.sqrt(amount), amount, 1 / Math.sqrt(amount));
    },
  };
}

function createMesh(geometry: BufferGeometry, material: Material): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
