import type { BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { sculptArms } from "./arms";
import { sculptCloak } from "./cloak";
import { sculptHead } from "./head";
import { sculptRings } from "./rings";
import { sculptTorso } from "./torso";

/*
 * The Lord of the Instant: a lekael, master of an area of the Storm, who rules time. It floats high, with an
 * insect face, lit compound eyes and a crown of horns swept back. In the chest, a glass hourglass where red
 * sand runs. Two scythes above, two thin hands cradling the hourglass, a cloak of scarlet cloud tatters and,
 * around it, three rings that spin.
 */

export const sculptLord = (): BufferGeometry => mergeGeometries([...sculptTorso(), ...sculptHead(), ...sculptArms(), ...sculptCloak(), ...sculptRings()]);
