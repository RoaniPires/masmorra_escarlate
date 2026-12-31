import type { BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { sculptEye, sculptYoung } from "./insides";
import { sculptArms, sculptBell, sculptTentacles } from "./jelly";

/*
 * The Scarlet Jellyfish (the model): it floats over the arena as if the rain of the Storm had come to
 * life. The bell is translucent, with glowing canals; inside, a single eye surrounded by six young. Below,
 * frilled arms and twenty tentacles with lights that run to the tip. When it dies, it goes through
 * mitosis: it stretches, narrows in the middle and becomes two smaller ones.
 */

export const sculptJelly = (): BufferGeometry => mergeGeometries([sculptBell(), ...sculptTentacles(), ...sculptArms()]);

export const sculptInsides = (): BufferGeometry => mergeGeometries([sculptEye(), ...sculptYoung()]);
