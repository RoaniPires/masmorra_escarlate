import { DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, Vector3, Color, type Scene } from "three";
import type { Weapon } from "../../components/components";
import { MIND_DAGGER } from "../../formulas/mind-dagger";
import type { Spot } from "./rune-circle";
import { type Shot, type Particles } from "./particles";
import { createTracker } from "../tracker";
import { randomBetween } from "../math";

/*
 * The Arcane Crown: the attack when there are too many shots to draw one by one. A rune circle spins
 * around the arcanist, and each shot becomes a thin streak of light that comes out of one of its jewels.
 * Only the drawing changes: the shots are the same, with the same damage and the same targets.
 */

/** How many shots in the air, on average, are enough to clutter the screen. */
const LIMIT = 9;
/** How far a shot usually flies before it hits, and the speed of the star. */
const FLIGHT_DISTANCE = 5;
const STAR_SPEED = 16;

/** Says whether the attack already fires too many shots to draw each one. */
export function needsCrown(weapon: Pick<Weapon, "shots" | "interval" | "dagger" | "bounces">): boolean {
  const bounces = (weapon.bounces ?? 0) + (weapon.dagger ? MIND_DAGGER.bounces : 0);
  const flying = FLIGHT_DISTANCE / (weapon.dagger ? MIND_DAGGER.speed : STAR_SPEED);
  return (weapon.shots / weapon.interval) * (1 + bounces) * flying >= LIMIT;
}

const HEIGHT = 0.9;
const MAX = 160;
/** Two streaks almost in the same place become a single one, and so do two hits close together. */
const NEAR = 0.45;
const HIT_COOLDOWN = 0.12;
/**
 * Only a shot born within this distance of the arcanist comes out of the crown; one that bounces comes out
 * of the enemy.
 */
const CROWN_REACH = 1.6;
/** Seconds the streak takes to leave its jewel and join the path of the shot. */
const EXIT_TIME = 0.16;

/** Where the camera looks from: the streaks face it even when they rise or fall. */
const VIEW_DIRECTION = new Vector3(0, 13, 9).normalize();

/** The color of the streak for each Heavy Strike card, for the star and for the dagger: the edge and the core. */
const STAR_COLORS = [["#12a8e0", "#eafdff"], ["#3355ff", "#e6ebff"], ["#7a1cff", "#f0ddff"], ["#c01cf0", "#ffd9ff"], ["#f01cc8", "#ffd6f8"]] as const;
const DAGGER_COLORS = [["#8a3cff", "#fbeaff"], ["#a030ff", "#fbe0ff"], ["#c428f0", "#ffd9fa"], ["#e81cc8", "#ffc8f4"], ["#ff1fa0", "#ffd0ee"]] as const;

const STREAK_VERTEX = `attribute vec3 aEdge, aCore; varying vec3 vEdge, vCore; varying vec2 vUv;
  void main() { vUv = uv; vEdge = aEdge; vCore = aCore; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`;
const STREAK_FRAGMENT = `varying vec3 vEdge, vCore; varying vec2 vUv;
  void main() {
    // Long drop: round tip in front, tail that narrows and vanishes.
    float x = vUv.x, y = abs(vUv.y - .5) * 2.;
    float width = pow(x, .8) * sqrt(clamp((1. - x) * 9., 0., 1.));
    float d = y / max(width, .001);
    float a = (1. - smoothstep(.75, 1., d)) * smoothstep(0., .55, x);
    if (a < .01) discard;
    gl_FragColor = vec4(mix(vCore, vEdge, smoothstep(.2, .6, d)), a);
    #include <colorspace_fragment>
  }`;

/** "d" is the shot where it was last seen: the hit bursts there. "offset" goes from the shot to the jewel the streak came out of; "x", "y" and "z", where it was last drawn. */
interface Streak { d: Shot; age: number; offset: Spot; x: number; y: number; z: number; heading: Vector3; travelled: number }

