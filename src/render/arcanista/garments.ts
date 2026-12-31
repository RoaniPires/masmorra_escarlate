import * as T from "three";
import type { paintCape } from "./cloth-art";
import { createCloth, createPart, LINING, type Kit } from "./kit";
import type { Motion } from "./motion";
import { smooth } from "../math";

type CapeArt = ReturnType<typeof paintCape>;

/** How far the thigh on that side is in front (positive) or behind: it pushes the skirt. */
function push({ stride, tread }: Motion, side: number): number {
  const f = Math.sin(stride) * tread;
  return Math.max(0, side > 0 ? -f : f) * Math.min(1, Math.abs(side) * 2 + 0.3);
}

/** The skirt: open in front, pleated, longer in the back. */
export function createSkirt({ createMaterial }: Kit, motion: Motion, body: T.Group, capeArt: CapeArt) {
  const material = createMaterial("cloth", "#ffffff", { map: capeArt.color, side: T.DoubleSide, alphaTest: 0.5 }, "#8c7f9e");
  const skirt = createCloth(48, 9, (u, v, p) => {
    const { time: t, stride, walk, flight, capeLift, sideLag } = motion;
    const a = 0.42 + u * (Math.PI * 2 - 0.84), back = (1 - Math.cos(a)) / 2, pleat = Math.sin(u * 58) * 0.055 * v;
    const r = (0.125 + 0.17 * v ** 0.8) * (1 + pleat) + Math.sin(t * 3 + u * 9 + stride) * (0.012 + 0.02 * walk) * v;
    p.set(Math.sin(a) * r + sideLag * v * 0.09, 0.05 - v * (0.36 + 0.15 * back), Math.cos(a) * r * 0.92 - v * v * (0.05 * capeLift + 0.035 * Math.sin(stride * 2 - v * 2.5) * walk + 0.1 * flight) + push(motion, Math.sin(a)) * v * (Math.cos(a) > 0 ? 0.24 : 0.1));
    // Sitting on the staff, the front of the skirt follows the thighs.
    const lap = flight * Math.max(0, Math.cos(a) + 0.35) * v;
    p.z += lap * 0.3;
    p.y += lap * 0.26;
  }, () => 0.03 - body.position.y - 0.4 * motion.flight);
  const mesh = createPart(skirt.g, material);
  mesh.frustumCulled = false;
  body.add(mesh);
  return skirt;
}

/**
 * The cape: attached to the shoulders, with the arcane star on the back. It is what shows the most from above.
 */
export function createCape({ createMaterial }: Kit, motion: Motion, body: T.Group, torso: T.Group, capeArt: CapeArt) {
  const material = createMaterial("cloth", "#ffffff", { map: capeArt.color, emissive: "#ffffff", emissiveMap: capeArt.light, emissiveIntensity: 0.9, side: T.DoubleSide, alphaTest: 0.5 }, LINING);
  const cape = createCloth(44, 20, (u, v, p) => {
    const { time: t, stride, walk, flight, gust, capeLift, sideLag } = motion;
    const w = u * 2 - 1, a = Math.PI + w * (1.5 - 0.25 * v), loose = v * v;
    const r = 0.155 + 0.05 * smooth(0, 0.12, v) + 0.24 * v + 0.05 * v * Math.sin(w * 11 + Math.sin(w * 4)) + 0.03 * v * Math.sin(t * 2.2 - v * 4 + w * 3);
    // The wave starts at the shoulders and travels to the hem; the flight comes from the spring, so the
    // cape rises and falls late.
    const wave = (Math.sin(stride * 2 - v * 5) * 0.045 + Math.sin(stride - v * 3.5 + w * 2.5) * 0.055) * v * walk, side = Math.sin(stride - v * 4) * 0.07 * v * walk;
    p.set(Math.sin(a) * r * (1 + (0.12 * walk + 0.1 * flight) * v) + sideLag * loose * 0.42 + side, 0.375 - 0.03 * Math.abs(w) - v * 0.94 + loose * 0.3 * Math.max(0, capeLift) + wave, Math.cos(a) * r * 0.9 - loose * (0.06 + 0.4 * capeLift + 0.12 * gust));
  }, () => 0.03 - body.position.y - 0.4 * motion.flight);
  const mesh = createPart(cape.g, material);
  mesh.frustumCulled = false;
  torso.add(mesh);
  return cape;
}
