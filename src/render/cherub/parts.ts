import { hex } from "../creatures/sculpt";

/** Each part has a number, so that the graphics card knows how to move it. */
export const PART = { skull: 0, jaw: 1, throat: 2, leftWing: 3, rightWing: 4, leftHindWing: 5, rightHindWing: 6, ribbon: 7 };

/** Radius of the head, in tiles. */
export const RADIUS = 0.32;
/** Angle, from the top of the head, at which the mouth cuts the sphere. */
export const MOUTH_ANGLE = 1.95;
/** Height of the mouth: the hinge of the jaw is there. */
export const MOUTH = RADIUS * Math.cos(MOUTH_ANGLE);

export const DARK_STONE = hex("#4a433c");
export const LIGHT_STONE = hex("#ddd3c4");
