import type { BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { sculptBody } from "./body";
import { sculptAntennae, sculptLegs } from "./limbs";
import { sculptShovel } from "./shovel";

/*
 * The Scarlet Scarab: a beetle the size of a cart, with the iridescent carapace of the Storm. In front of
 * the head, the polished shovel it pushes with: it reflects shots. When it shoves, it half opens its wings
 * and shows the glow inside. Without the shovel it is wounded: the carapace cracks and lights up, and it
 * starts to bite.
 */

export const sculptScarab = (): BufferGeometry => mergeGeometries([...sculptBody(), ...sculptLegs(), ...sculptAntennae()]);

/** In a mesh of its own: it can break and fall by itself. */
export const sculptLooseShovel = (): BufferGeometry => mergeGeometries(sculptShovel());
