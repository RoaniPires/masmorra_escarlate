import type { BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { sculptBronze, sculptHandles } from "./bronze";
import { sculptEyes, sculptFlesh, sculptTongues } from "./flesh";

/** The whole Bell in a single piece. */
export function sculptBell(): BufferGeometry {
  return mergeGeometries([sculptBronze(), ...sculptHandles(), sculptFlesh(), ...sculptEyes(), ...sculptTongues()]);
}
