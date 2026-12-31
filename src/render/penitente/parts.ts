import { type BufferGeometry, Vector3 } from "three";
import { hex, solid, tint } from "../creatures/sculpt";

/** Each part has a number, so that the graphics card knows how to move it. */
export const PART = {
  robe: 0, hood: 1, leftMask: 2, rightMask: 3, bigArm: 4, eye: 5, halo: 6, thinArm: 7,
  cape: 8, stole: 9, shoulder: 10, slash1: 11, slash2: 12, slash3: 13,
};

export const DARK_CLOTH = hex("#0a0407");
export const LIGHT_CLOTH = hex("#380b14");
export const SHELL = hex("#120709");
export const LIGHT_SHELL = hex("#5a1420");
export const BONE = hex("#e2cfae");
export const UP = new Vector3(0, 1, 0);

export const tintBone = (geometry: BufferGeometry, part: number): BufferGeometry => tint(geometry, part, solid("#e2cfae"));
