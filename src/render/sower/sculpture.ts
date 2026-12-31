import type { BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mark } from "../creatures/sculpt";
import { sculptChimney } from "./chimney";
import { sculptEyes, sculptFilaments, sculptPlates, sculptSac } from "./sac";

/*
 * The Sower: a floating sac of flesh, full of the red matter of the Storm. A bone chimney comes out of its
 * back, from which it spits blobs that fall in an arc and rot the floor. Below, it drags a curtain of
 * filaments. It has no legs.
 */

export function sculptSower(): BufferGeometry {
  const still = [sculptSac(), ...sculptPlates(), ...sculptChimney()].map(holdStill);
  return mergeGeometries([...still, ...sculptFilaments(), ...sculptEyes().map(holdStill)]);
}

/** Only the filaments ripple. */
const holdStill = (geometry: BufferGeometry): BufferGeometry => mark(geometry, "aWave", () => 0);
