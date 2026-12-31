import { Color, Euler, InstancedMesh, Matrix4, MeshStandardMaterial, TetrahedronGeometry, type Scene, Vector3 } from "three";
import type { ReadonlyWorld } from "../world/world";
import { LOOKS } from "./looks";

const MAX = 300;
const GRAVITY = 14;
const DURATION = 0.75;

/** A handful of pieces to scatter from a point. */
export interface Burst {
  x: number;
  y: number;
  z: number;
  color: string;
  count: number;
  /** Speed of the pieces. */
  strength: number;
  size: number;
}

export interface Shards {
  draw: (world: ReadonlyWorld, dt: number) => void;
  release: (burst: Burst) => void;
}

interface Shard {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  remaining: number;
  size: number;
  color: Color;
}

/** Pieces that fly when someone dies. The boss handles its own. */
export function createShards(scene: Scene): Shards {
  const mesh = new InstancedMesh(new TetrahedronGeometry(0.26), new MeshStandardMaterial({ flatShading: true }), MAX);
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);

  const pieces: Shard[] = [];
  const matrix = new Matrix4();
  const spin = new Euler();
  const scale = new Vector3();

  const release = (burst: Burst) => {
    pieces.push(...scatter(burst));
  };

  const draw: Shards["draw"] = (world, dt) => {
    for (const { event, position } of world.with("event", "position")) {
      const who = event.kind === "death" ? event.who : event.kind === "gameOver" ? "hero" : undefined;
      if (!who || who === "boss") continue;
      const { size, color } = LOOKS[who];
      release({ ...position, y: size / 2, color, count: Math.round(6 + size * 8), strength: 4, size: 1 });
    }

    let kept = 0;
    for (const p of pieces) {
      p.remaining -= dt;
      if (p.remaining <= 0) continue;
      p.vy -= GRAVITY * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.1, p.y + p.vy * dt);
      p.z += p.vz * dt;
      pieces[kept++] = p;
    }
    pieces.length = kept;
    if (kept > MAX) pieces.splice(0, kept - MAX);

    for (const [i, p] of pieces.entries()) {
      const size = Math.min(1, p.remaining / DURATION) * p.size;
      matrix.makeRotationFromEuler(spin.set(p.remaining * 9 + i, p.remaining * 7 + i, 0)).scale(scale.setScalar(size)).setPosition(p.x, p.y, p.z);
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, p.color);
    }
    mesh.count = pieces.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  return { draw, release };
}

function scatter({ x, y, z, color, count, strength, size }: Burst): Shard[] {
  return Array.from({ length: count }, () => {
    const angle = Math.random() * Math.PI * 2;
    const speed = strength * (0.5 + Math.random());
    return {
      x,
      y,
      z,
      vx: Math.cos(angle) * speed,
      vy: strength * (0.5 + Math.random()),
      vz: Math.sin(angle) * speed,
      remaining: DURATION * (0.6 + Math.random() * 0.4) * (size > 1 ? 1.5 : 1),
      size: size * (0.6 + Math.random() * 0.6),
      color: new Color(color),
    };
  });
}
