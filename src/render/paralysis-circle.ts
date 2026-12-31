import { InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, type Scene, ShaderMaterial } from "three";
import { MIND_DAGGER } from "../formulas/mind-dagger";
import type { ReadonlyWorld } from "../world/world";
import { createTracker } from "./tracker";

const MAX = 128;
/** How far the circle goes beyond the body, in tiles. */
const MARGIN = 0.55;
/** Just above the floor. */
const HEIGHT = 0.045;
/** Seconds the circle takes to show up and to fade. */
const ENTER_TIME = 0.1;
const LEAVE_TIME = 0.14;

const VERTEX = `
  attribute vec2 aCircle; varying vec2 vPoint; varying vec2 vCircle;
  void main() {
    vPoint = uv * 2. - 1.; vCircle = aCircle;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
  }`;

/** A dark disc with a ring that empties like a clock, and runes that go out along with it. */
const FRAGMENT = `
  uniform float uTime; varying vec2 vPoint; varying vec2 vCircle;
  const vec3 DARK = vec3(.075, .015, .16), VIOLET = vec3(.714, .365, .965), LIGHT = vec3(1., .93, 1.);
  const float RING = .86, RUNE = .66, RUNES = 12., FULL_TURN = 6.2832;
  void main() {
    float r = length(vPoint), soft = fwidth(r) * 1.2;
    if (r > 1.) discard;
    float turn = atan(vPoint.x, -vPoint.y) / FULL_TURN + .5;
    float lit = step(turn, vCircle.x);
    float track = 1. - smoothstep(.09, .09 + soft, abs(r - RING));
    float ring = (1. - smoothstep(.055, .055 + soft, abs(r - RING))) * lit;
    float t = fract(turn * RUNES + uTime * .25) - .5;
    float rune = (1. - smoothstep(.03, .03 + soft, abs(r - RUNE - abs(t) * .16))) * step(abs(t), .3) * lit;
    float disc = 1. - smoothstep(RING, .95, r);
    vec3 color = mix(mix(DARK, VIOLET, ring), LIGHT, rune);
    float alpha = max(max(disc * .42, track * .75), max(ring, rune * .9)) * vCircle.y;
    if (alpha < .01) discard;
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }`;

interface Circle {
  x: number;
  z: number;
  radius: number;
  /** How much of the paralysis is left, from 1 to 0. */
  left: number;
  /** How visible it is, from 0 to 1. */
  visible: number;
}

/**
 * Draws a circle on the floor under whoever the Mind Dagger paralyzed, which empties until the release.
 * Whoever the blizzard froze already shows ice.
 */
export function createParalysisCircle(scene: Scene): (world: ReadonlyWorld, dt: number) => void {
  const clock = { value: 0 };
  const geometry = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const state = new InstancedBufferAttribute(new Float32Array(MAX * 2), 2);
  geometry.setAttribute("aCircle", state);
  const material = new ShaderMaterial({
    uniforms: { uTime: clock }, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
  });
  const mesh = new InstancedMesh(geometry, material, MAX);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.count = 0;
  scene.add(mesh);

  const tracker = createTracker<Circle>();
  const matrix = new Matrix4();
  let leaving: Circle[] = [];

  function draw({ x, z, radius, left, visible }: Circle): void {
    if (mesh.count >= MAX) return;
    mesh.setMatrixAt(mesh.count, matrix.makeScale(radius, 1, radius).setPosition(x, HEIGHT, z));
    state.setXY(mesh.count, left, visible);
    mesh.count += 1;
  }

  return (world, dt) => {
    clock.value += dt;
    mesh.count = 0;
    for (const entity of world.with("paralyzed", "position", "radius")) {
      const { paralyzed, position, radius, cold } = entity;
      if (cold) continue;
      const circle = tracker.follow(entity, () => ({ x: 0, z: 0, radius: radius + MARGIN, left: 1, visible: 0 }));
      circle.x = position.x;
      circle.z = position.z;
      circle.left = paralyzed.remaining / MIND_DAGGER.paralysis;
      circle.visible = Math.min(1, circle.visible + dt / ENTER_TIME);
      draw(circle);
    }
    tracker.endFrame((circle) => leaving.push(circle));
    for (const circle of leaving) {
      circle.visible -= dt / LEAVE_TIME;
      if (circle.visible > 0) draw(circle);
    }
    leaving = leaving.filter(({ visible }) => visible > 0);
    if (mesh.count > 0) mesh.instanceMatrix.needsUpdate = state.needsUpdate = true;
  };
}