export function createCrown(scene: Scene, glow: Particles) {
  let spots: readonly Spot[] = [];
  const eX = new Vector3(), eY = new Vector3(), eZ = new Vector3();
  const geometry = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const edge = new InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  const core = new InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  geometry.setAttribute("aEdge", edge);
  geometry.setAttribute("aCore", core);
  // Normal blending, not added light: many streaks together do not become a white blur.
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: STREAK_VERTEX,
    fragmentShader: STREAK_FRAGMENT,
  });
  const streaks = new InstancedMesh(geometry, material, MAX);
  streaks.frustumCulled = false;
  streaks.count = 0;
  streaks.renderOrder = 3;
  scene.add(streaks);

  const flying = createTracker<Streak>();
  const crownCenter = { x: 0, z: 0 };
  let hits: { x: number; z: number; t: number }[] = [];
  const m4 = new Matrix4(), pos = new Vector3(), scale = new Vector3(), color = new Color();

  function hit({ x, z, vx, vz }: Shot, edgeColor: string) {
    if (hits.some((a) => Math.hypot(a.x - x, a.z - z) < NEAR * 1.6)) return;
    hits.push({ x, z, t: 0 });
    const heading = Math.atan2(vz, vx);
    glow.release({ x, y: HEIGHT, z, life: 0.16, size: [1.5, 0.5], color: ["#ffffff", edgeColor], alpha: [0.75, 0], shape: 1, spin: randomBetween(0, 3) });
    glow.release({ x, y: HEIGHT, z, life: 0.22, size: [0.3, 1.1], color: [edgeColor, edgeColor], alpha: [0.6, 0], shape: 2 });
    for (let i = 0; i < 3; i++) {
      const a = heading + randomBetween(-0.9, 0.9), v = randomBetween(3, 5);
      glow.release({ x, y: HEIGHT, z, vx: Math.cos(a) * v, vy: randomBetween(0.5, 2), vz: Math.sin(a) * v, gravity: -6, life: 0.28, size: [0.22, 0.03], color: ["#ffffff", edgeColor], alpha: [0.9, 0], shape: 1 });
    }
  }

  /** From the newborn shot to its nearest jewel, which flashes when firing. */
  function leaveCrown({ x, z }: Shot, edgeColor: string): Spot {
    const [first] = spots;
    if (!first || Math.hypot(x - crownCenter.x, z - crownCenter.z) > CROWN_REACH) return { x: 0, y: 0, z: 0 };
    const distance = (p: Spot) => Math.hypot(p.x - x, p.z - z);
    const jewel = spots.reduce((nearest, other) => (distance(other) < distance(nearest) ? other : nearest), first);
    glow.release({ ...jewel, life: 0.1, size: [0.45, 0.2], color: ["#ffffff", edgeColor], alpha: [0.3, 0], shape: 1 });
    return { x: jewel.x - x, y: jewel.y - HEIGHT, z: jewel.z - z };
  }

  function leaveJewel(d: Shot, edgeColor: string): Streak {
    const offset = leaveCrown(d, edgeColor);
    return { d, age: 0, offset, x: d.x + offset.x, y: HEIGHT + offset.y, z: d.z + offset.z, heading: new Vector3(d.vx, 0, d.vz).normalize(), travelled: 0 };
  }

  /** The streak leaves the jewel and gradually joins the path of the shot. */
  function advance(v: Streak, d: Shot, dt: number): void {
    v.d = d;
    v.age += dt;
    const rest = Math.max(0, 1 - v.age / EXIT_TIME) ** 2;
    const x = d.x + v.offset.x * rest, y = HEIGHT + v.offset.y * rest, z = d.z + v.offset.z * rest;
    const step = Math.hypot(x - v.x, y - v.y, z - v.z);
    if (step > 0.02) v.heading.set(x - v.x, y - v.y, z - v.z).normalize();
    v.x = x;
    v.y = y;
    v.z = z;
    v.travelled += step;
  }

  /** Lays the streak along its path, facing the camera. */
  function place(v: Streak, strength: number): Matrix4 {
    // The tail does not go behind where the streak was born.
    const length = Math.min(1.5, Math.max(0.12, v.travelled));
    pos.set(v.x, v.y, v.z).addScaledVector(v.heading, -length * 0.5);
    eX.copy(v.heading);
    eZ.crossVectors(eX, VIEW_DIRECTION).normalize();
    eY.crossVectors(eZ, eX);
    return m4.makeBasis(eX, eY, eZ).scale(scale.set(length, 1, 0.2 + strength * 0.035)).setPosition(pos);
  }

  return {
    /** Where the next streaks come out of: the jewels of the circle, in this frame. */
    moveTo(center: { x: number; z: number }, newSpots: readonly Spot[]) {
      crownCenter.x = center.x;
      crownCenter.z = center.z;
      spots = newSpots;
    },
    /** Draws each shot as a streak. With an empty list, it only clears what is left, without bursting. */
    drawStreaks(list: readonly Shot[], dagger: boolean, dt: number, silent: boolean) {
      hits = hits.filter((a) => (a.t += dt) < HIT_COOLDOWN);
      const colors = dagger ? DAGGER_COLORS : STAR_COLORS;
      const drawn: { x: number; z: number; vx: number; vz: number }[] = [];
      for (const d of list) {
        const edgeColor = (colors[d.strength] ?? colors[0])[0];
        const v = flying.follow(d.id, () => leaveJewel(d, edgeColor));
        advance(v, d, dt);
        const { x, z } = v;
        const n = Math.hypot(d.vx, d.vz) || 1;
        // Merges the streaks that go side by side in the same direction.
        if (drawn.some((p) => Math.hypot(p.x - x, p.z - z) < NEAR && p.vx * d.vx + p.vz * d.vz > 0.85 * n * n)) continue;
        if (drawn.length >= MAX) continue;
        const i = drawn.length;
        drawn.push({ x, z, vx: d.vx, vz: d.vz });
        streaks.setMatrixAt(i, place(v, d.strength));
        const [, coreColor] = colors[d.strength] ?? colors[0];
        color.set(edgeColor).toArray(edge.array, i * 3);
        color.set(coreColor).toArray(core.array, i * 3);
      }
      flying.endFrame(({ d }) => { if (!silent) hit(d, (colors[d.strength] ?? colors[0])[0]); });
      streaks.count = drawn.length;
      streaks.instanceMatrix.needsUpdate = edge.needsUpdate = core.needsUpdate = true;
    },
  };
}
