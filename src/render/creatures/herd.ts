import { type BufferGeometry, InstancedBufferAttribute, InstancedMesh, type Material, Matrix4, Quaternion, type Scene, Vector3 } from "three";
import type { GameEvent } from "../../componentes/components";
import type { ReadonlyWorld } from "../../mundo/world";
import { createTracker } from "../tracker";

/** What every creature on the screen has. */
export interface Creature {
  x: number;
  z: number;
  /** Where it is facing, in radians. */
  heading: number;
  /** From 0 (alive) to 1 (gone). */
  death: number;
}

/** One of the meshes a creature is made of. */
export interface Model {
  geometry: BufferGeometry;
  material: Material;
  shadow: Material;
  receivesShadow?: boolean;
  order?: number;
}

interface Settings<C extends Creature, Name extends string> {
  scene: Scene;
  models: Model[];
  /** Alive and dying, on the screen at the same time. */
  max: number;
  /** Seconds from dying to being gone. */
  deathTime: number;
  size?: number | ((creature: C) => number);
  /** What the shader receives for each creature, and how many numbers it has. */
  attributes: Record<Name, number>;
  write: (index: number, creature: C, attributes: Record<Name, InstancedBufferAttribute>, dt: number) => void;
  /** How whoever left the game starts to die; undefined for whoever just vanishes. */
  fall: (creature: C, someDied: boolean) => C | undefined;
}

const UP = new Vector3(0, 1, 0);

/** Draws many equal creatures at once, and keeps drawing whoever died until it is gone. */
export function createHerd<C extends Creature, Name extends string>({ scene, models, max, deathTime, size = 1, attributes, write, fall }: Settings<C, Name>) {
  const buffers = {} as Record<Name, InstancedBufferAttribute>;
  for (const name in attributes) {
    buffers[name] = new InstancedBufferAttribute(new Float32Array(max * attributes[name]), attributes[name]);
    for (const { geometry } of models) geometry.setAttribute(name, buffers[name]);
  }
  const meshes = models.map((model) => createMesh(model, max));
  scene.add(...meshes);

  const uploads = [...Object.values<InstancedBufferAttribute>(buffers), ...meshes.map((mesh) => mesh.instanceMatrix)];
  const tracker = createTracker<C>();
  const matrix = new Matrix4();
  const spot = new Vector3();
  const rotation = new Quaternion();
  const scale = new Vector3();
  let dying: C[] = [];
  let count = 0;

  function draw(creature: C, dt: number): void {
    scale.setScalar(typeof size === "number" ? size : size(creature));
    matrix.compose(spot.set(creature.x, 0, creature.z), rotation.setFromAxisAngle(UP, creature.heading), scale);
    for (const mesh of meshes) mesh.setMatrixAt(count, matrix);
    write(count, creature, buffers, dt);
    count += 1;
  }

  return {
    follow: tracker.follow,
    draw,
    isFull: () => count >= max,
    /** Whoever is dying vanishes at once. */
    clearDying() {
      dying = [];
    },
    /** Ends the frame. Only whoever really died falls: when the match restarts, all vanish at once. */
    endFrame(someDied: boolean, dt: number): number {
      tracker.endFrame((creature) => {
        const fallen = fall(creature, someDied);
        if (!fallen) return;
        if (someDied) dying.push(fallen);
        else dying = [];
      });
      for (const creature of dying) creature.death += dt / deathTime;
      dying = dying.filter(({ death }) => death < 1);
      for (const creature of dying) if (count < max) draw(creature, dt);

      const drawn = count;
      for (const mesh of meshes) mesh.count = drawn;
      if (drawn > 0) for (const upload of uploads) upload.needsUpdate = true;
      count = 0;
      return drawn;
    },
  };
}

function createMesh({ geometry, material, shadow, receivesShadow = true, order = 0 }: Model, max: number): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, max);
  mesh.customDepthMaterial = shadow;
  mesh.castShadow = true;
  mesh.receiveShadow = receivesShadow;
  mesh.renderOrder = order;
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

/** Whether an enemy of this appearance died in this frame. */
export function hasDied(world: ReadonlyWorld, who: GameEvent["who"]): boolean {
  for (const { event } of world.with("event")) if (event.kind === "death" && event.who === who) return true;
  return false;
}
