import * as T from "three";
import { V } from "./kit";
import type { Motion } from "./motion";
import type { Parts } from "./parts";

const IN_HAND = V(0, -0.16, 0), ONE = V(1, 1, 1), DOWN = V(0, -1, 0), LYING = new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2 - 0.3, 0, 0));

/** The flight: sitting sideways on the staff, as on a broom, legs bent together and the face turned forward. */
export function fly({ wholeBody, staff, legs, waist, neck, leftArm, leftElbow }: Parts, { time: t, flight, lean }: Motion): void {
  const v = flight, wave = (lag: number) => Math.sin(t * 1.8 - lag * 0.7);
  wholeBody.rotation.set((0.05 + 0.04 * Math.sin(t * 1.8 - 0.9)) * v, 1.1 * v, (lean * 0.3 + 0.05 * Math.sin(t * 0.9)) * v);
  wholeBody.position.set(0, 0.6, 0).applyEuler(wholeBody.rotation).multiplyScalar(-1);
  wholeBody.position.y += 0.6 + (0.3 + 0.055 * wave(0)) * v;
  staff.position.copy(IN_HAND);
  if (v < 0.001) return;
  const add = (g: T.Object3D, x: number, y = 0, z = 0) => {
    g.rotation.x += x * v;
    g.rotation.y += y * v;
    g.rotation.z += z * v;
  };
  for (const { thigh, shin, foot, side } of legs) {
    add(thigh, side > 0 ? -1.38 : -1.28, 0.06 * side, -0.05 * side);
    add(shin, side > 0 ? 0.98 + 0.12 * wave(1) : 1.2 + 0.12 * wave(2));
    add(foot, 0.75);
  }
  add(waist, 0.02, -0.4, 0.2 + 0.04 * wave(0.5));
  add(neck, 0.02, -0.52, -0.1);
  add(leftArm, 0.3, 0, 0.42 + 0.1 * wave(0));
  add(leftElbow, 0.1);
}

const staffMatrix = new T.Matrix4(), toHand = new T.Matrix4(), spot = V(0, 0, 0), size = V(1, 1, 1), turnRotation = new T.Quaternion();
/** Lays the staff under her, with the crystal forward, and the right hand holding it. */
export function rideStaff({ root, wholeBody, body, torso, rightArm, rightElbow, staff }: Parts, { flight }: Motion): void {
  const v = Math.min(1, flight);
  wholeBody.updateMatrix();
  spot.set(0, body.position.y - 0.055, 0.03).applyMatrix4(wholeBody.matrix);
  spot.z -= 0.02;
  staffMatrix.compose(spot, LYING, ONE);
  root.updateMatrixWorld(true);
  // The whole arm points to the staff, just in front of the hips.
  spot.set(0.012, 0.23, 0).applyMatrix4(staffMatrix);
  torso.worldToLocal(root.localToWorld(spot)).sub(rightArm.position).normalize();
  rightArm.quaternion.slerp(turnRotation.setFromUnitVectors(DOWN, spot), v);
  rightElbow.rotation.x *= 1 - v;
  root.updateMatrixWorld(true);
  toHand.copy(rightElbow.matrixWorld).invert().multiply(root.matrixWorld).multiply(staffMatrix).decompose(spot, turnRotation, size);
  staff.position.lerpVectors(IN_HAND, spot, v);
  staff.quaternion.slerp(turnRotation, v);
}
