import { type BufferGeometry, MathUtils, SphereGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { hex, tint } from "../creatures/sculpt";
import { sculptCurls, sculptHead, sculptTeeth } from "./head";
import { MOUTH_ANGLE, PART } from "./parts";
import { sculptRibbon, sculptWing } from "./wings";

const { clamp } = MathUtils;

/** The Cherub in two pieces: the opaque body and the translucent wings. */
export function sculptCherub(): { body: BufferGeometry; wings: BufferGeometry } {
  const throat = new SphereGeometry(0.255, 14, 8).translate(0, -0.06, 0.01);
  const body = mergeGeometries([
    sculptHead(0, MOUTH_ANGLE, PART.skull, 24),
    sculptHead(MOUTH_ANGLE, Math.PI - MOUTH_ANGLE, PART.jaw, 9),
    tint(throat, PART.throat, (p, color) => {
      color.lerpColors(hex("#1a0204"), hex("#7a0812"), clamp(p.z * 3, 0, 1));
      return clamp(p.z * 2, 0, 0.5);
    }),
    ...sculptCurls(),
    ...sculptTeeth(PART.skull, 1),
    ...sculptTeeth(PART.jaw, -1),
    sculptRibbon(),
  ]);
  const wings = mergeGeometries([
    sculptWing(PART.leftWing, -1, 0.72, 0.24, 0.22, 0.55),
    sculptWing(PART.rightWing, 1, 0.72, 0.24, 0.22, 0.55),
    sculptWing(PART.leftHindWing, -1, 0.52, 0.18, -0.18, 0.95),
    sculptWing(PART.rightHindWing, 1, 0.52, 0.18, -0.18, 0.95),
  ]);
  return { body, wings };
}
