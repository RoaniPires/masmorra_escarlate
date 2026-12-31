import type { BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createRandom } from "../noise";
import { sculptArm } from "./arms";
import { sculptHood, sculptStole, sew } from "./clothes";
import { sculptEye, sculptMask } from "./mask";
import { sculptHalo, sculptShoulder, sculptSlash } from "./ornaments";
import { PART } from "./parts";

/** The Penitent is taller than wide. The motion file undoes and redoes this measure. */
export const STRETCH = 1.16;

/** The whole Penitent in a single piece. */
export function sculptPenitent(): BufferGeometry {
  const random = createRandom(5);
  const whole = mergeGeometries([
    sew({
      part: PART.robe, columns: 44, rows: 8, bottom: 0.02, top: 1.56, train: 0.42,
      profile: [[0, 0.44], [0.25, 0.4], [0.55, 0.32], [0.75, 0.28], [0.9, 0.31], [1, 0.14]],
    }),
    sew({
      part: PART.cape, columns: 34, rows: 4, bottom: 0.62, top: 1.58, train: 0.2,
      profile: [[0, 0.46], [0.45, 0.43], [0.8, 0.35], [1, 0.17]],
    }),
    sculptHood(),
    sculptEye(),
    ...sculptMask(-1),
    ...sculptMask(1),
    sculptStole(-1, 0.98),
    sculptStole(1, 0.74),
    // Three arms: a big one on one side and two thin ones on the other.
    ...sculptArm(PART.bigArm, [[-0.2, 1.36, 0.08], [-0.6, 1.66, -0.02], [-0.84, 1.2, 0.3], [-0.76, 0.8, 0.66], [-0.46, 0.46, 1.05]], 0.085),
    ...sculptArm(PART.thinArm, [[0.2, 1.36, 0.08], [0.55, 1.5, 0.1], [0.68, 1.12, 0.38], [0.52, 0.92, 0.76]], 0.052),
    ...sculptArm(PART.thinArm, [[0.18, 1.2, 0.1], [0.5, 1.14, 0.16], [0.6, 0.8, 0.38], [0.4, 0.58, 0.66]], 0.044),
    ...sculptShoulder(random),
    ...sculptHalo(random),
    sculptSlash(PART.slash1, 0.5),
    sculptSlash(PART.slash2, -0.55),
    sculptSlash(PART.slash3, 0),
  ]);
  return whole.scale(1, STRETCH, 1);
}
